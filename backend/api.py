import os
import base64
import requests
import openai
import pandas as pd
import pdfplumber
from docx import Document
from fastapi import FastAPI, Request, HTTPException, Body, Query, UploadFile, File
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from dotenv import load_dotenv
from backend.export_to_testmo import save_csv_to_backend
import traceback
import json
import re
from urllib.parse import urlparse

load_dotenv()

app = FastAPI()

# --- helpers added ---
JIRA_KEY_REGEX = re.compile(r"\b[A-Z][A-Z0-9]+-\d+\b")

CRITICAL_KEYWORDS = ["security", "payment", "login", "authenticate", "checkout", "encryption", "data loss", "privacy", "pci", "gdpr", "p0", "critical"]
MEDIUM_KEYWORDS = ["validation", "error", "edge", "performance", "timeout", "api", "upload", "download"]

def infer_priority(title: str, steps: str, expected: str) -> str:
    text = f"{title} {steps} {expected}".lower()
    if any(k in text for k in CRITICAL_KEYWORDS):
        return "High"
    if any(k in text for k in MEDIUM_KEYWORDS):
        return "Medium"
    return "Low"

def extract_jira_key(*texts) -> str:
    for t in texts:
        if not t:
            continue
        m = JIRA_KEY_REGEX.search(t)
        if m:
            return m.group(0)
    return ""
# --- end helpers ---

class SaveCSVRequest(BaseModel):
    csv: str
    filename: str = "testmo_test_cases.csv"

@app.post("/api/save_csv")
async def save_csv(request: SaveCSVRequest = Body(...)):
    try:
        file_path = save_csv_to_backend(request.csv, request.filename)
        # Return only the filename, not full path
        file_ref = os.path.basename(file_path)
        return {"file": file_ref}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e), "trace": traceback.format_exc()})

class ExportToTestmoRequest(BaseModel):
    project: str
    folder: str
    test_cases: list = []
    filename: str = "testmo_test_cases.csv"

@app.post("/api/export_to_testmo")
async def export_to_testmo(request: ExportToTestmoRequest):
    try:
        # Read Testmo credentials from .env
        testmo_url = os.getenv("TESTMO_URL")
        testmo_username = os.getenv("TESTMO_USERNAME")
        testmo_password = os.getenv("TESTMO_PASSWORD")
        if not all([testmo_url, testmo_username, testmo_password]):
            raise HTTPException(status_code=500, detail="Testmo credentials not set in .env")
        # Convert test_cases JSON to CSV
        import csv
        csv_dir = os.path.join(os.path.dirname(__file__), "testmo_exports")
        os.makedirs(csv_dir, exist_ok=True)
        csv_path = os.path.join(csv_dir, request.filename)
        with open(csv_path, "w", encoding="utf-8", newline='') as f:
            writer = csv.writer(f)
            writer.writerow(["Title", "Steps", "Expected", "Priority", "Type", "Automation Type", "User Story", "Test Purpose", "Folder"])
            for row in request.test_cases:
                title_val = row.get("Title", row.get("title", ""))
                steps_val = row.get("Steps", row.get("steps", ""))
                expected_val = row.get("Expected", row.get("expected_result", row.get("expected", "")))
                # Priority heuristic if missing / blank
                priority_val = (row.get("Priority") or row.get("priority") or "").strip()
                if not priority_val:
                    priority_val = infer_priority(title_val, steps_val, expected_val)
                test_type = row.get("Type", row.get("type", "Manual")) or "Manual"
                automation_type = "None"  # enforced
                # Determine user story: explicit field else infer from title/steps
                user_story = (
                    row.get("User Story") or row.get("user_story") or row.get("story_key") or row.get("Story Key")
                    or row.get("key") or row.get("id") or row.get("story_id") or extract_jira_key(title_val, steps_val, expected_val)
                    or ""
                )
                test_purpose = "Regression"
                folder_val = request.folder or row.get("Folder") or row.get("folder") or ""
                writer.writerow([
                    title_val,
                    steps_val,
                    expected_val,
                    priority_val,
                    test_type,
                    automation_type,
                    user_story,
                    test_purpose,
                    folder_val
                ])
        # Call Playwright automation to upload CSV
        from backend.export_to_testmo import upload_csv_to_testmo
        result = await upload_csv_to_testmo(
            testmo_url,
            testmo_username,
            testmo_password,
            csv_path,
            request.project,
            request.folder
        )
        return {"success": True, "detail": result}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e), "trace": traceback.format_exc()})

