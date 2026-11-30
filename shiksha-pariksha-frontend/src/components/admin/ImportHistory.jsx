import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { History, FileSpreadsheet, UploadCloud, Database, Eye } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, EmptyState, SkeletonList } from '../ui/Layout';
import { formatDate } from '../../utils/format';
import ImportDetails from './ImportDetails';

const STATUS = {
  completed: { cls: 'badge-success', label: 'Completed' },
  completed_with_errors: { cls: 'badge-warning', label: 'Completed with errors' },
  failed: { cls: 'badge-danger', label: 'Failed' },
  processing: { cls: 'badge-info', label: 'Processing' },
};

export default function ImportHistory() {
  const navigate = useNavigate();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    api.get('/admin/question-imports/history')
      .then((r) => setHistory(r.data.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="fade-up">
      <PageHeader
        title="Import History"
        subtitle="Every Excel question upload, with how many rows were imported or rejected."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/admin/questions')}>
              <Database size={15} /> Manage / delete papers
            </button>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/admin/import')}>
              <UploadCloud size={15} /> New Import
            </button>
          </>
        }
      />

      <div className="data-table-wrap">
        {loading ? (
          <div style={{ padding: 16 }}><SkeletonList rows={5} /></div>
        ) : history.length === 0 ? (
          <EmptyState
            icon={History}
            title="No imports yet"
            message="Uploads from the Import Questions page will show up here."
          />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>File</th>
                <th>Exam paper(s)</th>
                <th>Status</th>
                <th className="cell-right">Rows</th>
                <th className="cell-right">Imported</th>
                <th className="cell-right">Rejected / Skipped</th>
                <th>Uploaded</th>
                <th className="cell-right">Details</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => {
                const st = STATUS[h.status] || STATUS.processing;
                return (
                  <tr key={h.id}>
                    <td style={{ maxWidth: 280 }}>
                      <span className="flex items-center gap-2">
                        <FileSpreadsheet size={15} color="var(--clr-success)" style={{ flexShrink: 0 }} />
                        <span className="cell-title truncate" title={h.file_name}>{h.file_name}</span>
                      </span>
                    </td>
                    <td className="cell-muted" style={{ maxWidth: 280 }}>
                      <span className="truncate" style={{ display: 'block' }} title={h.exam_name}>
                        {h.exam_name || '—'}{h.shift && h.exam_name && !h.exam_name.includes(h.shift) ? ` · ${h.shift}` : ''}
                      </span>
                    </td>
                    <td><span className={`badge ${st.cls}`}>{st.label}</span></td>
                    <td className="cell-right fw-600">{h.total_rows}</td>
                    <td className="cell-right fw-600 text-success">{h.imported_rows}</td>
                    <td className={`cell-right ${h.failed_rows > 0 ? 'fw-600 text-danger' : 'cell-muted'}`}>{h.failed_rows}</td>
                    <td className="cell-muted">{formatDate(h.created_at, true)}</td>
                    <td className="cell-right">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(h)}>
                        <Eye size={13} /> View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {selected && <ImportDetails job={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
