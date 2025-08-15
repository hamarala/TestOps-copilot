import React, { useState } from 'react';

interface Story {
  id: string;
  key: string;
  summary: string;
  description: string;
  acceptanceCriteria: string;
  testData: string;
}

interface SidebarProps {
  stories: Story[];
  selectedStoryIds: string[];
  onSelectStory: (id: string) => void;
  onLoadStories: () => void;
  onGenerateTestCases: () => void;
  loading: boolean;
  syntheticDataSelections?: { [id: string]: boolean };
  syntheticInstructionsMap?: { [id: string]: string };
  setSyntheticInstructionsMap?: (map: { [id: string]: string }) => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  stories,
  selectedStoryIds,
  onSelectStory,
  onLoadStories,
  onGenerateTestCases,
  loading,
  syntheticDataSelections = {},
  syntheticInstructionsMap = {},
  setSyntheticInstructionsMap,
}) => {
  return (
    <aside style={{ width: 320, background: '#f7f7f7', padding: 24, height: '100vh', boxSizing: 'border-box', borderRight: '1px solid #e0e0e0' }}>
      <h2>Jira Stories</h2>
      <button onClick={onLoadStories} disabled={loading} style={{ marginBottom: 16 }}>
        {loading ? 'Loading...' : 'Load Stories'}
      </button>
      <div style={{ maxHeight: 400, overflowY: 'auto', marginBottom: 16 }}>
        {stories.length === 0 && <div style={{ color: '#888' }}>No stories loaded.</div>}
        {stories.map(story => (
          <div key={story.id} style={{ display: 'flex', alignItems: 'flex-start', marginBottom: 16, gap: 8, background: '#fff', borderRadius: 6, boxShadow: '0 1px 4px #e0e0e0', padding: 10 }}>
            <input
              type="checkbox"
              checked={selectedStoryIds.includes(story.id)}
              onChange={() => onSelectStory(story.id)}
              style={{ marginTop: 4, marginRight: 8 }}
              aria-label={`Select story ${story.key}`}
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 500, fontSize: 15, color: '#003366', marginBottom: 2 }}>{story.key}: {story.summary}</div>
              <div style={{ fontSize: 12, color: '#666' }}>ID: {story.id}</div>
              <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>{story.description}</div>
              {setSyntheticInstructionsMap && syntheticDataSelections && syntheticDataSelections[story.id] && (
                <>
                  <div style={{ position: 'relative', marginTop: 4 }}>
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
                      style={{ position: 'absolute', top: 8, right: 8, background: '#e0e7ef', border: 'none', borderRadius: 3, padding: '2px 8px', fontSize: 12, color: '#003366', cursor: 'pointer', zIndex: 1 }}
                      aria-label={`Clear AI instructions for story ${story.key}`}
                    >
                      Clear
                    </button>
                  </div>
                  <textarea
                    id={`test-data-${story.id}`}
                    rows={3}
                    style={{ width: '100%', fontSize: 13, borderRadius: 4, border: '1px solid #b3c6e0', padding: 6, resize: 'vertical', fontFamily: 'inherit', background: '#f8fafc', minHeight: 38, transition: 'border 0.2s', marginTop: 8 }}
                    placeholder="Test Data (optional)"
                    value={story.testData || ''}
                    readOnly
                    aria-label={`Test data for story ${story.key}`}
                  />
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      <button onClick={onGenerateTestCases} disabled={selectedStoryIds.length === 0}>
        Generate Test Cases
      </button>
    </aside>
  );
};

export default Sidebar;
