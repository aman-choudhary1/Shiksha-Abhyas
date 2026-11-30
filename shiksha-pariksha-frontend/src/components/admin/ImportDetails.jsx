import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import api from '../../services/api';
import { EmptyState, SkeletonList } from '../ui/Layout';
import { formatDate } from '../../utils/format';
import { PaperBreakdown, ProblemRows } from './ImportReport';

/* Window showing what happened to every row of one past import */
export default function ImportDetails({ job, onClose }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/admin/question-imports/${job.id}`)
      .then((r) => setReport(r.data.data?.report || null))
      .catch((err) => setError(err.response?.data?.message || 'Could not load details'))
      .finally(() => setLoading(false));
  }, [job.id]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const s = report?.summary;

  // Portal: the page's fade-in transform would otherwise trap the fixed overlay
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="imp-modal" role="dialog" aria-modal="true" aria-labelledby="imp-detail-title">
        <div className="imp-modal-head">
          <div style={{ minWidth: 0 }}>
            <h3 id="imp-detail-title" className="modal-title truncate">{job.file_name}</h3>
            <p className="text-sm text-dim">
              {formatDate(job.created_at, true)} · {job.imported_rows} imported of {job.total_rows} rows
              {s ? ` · ${s.errorRows} errors · ${s.skippedRows} skipped · ${s.warningRows} warnings` : ''}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={15} /> Close
          </button>
        </div>
        <div className="imp-modal-body">
          {loading ? (
            <SkeletonList rows={5} />
          ) : error ? (
            <div className="form-error">{error}</div>
          ) : !report ? (
            <EmptyState compact title="No row details saved" message="This import was done before row-by-row reports were added." />
          ) : (
            <>
              <div><PaperBreakdown papers={report.papers} done /></div>
              <div><ProblemRows rows={report.rows} fileName={job.file_name} /></div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
