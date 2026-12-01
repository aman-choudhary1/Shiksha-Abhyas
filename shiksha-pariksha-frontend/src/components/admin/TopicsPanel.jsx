import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Tags, UploadCloud } from 'lucide-react';
import api from '../../services/api';
import { Panel, ProgressBar } from '../ui/Layout';
import { useToast } from '../ui/Feedback';

/* Add topics and explanations to questions that are already imported */
export default function TopicsPanel() {
  const toast = useToast();
  const fileRef = useRef(null);
  const [summary, setSummary] = useState(null);
  const [subjectId, setSubjectId] = useState('');
  const [busy, setBusy] = useState('');
  const [report, setReport] = useState(null);

  const load = useCallback(() => api.get('/admin/question-details/summary')
    .then((res) => setSummary(res.data.data))
    .catch(() => setSummary(null)), []);

  useEffect(() => { load(); }, [load]);

  const download = async () => {
    setBusy('download');
    try {
      const res = await api.get('/admin/question-details/export', {
        params: subjectId ? { subject_id: subjectId } : {}, responseType: 'blob', timeout: 120000,
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Topics_and_Explanations.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not download the file');
    } finally {
      setBusy('');
    }
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('upload');
    setReport(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await api.post('/admin/question-details/import', form, {
        headers: { 'Content-Type': 'multipart/form-data' }, timeout: 180000,
      });
      setReport(res.data.data);
      toast.success(`${res.data.data.updated} question(s) updated`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setBusy('');
    }
  };

  if (!summary) return null;
  const pct = (n) => (summary.total ? (n / summary.total) * 100 : 0);

  return (
    <Panel
      className="mb-6"
      icon={Tags}
      title="Topics & explanations"
      subtitle="Download the questions, fill the Topic and Explanation columns, upload the file again. Answers and tests are not changed."
    >
      <div className="stats-grid stats-grid-3" style={{ marginBottom: 14 }}>
        <div>
          <div className="text-sm fw-600" style={{ marginBottom: 6 }}>With topic: {summary.with_topic} / {summary.total}</div>
          <ProgressBar value={pct(summary.with_topic)} tone="var(--clr-primary)" />
        </div>
        <div>
          <div className="text-sm fw-600" style={{ marginBottom: 6 }}>With explanation: {summary.with_explanation} / {summary.total}</div>
          <ProgressBar value={pct(summary.with_explanation)} tone="var(--clr-success)" />
        </div>
      </div>

      <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
        <select className="input-field" style={{ width: 'auto', maxWidth: 340 }} value={subjectId} onChange={(e) => setSubjectId(e.target.value)} aria-label="Subject to download">
          <option value="">All subjects ({summary.total})</option>
          {summary.subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name} ({s.with_topic}/{s.total} with topic)</option>
          ))}
        </select>
        <button type="button" className="btn btn-secondary" onClick={download} disabled={busy !== ''}>
          <Download size={15} /> {busy === 'download' ? 'Preparing…' : 'Download Excel'}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()} disabled={busy !== ''}>
          <UploadCloud size={15} /> {busy === 'upload' ? 'Updating…' : 'Upload filled file'}
        </button>
        <input ref={fileRef} type="file" accept=".xlsx" hidden onChange={upload} />
      </div>

      {report && (
        <div role="status" style={{ marginTop: 14 }}>
          <p className="text-sm">
            <strong>{report.updated}</strong> updated · {report.unchanged} already up to date · {report.skipped} skipped
            {report.filled === 0 && '. No row had a topic or explanation filled in.'}
          </p>
          {report.problems.length > 0 && (
            <ul className="text-sm text-danger" style={{ marginTop: 8, maxHeight: 180, overflowY: 'auto', paddingLeft: 18 }}>
              {report.problems.map((p) => <li key={p.excelRow}>Excel row {p.excelRow}: {p.reason}</li>)}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}