# --- JIRA API ENDPOINTS ---
JIRA_BASE_URL = os.getenv("JIRA_BASE_URL", "https://raviamarala.atlassian.net")
JIRA_BOARD_ID = os.getenv("JIRA_BOARD_ID", "34")
JIRA_EMAIL = os.getenv("JIRA_EMAIL")
JIRA_API_TOKEN = os.getenv("JIRA_API_TOKEN")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
# Overrides for Jira Server/DC projects endpoint and auth
JIRA_PROJECTS_URL = os.getenv("JIRA_PROJECTS_URL")
JIRA_BASIC_B64 = os.getenv("JIRA_BASIC_B64")
JIRA_BEARER_TOKEN = os.getenv("JIRA_BEARER_TOKEN")
# New: Optional explicit server base URL for Jira Server/DC
JIRA_SERVER_BASE_URL = os.getenv("JIRA_SERVER_BASE_URL")
# New: Parameterized API version and endpoint paths
JIRA_API_VERSION = os.getenv("JIRA_API_VERSION", "3")
JIRA_PROJECTS_PATH = os.getenv("JIRA_PROJECTS_PATH", f"/rest/api/{JIRA_API_VERSION}/project/search")
JIRA_SEARCH_PATH = os.getenv("JIRA_SEARCH_PATH", f"/rest/api/{JIRA_API_VERSION}/search")
JIRA_ISSUE_PATH_TEMPLATE = os.getenv("JIRA_ISSUE_PATH_TEMPLATE", "/rest/api/{version}/issue")
JIRA_AGILE_BOARD_ISSUES_PATH = os.getenv("JIRA_AGILE_BOARD_ISSUES_PATH", "/rest/agile/1.0/board/{boardId}/issue")

def get_auth_header():
    if not JIRA_EMAIL or not JIRA_API_TOKEN:
        raise HTTPException(status_code=500, detail="Missing JIRA_EMAIL or JIRA_API_TOKEN in .env")
    auth_str = f"{JIRA_EMAIL}:{JIRA_API_TOKEN}"
    auth_b64 = base64.b64encode(auth_str.encode()).decode()
    return {
        "Authorization": f"Basic {auth_b64}",
        "Accept": "application/json"
    }

def get_override_headers():
    if JIRA_BEARER_TOKEN:
        return {"Authorization": f"Bearer {JIRA_BEARER_TOKEN}", "Accept": "application/json"}
    if JIRA_BASIC_B64:
        return {"Authorization": f"Basic {JIRA_BASIC_B64}", "Accept": "application/json"}
    return None

def get_server_base_url():
    # Prefer explicit server base URL if provided
    if JIRA_SERVER_BASE_URL:
        return JIRA_SERVER_BASE_URL.rstrip("/")
    if JIRA_PROJECTS_URL:
        try:
            parsed = urlparse(JIRA_PROJECTS_URL)
            return f"{parsed.scheme}://{parsed.netloc}"
        except Exception:
            pass
    return JIRA_BASE_URL.rstrip("/")

@app.get("/api/jira/stories")
def get_jira_stories(startAt: int = 0, maxResults: int = 50, projectKey: str = Query(None, description="Jira project key (optional)")):
    """
    Reverted to original Agile board-based implementation.
    NOTE: The newer Server/DC search-based version is preserved below as a commented block for reference.
    Now parameterized: JIRA_AGILE_BOARD_ISSUES_PATH controls the path and base URL is resolved.
    """
    jql = "issuetype=Story"
    if projectKey:
        jql += f" AND project={projectKey}"
    path = JIRA_AGILE_BOARD_ISSUES_PATH.format(boardId=JIRA_BOARD_ID)
    base = get_server_base_url()
    url = f"{base}{path}"
    headers = get_override_headers() or get_auth_header()
    response = requests.get(url, headers=headers, params={
        "jql": jql,
        "startAt": startAt,
        "maxResults": maxResults,
    })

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
                "assignee": (issue["fields"].get("assignee", {}) or {}).get("displayName", "Unassigned"),
            }
            for issue in issues
        ],
    }

