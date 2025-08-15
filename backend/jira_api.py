import os
import base64
import requests
from fastapi import APIRouter, HTTPException, Query, Request, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import openai
import pandas as pd
import pdfplumber
from docx import Document

# Load environment variables
load_dotenv()

# Environment config
JIRA_BASE_URL = os.getenv("JIRA_BASE_URL", "https://raviamarala.atlassian.net")
JIRA_BOARD_ID = os.getenv("JIRA_BOARD_ID", "34")
JIRA_EMAIL = os.getenv("JIRA_EMAIL")
JIRA_API_TOKEN = os.getenv("JIRA_API_TOKEN")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
# Optional overrides for Jira projects endpoint and auth (Server/DC)
JIRA_PROJECTS_URL = os.getenv("JIRA_PROJECTS_URL")  # e.g. https://alsacjira.stjude.org/rest/api/2/project
JIRA_BASIC_B64 = os.getenv("JIRA_BASIC_B64")        # Basic auth: base64(user:token)
JIRA_BEARER_TOKEN = os.getenv("JIRA_BEARER_TOKEN")  # Bearer token override


# FastAPI router setup
router = APIRouter(prefix="/api/jira")

def get_auth_header():
    if not JIRA_EMAIL or not JIRA_API_TOKEN:
        raise HTTPException(status_code=500, detail="Missing JIRA_EMAIL or JIRA_API_TOKEN in .env")
    auth_str = f"{JIRA_EMAIL}:{JIRA_API_TOKEN}"
    auth_b64 = base64.b64encode(auth_str.encode()).decode()
    return {
        "Authorization": f"Basic {auth_b64}",
        "Accept": "application/json"
    }

@router.get("/stories")
def get_jira_stories(startAt: int = 0, maxResults: int = 50, projectKey: str = Query(None, description="Jira project key (optional)")):
    jql = "issuetype=Story"
    if projectKey:
        jql += f" AND project={projectKey}"
    url = (
        f"{JIRA_BASE_URL}/rest/agile/1.0/board/{JIRA_BOARD_ID}/issue"
        f"?jql={jql}&startAt={startAt}&maxResults={maxResults}"
    )
    headers = get_auth_header()
    response = requests.get(url, headers=headers)

    if not response.ok:
        raise HTTPException(status_code=response.status_code, detail=response.text)

    data = response.json()
    issues = data.get("issues", [])

    return {
        "total": data.get("total", 0),
        "stories": [
            {
                "id": issue.get("id"),
                "key": issue.get("key"),
                "summary": issue["fields"].get("summary", ""),
                "status": issue["fields"].get("status", {}).get("name", ""),
                "assignee": (issue["fields"].get("assignee", {}) or {}).get("displayName", "Unassigned")
            }
            for issue in issues
        ]
    }

@router.get("/story_details")
def get_story_details(ids: str = Query(..., description="Comma-separated Jira issue IDs (e.g. 10001,10002)")):
    headers = get_auth_header()
    id_list = [i.strip() for i in ids.split(",") if i.strip()]
    details = []

    for issue_id in id_list:
        url = f"{JIRA_BASE_URL}/rest/api/3/issue/{issue_id}"
        response = requests.get(url, headers=headers)

        if not response.ok:
            continue

        issue = response.json()
        fields = issue.get("fields", {})

        details.append({
            "id": issue.get("id", ""),
            "key": issue.get("key", ""),
            "summary": fields.get("summary", ""),
            "description": str(fields.get("description", "") or ""),
            "acceptanceCriteria": str(fields.get("customfield_10010", "") or "")
        })

    return {"details": details}  # ✅ FIXED: Removed trailing comma

@router.post("/generate_testmo_cases")
async def generate_testmo_cases(request: Request):
    data = await request.json()
    prompt = data.get("prompt")
    swagger = data.get("swagger")  # file content (JSON or YAML as string)
    swagger_url = data.get("swagger_url")  # URL string
    wireframe = data.get("wireframe")  # file content (base64 for image, text for PDF)
    wireframe_url = data.get("wireframe_url")  # URL string
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt is required")
    if not OPENAI_API_KEY:
        raise HTTPException(status_code=500, detail="Missing OpenAI API key")

    # If Swagger/OpenAPI data is provided, append a summary to the prompt
    swagger_info = ""
    if swagger:
        try:
            import json
            parsed = json.loads(swagger)
            title = parsed.get('info', {}).get('title', '')
            version = parsed.get('info', {}).get('version', '')
            paths = list(parsed.get('paths', {}).keys())
            swagger_info = f"\n\nSwagger/OpenAPI Spec Provided. Title: {title}, Version: {version}, Paths: {paths[:5]}{'...' if len(paths)>5 else ''}"
        except Exception:
            swagger_info = "\n\nSwagger/OpenAPI Spec Provided. (YAML or unparsed)"
    elif swagger_url:
        swagger_info = f"\n\nSwagger/OpenAPI URL Provided: {swagger_url}"

    # If wireframe data is provided, append a summary to the prompt
    wireframe_info = ""
    if wireframe:
        if isinstance(wireframe, str) and wireframe.startswith('data:image/'):
            wireframe_info = "\n\nWireframe image provided (base64)."
        else:
            wireframe_info = "\n\nWireframe file provided."
    elif wireframe_url:
        wireframe_info = f"\n\nWireframe URL Provided: {wireframe_url}"

    # Enhance the prompt for REST API and UI apps if info is present
    full_prompt = prompt + swagger_info + wireframe_info if (swagger_info or wireframe_info) else prompt

    # Use new OpenAI API (>=1.0.0)
    client = openai.OpenAI(api_key=OPENAI_API_KEY)
    response = client.chat.completions.create(
        model="gpt-4o",
        messages=[{"role": "user", "content": full_prompt}],
        temperature=0.2,
        max_tokens=1024
    )
    ai_reply = response.choices[0].message.content
    return {"test_cases": ai_reply}

