import React, { useMemo, useState } from 'react';
import { Ban, CheckCircle2, ChevronDown, Download, ListChecks, XCircle } from 'lucide-react';
import { EmptyState, SearchInput } from '../ui/Layout';
import './ExcelImport.css';

const PAGE_SIZE = 50;

const ROW_STATUS = {
  error: { label: 'Error', cls: 'badge-danger' },
  duplicate: { label: 'Already in bank', cls: 'badge-danger' },
  skipped: { label: 'Skipped', cls: 'badge-info' },
  warning: { label: 'Warning', cls: 'badge-warning' },
};

const FILTERS = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'error', label: 'Errors', match: (r) => r.status === 'error' },
  { id: 'duplicate', label: 'Already in bank', match: (r) => r.status === 'duplicate' },
  { id: 'skipped', label: 'Skipped', match: (r) => r.status === 'skipped' },
  { id: 'warning', label: 'Warnings', match: (r) => r.status === 'warning' },
];

/* Short heading used to group the same kind of problem */
const REASONS = {
  qno_missing: 'Question No. is empty',
  qno_invalid: 'Question No. is not a number',
  subject_missing: 'Subject is empty',
  subject_long: 'Subject is too long',
  exam_missing: 'Exam name is empty',
  exam_long: 'Exam name is too long',
  shift_long: 'Shift / Session is too long',
  year_invalid: 'Year is not valid',
  question_missing: 'Question text is empty',
  option_a_missing: 'Option A is empty',
  option_b_missing: 'Option B is empty',
  option_c_missing: 'Option C is empty',
  option_d_missing: 'Option D is empty',
  answer_missing: 'Correct Answer is empty',
  answer_invalid: 'Correct Answer is not A/B/C/D',
  dup_qno: 'Question No. repeated in the file',
  dup_text: 'Question text repeated in the file',
  exists_in_bank: 'Already in the question bank',
  hindi_missing: 'Hindi question missing',
  english_missing: 'English question missing',
};

