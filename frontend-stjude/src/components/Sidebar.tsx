// src/components/Sidebar.tsx

import React, { useState } from 'react';
import { FaUserCircle, FaQuestionCircle } from 'react-icons/fa';
import { ImSpinner2 } from 'react-icons/im';
import { JiraStory } from '../api/jiraClient';

interface SidebarProps {
  stories: JiraStory[];
  selectedStoryIds: string[];
  onSelectStory: (id: string) => void;
  onLoadStories: () => void;
  onGenerateTestCases: () => void;
  loading: boolean;
  onGenerateSyntheticData: (story: JiraStory) => void;
  syntheticDataSelections: { [id: string]: boolean };
  setSyntheticDataSelections: React.Dispatch<React.SetStateAction<{ [id: string]: boolean }>>;
  syntheticLoading?: { [id: string]: boolean };
  syntheticError?: { [id: string]: string };
  syntheticInstructionsMap: { [id: string]: string };
  setSyntheticInstructionsMap: (map: { [id: string]: string }) => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  stories,
  selectedStoryIds,
  onSelectStory,
  onLoadStories,
  onGenerateTestCases,
  loading,
  onGenerateSyntheticData,
  syntheticDataSelections,
  setSyntheticDataSelections,
  syntheticLoading,
  syntheticError,
  syntheticInstructionsMap,
  setSyntheticInstructionsMap
}) => {
  const [search, setSearch] = useState('');
  const filteredStories = stories.filter(story =>
    story.key.toLowerCase().includes(search.toLowerCase()) ||
    story.summary.toLowerCase().includes(search.toLowerCase())
  );
  const handleClearSelection = () => {
    selectedStoryIds.slice().forEach(id => onSelectStory(id));
  };
  return (
    <aside style={{ width: 300, padding: 16, borderRight: '1px solid #e3e8ee', background: '#f7fbff', minHeight: '100vh' }}>
      <h2 style={{ color: '#003366', letterSpacing: 1, marginBottom: 18 }}>Jira Dashboard</h2>
      <button onClick={onLoadStories} disabled={loading} title="Fetch latest Jira stories"
        style={{ background: '#e31b23', color: '#fff', border: 'none', borderRadius: 4, padding: '8px 16px', fontWeight: 600, fontFamily: 'Montserrat, Segoe UI, Arial, sans-serif', cursor: loading ? 'not-allowed' : 'pointer', marginBottom: 10, boxShadow: '0 1px 4px #e31b2322' }}>
        {loading ? <ImSpinner2 className="spin" style={{ verticalAlign: 'middle', marginRight: 8 }} /> : null}
        {loading ? 'Loading...' : 'Load Stories'}
      </button>
      <button onClick={handleClearSelection} disabled={selectedStoryIds.length === 0} title="Clear all selected stories"
        style={{ background: '#003366', color: '#fff', border: 'none', borderRadius: 4, padding: '6px 12px', fontWeight: 600, fontFamily: 'Montserrat, Segoe UI, Arial, sans-serif', cursor: selectedStoryIds.length === 0 ? 'not-allowed' : 'pointer', marginLeft: 8, marginBottom: 10, boxShadow: '0 1px 4px #00336622' }}>
        Clear Selection
      </button>
      {/* Removed Select All Synthetic Data checkbox/button if present */}
      <input
        type="text"
        placeholder="Search stories..."
        value={search}
        onChange={e => setSearch(e.target.value)}
        style={{ width: '100%', marginTop: 8, marginBottom: 12, padding: 8, borderRadius: 6, border: '1px solid #b3c6e0', background: '#fff' }}
      />
      <ul style={{ listStyle: 'none', padding: 0, marginTop: 0, maxHeight: 400, overflowY: 'auto' }}>
        {filteredStories.map(story => (
          <li
            key={story.id}
            style={{
              marginBottom: 12,
              padding: 10,
              borderRadius: 8,
              border: selectedStoryIds.includes(story.id) ? '2px solid #3399ff' : '1px solid #e3e8ee',
              background: selectedStoryIds.includes(story.id) ? '#e6f2ff' : '#fff',
              boxShadow: selectedStoryIds.includes(story.id) ? '0 2px 8px #e3e8ee' : 'none',
              transition: 'background 0.2s, border 0.2s',
              cursor: 'pointer',
              position: 'relative',
            }}
            onMouseEnter={e => (e.currentTarget.style.background = '#f0f6fb')}
            onMouseLeave={e => (e.currentTarget.style.background = selectedStoryIds.includes(story.id) ? '#e6f2ff' : '#fff')}
          >
            <label title={story.summary} style={{ display: 'flex', flexDirection: 'column', cursor: 'pointer' }}>
              <span style={{ display: 'flex', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={selectedStoryIds.includes(story.id)}
                  onChange={() => onSelectStory(story.id)}
                  style={{ accentColor: '#3399ff' }}
                />
                <span style={{ marginLeft: 10, fontWeight: 500, color: '#003366' }}>{story.key}: {story.summary}</span>
                <label style={{ marginLeft: 8, fontSize: 12, color: '#003366', display: 'flex', alignItems: 'center', gap: 2 }}>
                  <input
                    type="checkbox"
                    checked={!!syntheticDataSelections[story.id]}
                    onChange={e => {
                      e.stopPropagation();
                      setSyntheticDataSelections(prev => ({ ...prev, [story.id]: !prev[story.id] }));
                    }}
                    style={{ marginRight: 4 }}
                    aria-label={`Enable synthetic data for ${story.key}`}
                  />
                  Synthetic Data
                  {syntheticLoading && syntheticLoading[story.id] && (
                    <ImSpinner2 className="spin" style={{ marginLeft: 4, fontSize: 14 }} />
                  )}
                  {syntheticError && syntheticError[story.id] && (
                    <span style={{ color: 'red', marginLeft: 4 }}>{syntheticError[story.id]}</span>
                  )}
                </label>
              </span>
              {/* Additional AI Instructions textarea and clear button */}
              {!!syntheticDataSelections[story.id] && (
                <div style={{ position: 'relative', marginTop: 8 }}>
                  <textarea
                    id={`ai-instructions-${story.id}`}
                    rows={3}
                    style={{ width: '100%', fontSize: 13, borderRadius: 4, border: '1px solid #b3c6e0', padding: 6, resize: 'vertical', fontFamily: 'inherit', background: '#f8fafc', minHeight: 38, transition: 'border 0.2s' }}
                    placeholder="Additional AI Instructions (optional)"
                    value={syntheticInstructionsMap[story.id] || ''}
                    onChange={e => setSyntheticInstructionsMap({ ...syntheticInstructionsMap, [story.id]: e.target.value })}
                    aria-label={`AI instructions for story ${story.key}`}
                  />
                  <button
                    type="button"
                    onClick={() => setSyntheticInstructionsMap({ ...syntheticInstructionsMap, [story.id]: '' })}
                    style={{ position: 'absolute', top: 8, right: 8, background: '#003366', border: 'none', borderRadius: 3, padding: '2px 8px', fontSize: 12, color: '#fff', cursor: 'pointer', zIndex: 1 }}
                    aria-label={`Clear AI instructions for story ${story.key}`}
                  >
                    Clear
                  </button>
                </div>
              )}
              <span style={{ display: 'flex', alignItems: 'center', fontSize: 12, color: '#555', marginLeft: 28, marginTop: 4 }}>
                <span style={{ marginRight: 10 }}>
                  <span style={{
                    display: 'inline-block',
                    padding: '2px 8px',
                    borderRadius: 12,
                    background: story.status === 'Done' ? '#d4f5e9' : story.status === 'In Progress' ? '#e6f0ff' : '#f0f0f0',
                    color: story.status === 'Done' ? '#1a7f37' : story.status === 'In Progress' ? '#0052cc' : '#888',
                    fontWeight: 600,
                    fontSize: 11,
                  }}>{story.status || 'N/A'}</span>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', color: '#888' }}>
                  <FaUserCircle style={{ marginRight: 4, fontSize: 14 }} />
                  <span>{story.assignee || 'Unassigned'}</span>
                </span>
              </span>
            </label>
          </li>
        ))}
        {filteredStories.length === 0 && (
          <li style={{ color: '#888', marginTop: 16 }}>No stories found.</li>
        )}
      </ul>
      {/* BDD format hint */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
        <span style={{ fontSize: 12, color: '#555' }}>Output: BDD (Gherkin)</span>
        <span title={
          "AI will generate BDD steps:\n" +
          "Scenario: <short title>\n" +
          "Given <precondition>\n" +
          "And <context>\n" +
          "When <action>\n" +
          "Then <verifiable outcome>"
        } aria-label="BDD format help" style={{ color: '#003366', cursor: 'help', display: 'inline-flex', alignItems: 'center' }}>
          <FaQuestionCircle />
        </span>
      </div>
      <button onClick={onGenerateTestCases} style={{ marginTop: 8, background: '#e31b23', color: '#fff', border: 'none', borderRadius: 4, padding: '10px 16px', fontWeight: 500, cursor: 'pointer', width: '100%' }} title="Generate Testmo-compatible BDD test cases for selected stories">
        Generate Test Cases
      </button>
      <style>{`.spin { animation: spin 1s linear infinite; } @keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
    </aside>
  );
};

export default Sidebar;