@router.post("/upload_requirements")
async def upload_requirements(file: UploadFile = File(...)):
    filename = file.filename.lower()
    requirements = []
    try:
        content = await file.read()
        # Excel/CSV
        if filename.endswith('.xlsx') or filename.endswith('.csv'):
            try:
                import io
                if filename.endswith('.xlsx'):
                    df = pd.read_excel(io.BytesIO(content))
                else:
                    df = pd.read_csv(io.BytesIO(content))
                for _, row in df.iterrows():
                    req = {
                        'title': str(row.get('Title', row.get('title', ''))),
                        'summary': str(row.get('Summary', row.get('summary', '')))
                    }
                    requirements.append(req)
            except Exception as e:
                return {"error": f"Failed to parse Excel/CSV: {e}"}
        # PDF
        elif filename.endswith('.pdf'):
            try:
                import io
                with pdfplumber.open(io.BytesIO(content)) as pdf:
                    text = "\n".join(page.extract_text() or '' for page in pdf.pages)
                for line in text.splitlines():
                    if line.strip():
                        requirements.append({'title': line.strip(), 'summary': line.strip()})
            except Exception as e:
                return {"error": f"Failed to parse PDF: {e}"}
        # Word
        elif filename.endswith('.docx'):
            try:
                import io
                doc = Document(io.BytesIO(content))
                for para in doc.paragraphs:
                    txt = para.text.strip()
                    if txt:
                        requirements.append({'title': txt, 'summary': txt})
            except Exception as e:
                return {"error": f"Failed to parse Word: {e}"}
        # Text
        elif filename.endswith('.txt'):
            try:
                text = content.decode(errors='ignore')
                for line in text.splitlines():
                    if line.strip():
                        requirements.append({'title': line.strip(), 'summary': line.strip()})
            except Exception as e:
                return {"error": f"Failed to parse text file: {e}"}
        else:
            return {"error": "Unsupported file type"}
    except Exception as e:
        return {"error": f"Upload failed: {e}"}
    return {"requirements": requirements}

@router.get("/projects")
def get_jira_projects():
    # Allow overriding endpoint and auth for Jira Server/DC vs Cloud
    url = JIRA_PROJECTS_URL or f"{JIRA_BASE_URL}/rest/api/3/project/search"
    # Prefer explicit Bearer token, then Basic override, else default Cloud basic auth
    if JIRA_BEARER_TOKEN:
        headers = {"Authorization": f"Bearer {JIRA_BEARER_TOKEN}", "Accept": "application/json"}
    elif JIRA_BASIC_B64:
        headers = {"Authorization": f"Basic {JIRA_BASIC_B64}", "Accept": "application/json"}
    else:
        headers = get_auth_header()
    response = requests.get(url, headers=headers)
    if not response.ok:
        raise HTTPException(status_code=response.status_code, detail=response.text)
    data = response.json()

    # Jira Cloud (search): { values: [...] }
    # Jira Server/DC (v2): [ ... ] or { projects: [...] }
    if isinstance(data, list):
        projects = data
    else:
        projects = data.get("values") or data.get("projects") or []

    return [
        {
            "id": proj.get("id"),
            "key": proj.get("key"),
            "name": proj.get("name"),
            "projectTypeKey": proj.get("projectTypeKey", "")
        }
        for proj in projects
    ]

# Synthetic Data Generation Endpoint
@router.post("/generate_synthetic_data")
async def generate_synthetic_data(request: Request):
    data = await request.json()
    prompt = data.get("prompt")
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt is required")
    if not OPENAI_API_KEY:
        raise HTTPException(status_code=500, detail="Missing OpenAI API key")
    client = openai.OpenAI(api_key=OPENAI_API_KEY)
    response = client.chat.completions.create(
        model="gpt-4o",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        max_tokens=1024
    )
    ai_reply = response.choices[0].message.content
    return {"synthetic_data": ai_reply}
