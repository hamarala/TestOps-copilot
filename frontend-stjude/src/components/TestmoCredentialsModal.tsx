
import React from 'react';
// ...existing code...

interface TestmoCredentialsModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: { project: string; folder: string }) => void;
  loading?: boolean;
  error?: string;
}

interface TestmoProject {
  id: number;
  name: string;
}

const TestmoCredentialsModal: React.FC<TestmoCredentialsModalProps> = ({ open, onClose, onSubmit, loading, error }) => {
  const [project, setProject] = React.useState('');
  const [folder, setFolder] = React.useState('');
  const [projects, setProjects] = React.useState<TestmoProject[]>([]);
  const [projectsLoading, setProjectsLoading] = React.useState(false);
  const [projectsError, setProjectsError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setProjectsLoading(true);
      setProjectsError(null);
      fetch('/api/testmo_projects')
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data.projects)) {
            setProjects(data.projects);
          } else {
            setProjects([]);
            setProjectsError('Failed to load projects');
          }
          setProjectsLoading(false);
        })
        .catch(err => {
          setProjects([]);
          setProjectsError('Failed to load projects');
          setProjectsLoading(false);
        });
      setProject('');
      setFolder('');
    }
  }, [open]);

  if (!open) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.25)', zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{ background: '#fff', borderRadius: 10, padding: 32, minWidth: 340, boxShadow: '0 2px 16px #00336622', position: 'relative' }}>
        <h2 style={{ marginTop: 0, color: '#003366', fontWeight: 700, fontSize: 22 }}>Export to Testmo</h2>
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontWeight: 600, color: '#003366', fontSize: 15 }}>Testmo Project</label>
          {projectsLoading ? (
            <div style={{ color: '#888', fontSize: 14 }}>Loading projects…</div>
          ) : projectsError ? (
            <div style={{ color: 'red', fontSize: 14 }}>{projectsError}</div>
          ) : (
            <select
              value={project}
              onChange={e => setProject(e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 5, border: '1px solid #b3c6e0', marginTop: 4 }}
            >
              <option value="">Select a project</option>
              {projects.map(p => (
                <option key={p.id} value={p.name}>{p.name}</option>
              ))}
            </select>
          )}
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontWeight: 600, color: '#003366', fontSize: 15 }}>Testmo Folder</label>
          <input type="text" value={folder} onChange={e => setFolder(e.target.value)} placeholder="Folder name" style={{ width: '100%', padding: 8, borderRadius: 5, border: '1px solid #b3c6e0', marginTop: 4 }} />
        </div>
        <div style={{ fontSize: 13, color: '#888', marginBottom: 12 }}>
          Testmo URL and credentials are securely managed in the backend.
        </div>
        {error && <div style={{ color: 'red', marginBottom: 12 }}>{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button onClick={onClose} style={{ padding: '8px 18px', borderRadius: 5, border: '1px solid #ccc', background: '#fff', color: '#003366', fontWeight: 500, cursor: 'pointer' }} disabled={loading}>Cancel</button>
          <button onClick={() => onSubmit({ project, folder })} style={{ padding: '8px 18px', borderRadius: 5, border: 'none', background: '#003366', color: '#fff', fontWeight: 600, cursor: 'pointer' }} disabled={loading || !project || !folder}>{loading ? 'Exporting...' : 'Export'}</button>
        </div>
      </div>
    </div>
  );
};

export default TestmoCredentialsModal;
