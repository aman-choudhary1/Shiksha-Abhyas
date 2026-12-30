import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileBarChart } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, Panel, EmptyState, SkeletonList, SearchInput } from '../ui/Layout';
import { formatDate } from '../../utils/format';
import { useToast } from '../ui/Feedback';

const STAFF_GROUPS = {
  REGULAR: 'Regular', SAGES: 'SAGES', GUEST: 'Guest', NAGAR_NIGAM: 'Nagar Nigam', OTHER: 'Other', UNKNOWN: 'Not known',
};
const VSK_ROLES = { Teacher: 'Teaching', headMaster: 'Head master', nonTeaching: 'Non-teaching' };
const PAGE = 25;

const pct = (v) => (v == null ? '—' : `${v}%`);

/**
 * Who took which test and how they scored. The API narrows a district login to its own
 * district; an admin sees everyone and can also pick a district.
 */
export default function TestReports() {
  const toast = useToast();
  const [filters, setFilters] = useState({ test_id: '', staff_group: '', vsk_role: '', district: '', search: '' });
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState(null);
  const [list, setList] = useState({ rows: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const params = useCallback(() => Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), [filters]);
  const set = (key) => (e) => { setFilters((f) => ({ ...f, [key]: e.target.value })); setPage(1); };

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.all([
      api.get('/reports/summary', { params: params() }),
      api.get('/reports/attempts', { params: { ...params(), page, limit: PAGE } }),
    ])
      .then(([s, a]) => { if (live) { setSummary(s.data.data); setList(a.data.data); } })
      .catch((err) => toast.error(err.response?.data?.message || 'Could not load the reports'))
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [params, page, toast]);

  const download = async () => {
    setExporting(true);
    try {
      const res = await api.get('/reports/attempts/export', { params: params(), responseType: 'blob', timeout: 120000 });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Shiksha-Abhyas_Test-Results_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not download the file');
    } finally {
      setExporting(false);
    }
  };

  const t = summary?.totals;
  const pages = Math.max(1, Math.ceil(list.total / PAGE));

  return (
    <div className="fade-up">
      <PageHeader
        title="Test Reports"
        subtitle={summary?.scopeDistrict
          ? `Results of staff in your district (code ${summary.scopeDistrict}).`
          : 'Results of every staff member who took a test: teaching, non-teaching, SAGES, guest, Nagar Nigam and others.'}
        actions={
          <button type="button" className="btn btn-primary" onClick={download} disabled={exporting || !list.total}>
            <Download size={15} /> {exporting ? 'Preparing…' : 'Download Excel'}
          </button>
        }
      />

      <div className="flex items-center gap-2 flex-wrap mb-4">
        <select style={{ width: 'auto', minWidth: 160 }} value={filters.test_id} onChange={set('test_id')} aria-label="Test">
          <option value="">All tests</option>
          {(summary?.tests || []).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
        </select>
        <select style={{ width: 'auto', minWidth: 160 }} value={filters.staff_group} onChange={set('staff_group')} aria-label="Staff group">
          <option value="">All staff groups</option>
          {Object.entries(STAFF_GROUPS).filter(([k]) => k !== 'UNKNOWN').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select style={{ width: 'auto', minWidth: 160 }} value={filters.vsk_role} onChange={set('vsk_role')} aria-label="Staff type">
          <option value="">All staff types</option>
          {Object.entries(VSK_ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {!summary?.scopeDistrict && (
          <select style={{ width: 'auto', minWidth: 160 }} value={filters.district} onChange={set('district')} aria-label="District">
            <option value="">All districts</option>
            {(summary?.districts || []).map((d) => <option key={d} value={d}>District {d}</option>)}
          </select>
        )}
        <SearchInput value={filters.search} onChange={(v) => { setFilters((f) => ({ ...f, search: v })); setPage(1); }} placeholder="Name, code or school…" />
      </div>

      <div className="stats-grid stats-grid-3 mb-4">
        {[
          ['Attempts', t?.attempts],
          ['Staff who took a test', t?.people],
          ['Average score', t ? pct(t.avg_percentage) : null],
        ].map(([label, value]) => (
          <div className="stat-card" key={label}>
            <div className="text-muted text-sm">{label}</div>
            <div className="fw-600" style={{ fontSize: '1.7rem', lineHeight: 1.3 }}>{value ?? '—'}</div>
          </div>
        ))}
      </div>

      {summary?.byStaffGroup?.length > 0 && (
        <Panel title="By staff group" className="mb-4" flush>
          <table className="data-table">
            <thead><tr><th>Staff group</th><th>Staff</th><th>Attempts</th><th>Average</th></tr></thead>
            <tbody>
              {summary.byStaffGroup.map((g) => (
                <tr key={g.staff_group}>
                  <td className="fw-600">{STAFF_GROUPS[g.staff_group] || g.staff_group}</td>
                  <td>{g.people}</td><td>{g.attempts}</td><td>{pct(g.avg_percentage)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      <div className="data-table-wrap">
        {loading ? (
          <div style={{ padding: 16 }}><SkeletonList rows={6} /></div>
        ) : list.rows.length === 0 ? (
          <EmptyState icon={FileBarChart} title="No results yet" message="Results appear here once staff submit a test." />
        ) : (
          <table className="data-table">
            <thead>
              <tr><th>Staff</th><th>School</th><th>Test</th><th>Score</th><th>Submitted</th></tr>
            </thead>
            <tbody>
              {list.rows.map((r) => (
                <tr key={r.id}>
                  <td style={{ maxWidth: 260 }}>
                    <div className="cell-title truncate" title={r.full_name}>{r.full_name}</div>
                    <span className="cell-sub">
                      {r.login_id || '—'} · {VSK_ROLES[r.vsk_role] || 'Staff'} · {STAFF_GROUPS[r.staff_group] || 'Not known'}
                    </span>
                  </td>
                  <td style={{ maxWidth: 260 }}>
                    <div className="truncate" title={r.school_name || ''}>{r.school_name || '—'}</div>
                    <span className="cell-sub">{r.udise_code || ''}{r.district_cd ? ` · District ${r.district_cd}` : ''}</span>
                  </td>
                  <td style={{ maxWidth: 260 }}><div className="truncate" title={r.test_title}>{r.test_title}</div></td>
                  <td>
                    <span className="fw-600">{r.score ?? '—'}/{(r.skipped_subject ? r.counted_marks : r.total_marks) ?? '—'}</span>{' '}
                    <span className="cell-sub">{pct(r.percentage)}</span>
                    {r.skipped_subject && <span className="cell-sub" style={{ display: 'block' }} title={`Whole paper: ${pct(r.raw_percentage)}`}>{r.skipped_subject} not counted</span>}
                    {r.status === 'timed_out' && <span className="badge badge-warning" style={{ marginLeft: 6 }}>Timed out</span>}
                    {r.is_exam && (
                      <span className={`badge ${r.submit_reason === 'violations' ? 'badge-danger' : r.violations ? 'badge-warning' : 'badge-muted'}`} style={{ marginLeft: 6 }}
                        title={r.submit_reason === 'violations' ? 'Submitted by the system after too many warnings' : 'Taken in the Exam Centre'}>
                        Exam{r.violations ? ` · ${r.violations} warning${r.violations > 1 ? 's' : ''}` : ''}
                      </span>
                    )}
                  </td>
                  <td className="cell-muted">{formatDate(r.submitted_at, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between mt-3">
          <span className="cell-sub">Page {page} of {pages} · {list.total} results</span>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
