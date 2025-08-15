import React from 'react';

interface SyntheticDataReviewModalProps {
  open: boolean;
  syntheticDataMap: { [id: string]: string };
  requirements: { id: string; label: string }[];
  onChange: (id: string, value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
  loading?: boolean;
}

const SyntheticDataReviewModal: React.FC<SyntheticDataReviewModalProps> = ({
  open,
  syntheticDataMap,
  requirements,
  onChange,
  onClose,
  onConfirm,
  loading
}) => {
  if (!open) return null;
  return (
    <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.3)', zIndex: 2000 }}>
      <div className="modal-content" style={{ background: '#fff', borderRadius: 8, maxWidth: 700, margin: '60px auto', padding: 32, boxShadow: '0 2px 16px rgba(0,0,0,0.15)', maxHeight: '80vh', overflowY: 'auto' }}>
        <h2 style={{ marginBottom: 18 }}>Review & Edit Synthetic Data</h2>
        <div style={{ marginBottom: 18, color: '#003366', fontWeight: 500 }}>
          Please review and edit the synthetic data for each requirement before generating test cases.
        </div>
        {requirements.map(req => (
          <div key={req.id} style={{ marginBottom: 18 }}>
            <div style={{ fontWeight: 600, color: '#003366', marginBottom: 4 }}>{req.label}</div>
            <textarea
              value={syntheticDataMap[req.id] || ''}
              onChange={e => onChange(req.id, e.target.value)}
              rows={6}
              style={{ width: '100%', borderRadius: 6, border: '1px solid #b3c6e0', padding: 10, fontSize: 15, marginBottom: 4, fontFamily: 'monospace' }}
            />
          </div>
        ))}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 18 }}>
          <button onClick={onClose} style={{ background: '#e0e7ef', color: '#003366', border: 'none', borderRadius: 4, padding: '8px 18px', fontWeight: 500, cursor: 'pointer' }} disabled={loading}>
            Cancel
          </button>
          <button onClick={onConfirm} style={{ background: '#0052cc', color: '#fff', border: 'none', borderRadius: 4, padding: '8px 24px', fontWeight: 600, cursor: 'pointer' }} disabled={loading}>
            {loading ? 'Generating Test Cases...' : 'Confirm & Generate Test Cases'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SyntheticDataReviewModal;