/* CSV cell: quoted, and protected against spreadsheet formula injection */
function csvCell(value) {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

function downloadCsv(rows, fileName) {
  const head = ['Excel Row', 'Question No.', 'Subject', 'Paper', 'Status', 'Column', 'Column Name', 'Value in cell', 'Problem', 'How to fix'];
  const lines = [head];
  rows.forEach((r) => r.issues.forEach((i) => {
    lines.push([r.excelRow, r.question_no, r.subject, r.paper, ROW_STATUS[r.status]?.label, i.column, i.header, i.value, i.message, i.fix]);
  }));
  // BOM so Excel opens Hindi text correctly
  const blob = new Blob(['﻿', lines.map((l) => l.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${String(fileName || 'import').replace(/\.xlsx$/i, '')}_problems.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ── Why the import is (or was) stopped ── */
export function BlockerList({ blockers }) {
  if (!blockers?.length) return null;
  return (
    <ul className="imp-blockers">
      {blockers.map((b, i) => (
        <li key={`${b.code}-${i}`}>
          <Ban size={15} />
          <div>
            <div className="imp-blocker-msg">{b.message}</div>
            {b.fix && <div className="imp-blocker-fix">{b.fix}</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ── Header row problem: required columns not found ── */
export function MissingColumns({ info, message }) {
  return (
    <div className="card imp-section">
      <div className="imp-verdict is-bad">
        <XCircle size={20} />
        <div>
          <h3>{info ? 'Required columns are missing' : 'This file could not be read'}</h3>
          <p>{info ? `Sheet "${info.sheetName}", row 1 (header row).` : message}</p>
        </div>
      </div>
      {info && (
        <div className="imp-columns-grid">
          <div>
            <h4>Add these columns ({info.missingDisplayNames?.length})</h4>
            <div className="imp-chips">
              {info.missingDisplayNames?.map((n) => <span key={n} className="badge badge-danger">{n}</span>)}
            </div>
          </div>
          <div>
            <h4>Headers found in your file</h4>
            <div className="imp-chips">
              {info.foundColumns?.length
                ? [...info.foundColumns].sort((a, b) => a.letter.length - b.letter.length || a.letter.localeCompare(b.letter)).map((c) => <span key={c.letter} className="badge badge-muted">{c.letter}: {c.header}</span>)
                : <span className="text-sm text-dim">Row 1 is empty. The column names must be in the first row.</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Per paper numbers ── */
export function PaperBreakdown({ papers, done }) {
  if (!papers?.length) return null;
  const hasReplace = papers.some((p) => p.replaces > 0);
  return (
    <div className="data-table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Exam paper</th>
            <th className="cell-right">Rows</th>
            <th className="cell-right">{done ? 'Imported' : 'Will import'}</th>
            <th className="cell-right">Errors</th>
            <th className="cell-right">Already in bank</th>
            {hasReplace && <th className="cell-right">{done ? 'Replaced' : 'Will be replaced'}</th>}
          </tr>
        </thead>
        <tbody>
          {papers.map((p) => {
            const ready = done ? p.imported : p.ready;
            return (
              <tr key={p.key}>
                <td className="cell-title">{p.label}</td>
                <td className="cell-right">{p.total}</td>
                <td className={`cell-right fw-600 ${ready ? 'text-success' : ''}`}>{ready}</td>
                <td className={`cell-right ${p.errors ? 'fw-600 text-danger' : 'cell-muted'}`}>{p.errors}</td>
                <td className="cell-right cell-muted">{p.existing}</td>
                {hasReplace && <td className="cell-right cell-muted">{p.replaces}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ── Which Excel column was used for what ── */
export function ColumnInfo({ columns, ignored }) {
  const [open, setOpen] = useState(false);
  if (!columns?.length) return null;
  return (
    <div className="imp-columns">
      <button type="button" className="imp-columns-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <CheckCircle2 size={14} color="var(--clr-success)" />
        {columns.length} columns matched
        {ignored?.length ? `, ${ignored.length} ignored` : ''}
        <ChevronDown size={14} style={{ transform: open ? 'rotate(180deg)' : 'none' }} />
      </button>
      {open && (
        <div className="imp-columns-grid">
          <div>
            <h4>Used for import</h4>
            <div className="imp-chips">
              {columns.map((c) => <span key={c.letter} className="badge badge-success">{c.letter}: {c.header}</span>)}
            </div>
          </div>
          {ignored?.length > 0 && (
            <div>
              <h4>Ignored</h4>
              <div className="imp-chips">
                {ignored.map((c) => <span key={c.letter} className="badge badge-muted" title={c.reason}>{c.letter}: {c.header}</span>)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Every problem row: where, what, why and how to fix ── */
export function ProblemRows({ rows = [], fileName }) {
  const [filter, setFilter] = useState('all');
  const [reason, setReason] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const reasons = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => r.issues.forEach((i) => {
      const entry = map.get(i.code) || { code: i.code, severity: i.severity, count: 0 };
      entry.count++;
      map.set(i.code, entry);
    }));
    const rank = { error: 0, skipped: 1, warning: 2 };
    return [...map.values()].sort((a, b) => rank[a.severity] - rank[b.severity] || b.count - a.count);
  }, [rows]);

  const filtered = useMemo(() => {
    const match = FILTERS.find((f) => f.id === filter).match;
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (!match(r)) return false;
      if (reason && !r.issues.some((i) => i.code === reason)) return false;
      if (!q) return true;
      return /^\d+$/.test(q)
        ? String(r.excelRow) === q || String(r.question_no) === q
        : `${r.subject} ${r.paper} ${r.issues.map((i) => `${i.header} ${i.message} ${i.value}`).join(' ')}`.toLowerCase().includes(q);
    });
  }, [rows, filter, reason, search]);

  if (rows.length === 0) {
    return <EmptyState compact icon={ListChecks} title="No problems found" message="Every row in this file is clean." />;
  }

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const change = (fn) => (value) => { fn(value); setPage(1); };

  return (
    <div>
      <div className="imp-reasons">
        {reasons.map((r) => (
          <button
            key={r.code}
            type="button"
            className={`imp-reason is-${r.severity} ${reason === r.code ? 'active' : ''}`}
            onClick={() => { setReason(reason === r.code ? null : r.code); setFilter('all'); setPage(1); }}
            aria-pressed={reason === r.code}
            title="Click to show only these rows"
          >
            <strong>{r.count}</strong> {REASONS[r.code] || r.code}
          </button>
        ))}
      </div>

      <div className="imp-toolbar">
        <div className="filter-chips">
          {FILTERS.map((f) => {
            const n = rows.filter(f.match).length;
            if (f.id !== 'all' && n === 0) return null;
            return (
              <button
                key={f.id}
                type="button"
                className={`filter-chip ${filter === f.id ? 'active' : ''}`}
                onClick={() => change(setFilter)(f.id)}
              >
                {f.label} <span className="chip-count">{n}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <SearchInput value={search} onChange={change(setSearch)} placeholder="Row no., subject, problem…" width={230} />
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadCsv(filtered, fileName)} disabled={!filtered.length}>
            <Download size={13} /> Download list (CSV)
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState compact icon={ListChecks} title="No matching rows" message="Clear the filter or search." />
      ) : (
        <div className="data-table-wrap">
          <table className="data-table imp-table">
            <thead>
              <tr>
                <th>Excel row</th>
                <th>Question</th>
                <th>Status</th>
                <th>Where (column)</th>
                <th>Why, and how to fix</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const st = ROW_STATUS[r.status] || ROW_STATUS.warning;
                return r.issues.map((i, idx) => (
                  <tr key={`${r.excelRow}-${idx}`} className={idx > 0 ? 'imp-sub-row' : ''}>
                    {idx === 0 && (
                      <>
                        <td rowSpan={r.issues.length} className="imp-rowno">{r.excelRow}</td>
                        <td rowSpan={r.issues.length}>
                          <div className="fw-600">{r.question_no ? `Q${String(r.question_no).replace(/^q\.?\s*/i, '')}` : '—'}</div>
                          <div className="text-xs text-dim">{r.subject || 'No subject'}</div>
                          <div className="text-xs text-dim">{r.paper}</div>
                        </td>
                        <td rowSpan={r.issues.length}><span className={`badge ${st.cls}`}>{st.label}</span></td>
                      </>
                    )}
                    <td>
                      <div className="flex items-center gap-2">
                        {i.column && <span className="imp-col">{i.column}</span>}
                        <span className="text-sm">{i.header}</span>
                      </div>
                      {i.value && <div className="imp-value" title={i.value}>Cell value: “{i.value}”</div>}
                    </td>
                    <td>
                      <div className={`imp-msg is-${i.severity}`}>{i.message}</div>
                      <div className="text-xs text-dim">{i.fix}</div>
                    </td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="imp-pager">
          <span className="text-sm text-dim">
            Rows {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, filtered.length)} of {filtered.length}
          </span>
          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary btn-sm" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
