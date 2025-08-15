from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session
from models import TestCase, JiraStory
from crud import create_test_case, get_test_cases_by_story, update_test_case
from init_db import SessionLocal

app = FastAPI()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.post('/testcases/')
def api_create_test_case(story_id: int, title: str, steps: str, expected: str, created_by: str, db: Session = Depends(get_db)):
    return create_test_case(db, story_id, title, steps, expected, created_by)

@app.get('/testcases/{story_id}')
def api_get_test_cases(story_id: int, db: Session = Depends(get_db)):
    return get_test_cases_by_story(db, story_id)

@app.put('/testcases/{test_case_id}')
def api_update_test_case(test_case_id: int, title: str = None, steps: str = None, expected: str = None, status: str = None, db: Session = Depends(get_db)):
    update_fields = {k: v for k, v in {'title': title, 'steps': steps, 'expected': expected, 'status': status}.items() if v is not None}
    updated = update_test_case(db, test_case_id, **update_fields)
    if not updated:
        raise HTTPException(status_code=404, detail='Test case not found')
    return updated
