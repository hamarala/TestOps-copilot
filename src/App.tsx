import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import { fetchJiraStories, fetchJiraStoryDetails, JiraStory } from './api/jiraClient';

const App: React.FC = () => {
  const [stories, setStories] = useState<JiraStory[]>([]);
  const [selectedStoryIds, setSelectedStoryIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [jiraProjects, setJiraProjects] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>('');

  const loadStories = async (projectKey?: string) => {
    setLoading(true);
    try {
      let url = '/api/jira/stories';
      if (projectKey) {
        url += `?projectKey=${encodeURIComponent(projectKey)}`;
      }
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch stories');
      const data = await res.json();
      setStories(data.stories || []);
    } catch (err) {
      alert('Failed to load Jira stories: ' + (err as Error).message);
    }
    setLoading(false);
  };

  const handleSelectStory = async (id: string) => {
    const newSelected = selectedStoryIds.includes(id)
      ? selectedStoryIds.filter(sid => sid !== id)
      : [...selectedStoryIds, id];
    setSelectedStoryIds(newSelected);
    if (newSelected.length > 0) {
      try {
        const details = await fetchJiraStoryDetails(newSelected);
        // merge details into stories list if needed or keep separate
        setStories(prev => prev.map(s => details.find(d => d.id === s.id) || s));
      } catch (e) {
        // ignore
      }
    }
  };

  // Fetch Jira projects on mount
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/jira/projects');
        if (!res.ok) throw new Error('Failed to fetch Jira projects');
        const data = await res.json();
        setJiraProjects(data);
        if (data.length > 0) {
          setSelectedProject(data[0].key);
        }
      } catch (e) {
        // ignore errors for now
      }
    })();
  }, []);

  // Load stories when project changes
  useEffect(() => {
    if (selectedProject) {
      loadStories(selectedProject);
    }
  }, [selectedProject]);

  const handleGenerateTestCases = () => {
    const selected = stories.filter(story => selectedStoryIds.includes(story.id));
    alert('Generating test cases for: ' + selected.map(s => s.key).join(', '));
  };

  return (
    <div style={{ display: 'flex' }}>
      <aside style={{ width: 300, padding: 16, borderRight: '1px solid #eee' }}>
        <div style={{ marginBottom: 16 }}>
          <label htmlFor="jiraProjectSelect" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Jira Project</label>
          <select
            id="jiraProjectSelect"
            value={selectedProject}
            onChange={e => setSelectedProject(e.target.value)}
            style={{ width: '100%', padding: 8 }}
            disabled={jiraProjects.length === 0}
          >
            {jiraProjects.length === 0 && <option value="">No projects found</option>}
            {jiraProjects.map((p: any) => (
              <option key={p.key} value={p.key}>{p.name || p.key}</option>
            ))}
          </select>
        </div>
        <button onClick={() => loadStories(selectedProject)} disabled={!selectedProject || loading} style={{ marginBottom: 12 }}>
          {loading ? 'Loading...' : 'Load Stories'}
        </button>
      </aside>
      <Sidebar
        stories={stories}
        selectedStoryIds={selectedStoryIds}
        onSelectStory={handleSelectStory}
        onLoadStories={() => loadStories(selectedProject)}
        onGenerateTestCases={handleGenerateTestCases}
        loading={loading}
      />
      <main style={{ flex: 1, padding: 32 }}>
        <h1>Jira Test Case Generator</h1>
        <p>Select a project, then select stories from the sidebar and generate test cases.</p>
      </main>
    </div>
  );
};

export default App;