# --- Commented reference: Updated Server/DC search-based endpoint (kept for later) ---
# @app.get("/api/jira/stories")
# def get_jira_stories(startAt: int = 0, maxResults: int = 50, projectKey: str = Query(None, description="Jira project key (optional)")):
#     # Return open-sprint tickets (Story, Bug, Task) for a project using Jira DC when configured.
#     # JQL base: project in ("<KEY>","<NAME>") AND issuetype in (Story, Bug, Task) AND sprint in openSprints()
#     headers = get_override_headers() or get_auth_header()
#     base = get_server_base_url()
#     api_version = "2" if (base != JIRA_BASE_URL) or headers.get("Authorization", "").startswith("Bearer ") else "3"
#     url = f"{base}/rest/api/{api_version}/search"
#
#     def do_search(jql: str):
#         params = {
#             "jql": jql,
#             "startAt": startAt,
#             "maxResults": maxResults,
#             "fields": "summary,status,assignee,key,project",
#         }
#         return requests.get(url, headers=headers, params=params)
#
#     def map_issues(data: dict):
#         issues = data.get("issues", [])
#         return {
#             "total": data.get("total", len(issues)),
#             "stories": [
#                 {
#                     "id": it.get("id"),
#                     "key": it.get("key"),
#                     "summary": (it.get("fields", {}) or {}).get("summary", ""),
#                     "status": ((it.get("fields", {}) or {}).get("status", {}) or {}).get("name", ""),
#                     "assignee": (((it.get("fields", {}) or {}).get("assignee", {}) or {}).get("displayName", "Unassigned")),
#                 }
#                 for it in issues
#             ],
#         }
#
#     # Resolve project name (for DC JQL leniency)
#     project_name = None
#     if projectKey:
#         try:
#             proj_url = JIRA_PROJECTS_URL or f"{JIRA_BASE_URL}/rest/api/3/project/search"
#             resp = requests.get(proj_url, headers=headers)
#             if resp.ok:
#                 data = resp.json()
#                 projects = data if isinstance(data, list) else (data.get("values") or data.get("projects") or [])
#                 match = next((p for p in projects if p.get("key") == projectKey), None)
#                 if match:
#                     project_name = match.get("name")
#         except Exception:
#             project_name = None
#
#     # Build JQL variants (prefer DC open sprints query)
#     jql_variants = []
#     if projectKey and project_name:
#         jql_variants.append(
#             f'project in ("{projectKey}","{project_name}") AND issuetype in (Story, Bug, Task) AND sprint in openSprints()'
#         )
#         jql_variants.append(
#             f'project in ("{projectKey}","{project_name}") AND issuetype in (Story, Bug, Task) ORDER BY updated DESC'
#         )
#     elif projectKey:
#         jql_variants.append(
#             f'project in ("{projectKey}") AND issuetype in (Story, Bug, Task) AND sprint in openSprints()'
#         )
#         jql_variants.append(
#             f'project in ("{projectKey}") AND issuetype in (Story, Bug, Task) ORDER BY updated DESC'
#         )
#     else:
#         jql_variants.append('issuetype in (Story, Bug, Task) AND sprint in openSprints()')
#         jql_variants.append('issuetype in (Story, Bug, Task) ORDER BY updated DESC')
#
#     for jql in jql_variants:
#         try:
#             r = do_search(jql)
#             if r.ok:
#                 return map_issues(r.json())
#         except Exception:
#             continue
#
#     # Last resort: return empty list (avoid 400 to keep UI stable)
#     return {"total": 0, "stories": []}
@app.get("/api/jira/story_details")
def get_story_details(ids: str = Query(..., description="Comma-separated Jira issue IDs (e.g. 10001,10002)")):
    headers = get_override_headers() or get_auth_header()
    base = get_server_base_url()
    api_version = JIRA_API_VERSION
    id_list = [i.strip() for i in ids.split(",") if i.strip()]
    details = []
    issue_base_path = JIRA_ISSUE_PATH_TEMPLATE.format(version=api_version)
    for issue_id in id_list:
        url = f"{base}{issue_base_path}/{issue_id}"
        params = {"fields": "summary,description,customfield_10010"}
        response = requests.get(url, headers=headers, params=params)
        if not response.ok:
            continue
        issue = response.json()
        fields = issue.get("fields", {})
        details.append({
            "id": issue.get("id", ""),
            "key": issue.get("key", ""),
            "summary": fields.get("summary", ""),
            "description": str(fields.get("description", "") or ""),
            "acceptanceCriteria": str(fields.get("customfield_10010", "") or ""),
        })
    return {"details": details}

