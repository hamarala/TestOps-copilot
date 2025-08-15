from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime, func, UniqueConstraint
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship

Base = declarative_base()

class JiraProject(Base):
    __tablename__ = 'jira_projects'
    id = Column(Integer, primary_key=True)
    key = Column(String, unique=True, nullable=False)
    name = Column(String, nullable=False)
    # ... add more fields as needed

class JiraStory(Base):
    __tablename__ = 'jira_stories'
    id = Column(Integer, primary_key=True)
    key = Column(String, unique=True, nullable=False)
    summary = Column(String, nullable=False)
    project_id = Column(Integer, ForeignKey('jira_projects.id'))
    project = relationship('JiraProject', back_populates='stories')
    # ... add more fields as needed

JiraProject.stories = relationship('JiraStory', order_by=JiraStory.id, back_populates='project')

class TestCase(Base):
    __tablename__ = 'test_cases'
    id = Column(Integer, primary_key=True)
    story_id = Column(Integer, ForeignKey('jira_stories.id'))
    title = Column(String, nullable=False)
    steps = Column(Text)
    expected = Column(Text)
    status = Column(String, default='active')  # active, deprecated, updated
    version = Column(Integer, default=1)  # versioning for updates
    created_by = Column(String)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
    story = relationship('JiraStory', back_populates='test_cases')
    from sqlalchemy import UniqueConstraint
    __table_args__ = (
        UniqueConstraint('title', 'steps', 'expected', name='uq_testcase_content'),
        {'sqlite_autoincrement': True},
    )

JiraStory.test_cases = relationship('TestCase', order_by=TestCase.id, back_populates='story')
