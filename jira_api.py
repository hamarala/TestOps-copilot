import os
import base64
import requests
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

JIRA_BASE_URL = os.getenv("JIRA_BASE_URL", "https://raviamarala.atlassian.net")
JIRA_BOARD_ID = os.getenv("JIRA_BOARD_ID", "34")
JIRA_AUTH = os.getenv("JIRA_AUTH")  # base64 encoded 'email:api_token'

app = FastAPI()

# Allow CORS for local dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/jira/stories")
def get_jira_stories():
    if not JIRA_AUTH:
        raise HTTPException(status_code=500, detail="JIRA_AUTH not set in .env")
    url = f"{JIRA_BASE_URL}/rest/agile/1.0/board/{JIRA_BOARD_ID}/issue?jql=issuetype=Story"
    headers = {
        "Authorization": f"Basic {JIRA_AUTH}",
        "Accept": "application/json"
    }
    response = requests.get(url, headers=headers)
    if not response.ok:
        raise HTTPException(status_code=response.status_code, detail=response.text)
    data = response.json()
    # Return only id, key, summary, description for each issue
    return [
        {
            "id": issue["id"],
            "key": issue["key"],
            "summary": issue["fields"].get("summary", ""),
            "description": issue["fields"].get("description", "")
        }
        for issue in data.get("issues", [])
    ]
