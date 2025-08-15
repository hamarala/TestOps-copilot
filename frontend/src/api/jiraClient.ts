// src/api/jiraClient.ts

export interface JiraStory {
  id: string;
  key: string;
  summary: string;
  description?: string;
  acceptanceCriteria?: string;
  status?: string;
  assignee?: string;
}

export async function fetchJiraStories(): Promise<JiraStory[]> {
  const res = await fetch("/api/jira/stories");
  const data = await res.json();
  return data.stories;
}

export async function fetchJiraStoryDetails(ids: string[]): Promise<JiraStory[]> {
  const res = await fetch(`/api/jira/story_details?ids=${ids.join(',')}`);
  if (!res.ok) {
    throw new Error("Failed to fetch story details");
  }
  const data = await res.json();

  if (!Array.isArray(data.details)) {
    throw new Error("Invalid response format: 'details' field not found");
  }

  return data.details;
}
