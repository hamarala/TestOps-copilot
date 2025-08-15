import React, { useState } from 'react';

interface SyntheticDataModalProps {
  requirement: string;
  defaultPrompt: string;
  open: boolean;
  onClose: () => void;
  onGenerate: (prompt: string) => void;
}

const SyntheticDataModal: React.FC<SyntheticDataModalProps> = ({
  requirement,
  defaultPrompt,
  open,
  onClose,
  onGenerate
}) => {
  const [prompt, setPrompt] = useState(defaultPrompt);

  React.useEffect(() => {
    setPrompt(defaultPrompt);
  }, [defaultPrompt, open]);

  if (!open) return null;

  return (
    <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.3)', zIndex: 1000 }}>
      <div className="modal-content" style={{ background: '#fff', borderRadius: 8, maxWidth: 540, margin: '60px auto', padding: 32, boxShadow: '0 2px 16px rgba(0,0,0,0.15)' }}>
        <h2 style={{ marginBottom: 12 }}>Generate Synthetic Data</h2>
        <div style={{ marginBottom: 10, color: '#003366', fontWeight: 500 }}>Requirement/Story:</div>
        <div style={{ background: '#f7fbff', border: '1px solid #e3e8ee', borderRadius: 6, padding: 10, marginBottom: 18, fontSize: 15 }}>{requirement}</div>
        <label style={{ fontWeight: 500, color: '#003366', marginBottom: 6, display: 'block' }}>
          AI Prompt (editable):
        </label>
        <textarea
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          rows={7}
          style={{ width: '100%', borderRadius: 6, border: '1px solid #b3c6e0', padding: 10, fontSize: 15, marginBottom: 10 }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button onClick={() => setPrompt(defaultPrompt)} style={{ background: '#e0e7ef', color: '#003366', border: 'none', borderRadius: 4, padding: '6px 14px', fontWeight: 500, cursor: 'pointer' }}>
            Reset to Default
          </button>
          <div>
            <button onClick={onClose} style={{ marginRight: 10, background: '#e0e7ef', color: '#003366', border: 'none', borderRadius: 4, padding: '6px 14px', fontWeight: 500, cursor: 'pointer' }}>
              Cancel
            </button>
            <button onClick={() => onGenerate(prompt)} style={{ background: '#0052cc', color: '#fff', border: 'none', borderRadius: 4, padding: '6px 18px', fontWeight: 500, cursor: 'pointer' }}>
              Generate
            </button>
          </div>
        </div>
        <div style={{ marginTop: 18, color: '#888', fontSize: 13 }}>
          Tip: Edit the prompt to customize the data, e.g., specify names, date ranges, or data format.
        </div>
      </div>
    </div>
  );
};

export default SyntheticDataModal;