@app.get("/api/jira/projects")
def get_jira_projects():
    # Prefer Server/DC absolute override when provided; else compose from base + path
    url = JIRA_PROJECTS_URL or f"{JIRA_BASE_URL}{JIRA_PROJECTS_PATH}"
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
    # Jira Cloud: { values: [...] } ; Server/DC v2: [ ... ] or { projects: [...] }
    if isinstance(data, list):
        projects = data
    else:
        projects = data.get("values") or data.get("projects") or []
    return [
        {
            "id": proj.get("id"),
            "key": proj.get("key"),
            "name": proj.get("name"),
            "projectTypeKey": proj.get("projectTypeKey", ""),
        }
        for proj in projects
    ]

@app.post("/api/jira/generate_testmo_cases")
async def generate_testmo_cases(request: Request):
    data = await request.json()
    prompt = data.get("prompt")
    # capture original prompt for jira key extraction
    original_prompt = prompt or ""
    swagger = data.get("swagger")
    swagger_url = data.get("swagger_url")
    wireframe = data.get("wireframe")
    wireframe_url = data.get("wireframe_url")
    user_story = data.get("user_story") or data.get("story_key") or data.get("storyId") or extract_jira_key(original_prompt)
    folder = data.get("folder", "")
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt is required")
    if not OPENAI_API_KEY:
        raise HTTPException(status_code=500, detail="Missing OpenAI API key")
    swagger_info = ""
    if swagger:
        try:
            parsed = json.loads(swagger)
            title = parsed.get('info', {}).get('title', '')
            version = parsed.get('info', {}).get('version', '')
            paths = list(parsed.get('paths', {}).keys())
            swagger_info = f"\n\nSwagger/OpenAPI Spec Provided. Title: {title}, Version: {version}, Paths: {paths[:5]}{'...' if len(paths)>5 else ''}"
        except Exception:
            swagger_info = "\n\nSwagger/OpenAPI Spec Provided. (YAML or unparsed)"
    elif swagger_url:
        swagger_info = f"\n\nSwagger/OpenAPI URL Provided: {swagger_url}"
    wireframe_info = ""
    if wireframe:
        if isinstance(wireframe, str) and wireframe.startswith('data:image/'):
            wireframe_info = "\n\nWireframe image provided (base64)."
        else:
            wireframe_info = "\n\nWireframe file provided."
    elif wireframe_url:
        wireframe_info = f"\n\nWireframe URL Provided: {wireframe_url}"
    structure_instruction = (
        "Return ONLY valid JSON (no markdown). JSON object with 'test_cases' array. "
        "Each element keys exactly: 'Title','Steps','Expected','Priority','Type','Automation Type','User Story','Test Purpose','Folder'. "
        "Write test cases in BDD Gherkin style. Steps must be a single string that includes a 'Scenario:' line followed by Given/When/Then (and And) lines separated by newline characters. "
        "Example format: 'Scenario: <short title>\\nGiven <precondition>\\nAnd <context>\\nWhen <action>\\nThen <verifiable outcome>'. "
        "If multiple distinct scenarios are needed, return multiple objects in 'test_cases'. "
        "Expected should summarize the Then outcomes (you may repeat the Then lines). "
        "Priority: High / Medium / Low (risk & impact). Type: 'Manual' unless clearly API -> 'API'. Automation Type: 'None'. User Story: provided Jira key or blank. Test Purpose: 'Regression'. Folder: provided folder."
    )
    full_prompt = f"{structure_instruction}\n\nUser Prompt:\n{prompt}{swagger_info}{wireframe_info}" if (swagger_info or wireframe_info) else f"{structure_instruction}\n\nUser Prompt:\n{prompt}"
    client = openai.OpenAI(api_key=OPENAI_API_KEY)
    response = client.chat.completions.create(
        model="gpt-4o",
        messages=[{"role": "user", "content": full_prompt}],
        temperature=0.2,
        max_tokens=1400
    )
    ai_reply = response.choices[0].message.content or ""
    def extract_json(text: str):
        m = re.search(r"\{.*\}\s*$", text.strip(), re.DOTALL)
        if m:
            return m.group(0)
        if '{' in text and '}' in text:
            return text[text.index('{'): text.rindex('}')+1]
        return text
    raw_json = extract_json(ai_reply)
    try:
        parsed = json.loads(raw_json)
    except Exception:
        try:
            arr = json.loads(raw_json)
            parsed = {"test_cases": arr} if isinstance(arr, list) else {"test_cases": []}
        except Exception:
            parsed = {"test_cases": []}
    if not isinstance(parsed, dict):
        parsed = {"test_cases": []}
    cases = parsed.get("test_cases", [])
    normalized = []
    for c in cases:
        if not isinstance(c, dict):
            continue
        title = c.get("Title") or c.get("title") or ""
        steps = c.get("Steps") or c.get("steps") or ""
        expected = c.get("Expected") or c.get("expected") or c.get("expected_result") or ""
        prio = (c.get("Priority") or c.get("priority") or "").strip()
        if not prio:
            prio = infer_priority(title, steps, expected)
        inferred_story = user_story or c.get("User Story") or c.get("user_story") or extract_jira_key(title, steps, expected, original_prompt)
        item = {
            "Title": title,
            "Steps": steps.strip(),
            "Expected": expected.strip(),
            "Priority": prio,
            "Type": c.get("Type") or c.get("type") or ("API" if "api" in (title+steps+expected).lower() else "Manual"),
            "Automation Type": "None",
            "User Story": inferred_story,
            "Test Purpose": "Regression",
            "Folder": folder or c.get("Folder") or c.get("folder") or folder or ""
        }
        # Guarantee values
        for k in ["Title","Steps","Expected"]:
            if not item[k]:
                continue
        normalized.append(item)
    normalized = [n for n in normalized if n.get("Title") or n.get("Steps")]
    # Add pretty formatted JSON section
    pretty_ai_generated = json.dumps({"AI-Generated Testmo Test Cases": normalized}, indent=2)
    return {"test_cases": normalized, "raw": ai_reply, "pretty": pretty_ai_generated}

