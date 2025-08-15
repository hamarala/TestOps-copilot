/// <reference types="vite/client" />

export interface JiraStory {
  id: string;
  key: string;
  summary: string;
  description: string;
  acceptanceCriteria: string;
  testData: string;
  status?: string;
  assignee?: string;
}

export async function fetchJiraStories(): Promise<JiraStory[]> {
  const res = await fetch("/api/jira/stories");
  if (!res.ok) {
    throw new Error('Failed to fetch Jira stories');
  }
  const data = await res.json();
  const stories = Array.isArray(data.stories) ? data.stories : [];
  return stories.map((s: any) => ({
    id: s.id,
    key: s.key,
    summary: s.summary || '',
    description: s.description || '',
    acceptanceCriteria: s.acceptanceCriteria || '',
    testData: '',
    status: s.status,
    assignee: s.assignee,
  }));
}

export async function fetchJiraStoryDetails(ids: string[]): Promise<JiraStory[]> {
  const res = await fetch(`/api/jira/story_details?ids=${ids.join(',')}`);
  if (!res.ok) {
    throw new Error("Failed to fetch story details");
  }
  const data = await res.json();
  const details = Array.isArray(data.details) ? data.details : [];
  return details.map((d: any) => ({
    id: d.id,
    key: d.key,
    summary: d.summary || '',
    description: d.description || '',
    acceptanceCriteria: d.acceptanceCriteria || '',
    testData: '',
  }));
}
