from sqlalchemy.orm import Session
from models import TestCase, JiraStory

def create_test_case(db: Session, story_id: int, title: str, steps: str, expected: str, created_by: str):
    # Check for existing test case with same content
    existing = db.query(TestCase).filter(
        TestCase.title == title,
        TestCase.steps == steps,
        TestCase.expected == expected
    ).order_by(TestCase.version.desc()).first()
    if existing:
        if existing.status == 'active':
            # Already exists and is active, skip or notify
            return None  # Or raise an exception, or return a message
        else:
            # Old test case is deprecated/updated, create new version
            existing.status = 'deprecated'
            db.commit()
            new_version = (existing.version or 1) + 1
            test_case = TestCase(
                story_id=story_id,
                title=title,
                steps=steps,
                expected=expected,
                created_by=created_by,
                version=new_version,
                status='active'
            )
            db.add(test_case)
            db.commit()
            db.refresh(test_case)
            return test_case
    else:
        # No duplicate, create new test case
        test_case = TestCase(
            story_id=story_id,
            title=title,
            steps=steps,
            expected=expected,
            created_by=created_by,
            version=1,
            status='active'
        )
        db.add(test_case)
        db.commit()
        db.refresh(test_case)
        return test_case

def get_test_cases_by_story(db: Session, story_id: int):
    return db.query(TestCase).filter(TestCase.story_id == story_id).all()

def update_test_case(db: Session, test_case_id: int, **kwargs):
    test_case = db.query(TestCase).filter(TestCase.id == test_case_id).first()
    if not test_case:
        return None
    for key, value in kwargs.items():
        if hasattr(test_case, key):
            setattr(test_case, key, value)
    db.commit()
    db.refresh(test_case)
    return test_case