@app.post("/api/generate_testmo_cases")
async def generate_testmo_cases_alias(request: Request):
    return await generate_testmo_cases(request)

@app.post("/api/upload_requirements")
async def upload_requirements(file: UploadFile = File(...)):
    filename = file.filename.lower()
    requirements = []
    try:
        content = await file.read()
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

@app.post("/api/jira/generate_synthetic_data")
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

@app.get("/api/testmo_projects")
async def get_testmo_projects():
    try:
        testmo_url = os.getenv("TESTMO_URL")
        testmo_token = os.getenv("TESTMO_BEARER_TOKEN")
        print(f"TESTMO_URL: {testmo_url}")
        print(f"TESTMO_BEARER_TOKEN: {testmo_token}")
        if not testmo_url or not testmo_token:
            raise HTTPException(status_code=500, detail="Testmo URL or Bearer token not set in .env")
        # Remove '/auth/login' if present in TESTMO_URL
        if testmo_url.endswith("/auth/login"):
            testmo_url = testmo_url[:testmo_url.index("/auth/login")]
        api_url = testmo_url.rstrip("/") + "/api/v1/projects"
        headers = {
            "Authorization": f"Bearer {testmo_token}",
            "Content-Type": "application/json"
        }
        print(f"Requesting: {api_url}")
        resp = requests.get(api_url, headers=headers, timeout=10)
        print(f"Status code: {resp.status_code}")
        print(f"Raw response: {resp.text}")
        if resp.status_code != 200:
            raise HTTPException(status_code=resp.status_code, detail=f"Testmo API error: {resp.text}")
        data = resp.json()
        projects = data.get("result") if isinstance(data, dict) and "result" in data else []
        result = [{"id": p["id"], "name": p["name"]} for p in projects] if projects else []
        print(f"Parsed projects: {result}")
        return {"projects": result}
    except Exception as e:
        print(f"Error in /api/testmo_projects: {e}")
        return JSONResponse(status_code=500, content={"error": str(e)})

# --- Playwright auto-install check ---
from backend.export_to_testmo import check_playwright_browsers_async

@app.on_event("startup")
async def startup_event():
    await check_playwright_browsers_async()
