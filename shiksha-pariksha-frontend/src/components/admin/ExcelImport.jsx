import React, { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Rocket,
  Rows3,
  SearchCheck,
  SkipForward,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import api from '../../services/api';
import KpiCard from '../common/KpiCard';
import { PageHeader, Panel } from '../ui/Layout';
import { useToast, useConfirm } from '../ui/Feedback';
import { BlockerList, ColumnInfo, MissingColumns, PaperBreakdown, ProblemRows } from './ImportReport';
import './ExcelImport.css';

// Large workbooks take longer than the default API timeout
const UPLOAD_TIMEOUT = 5 * 60 * 1000;

const INITIAL_SETTINGS = {
  mode: 'strict',
  policy: 'reject_duplicates',
  confirmReplace: false,
  examName: '',
  year: '',
  shift: '',
};

export default function ExcelImport() {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const inputRef = useRef(null);
  const requestSeq = useRef(0);

  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [busy, setBusy] = useState(null); // 'validate' | 'import'
  const [progress, setProgress] = useState(0);
  const [report, setReport] = useState(null);
  const [phase, setPhase] = useState(null); // 'checked' | 'imported' | 'rejected'
  const [fileError, setFileError] = useState(null);

  const resetResults = () => {
    requestSeq.current++;
    setReport(null);
    setPhase(null);
    setFileError(null);
    setBusy(null);
  };

  const send = async (kind, currentFile, current) => {
    const seq = ++requestSeq.current;
    setBusy(kind);
    setProgress(0);
    setFileError(null);

    const form = new FormData();
    form.append('file', currentFile);
    form.append('mode', current.mode);
    form.append('duplicate_policy', current.policy);
    if (current.confirmReplace) form.append('confirm_replace', 'true');
    if (current.examName.trim()) form.append('exam_name', current.examName.trim());
    if (current.year.trim()) form.append('year', current.year.trim());
    if (current.shift.trim()) form.append('shift', current.shift.trim());

    const url = kind === 'import' ? '/admin/question-imports' : '/admin/question-imports/validate';
    try {
      const res = await api.post(url, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: UPLOAD_TIMEOUT,
        onUploadProgress: (e) => e.total && setProgress(Math.round((e.loaded / e.total) * 100)),
      });
      if (seq !== requestSeq.current) return;
      setReport(res.data.data);
      setPhase(kind === 'import' ? 'imported' : 'checked');
      if (kind === 'import') toast.success(`${res.data.data.summary.imported} questions imported`);
    } catch (err) {
      if (seq !== requestSeq.current) return;
      const data = err.response?.data;
      if (data?.errors?.rows) {
        // Backend explains row by row why nothing was imported
        setReport(data.errors);
        setPhase('rejected');
        toast.error('Nothing was imported');
      } else {
        let message = data?.message;
        if (!message) {
          message = err.code === 'ECONNABORTED'
            ? 'The server took too long to answer. Check Import History before trying again.'
            : 'Could not reach the server. Check that the backend is running.';
        }
        setReport(null);
        setPhase(null);
        setFileError({ message, info: data?.errors?.type === 'missing_columns' ? data.errors : null });
      }
    } finally {
      if (seq === requestSeq.current) setBusy(null);
    }
  };

  const selectFile = useCallback((selected) => {
    requestSeq.current++;
    setReport(null);
    setPhase(null);
    setBusy(null);
    if (!selected.name.toLowerCase().endsWith('.xlsx')) {
      setFile(null);
      setFileError({ message: `"${selected.name}" is not an .xlsx file. Open it in Excel and use "Save As → Excel Workbook (.xlsx)".` });
      return;
    }
    setFileError(null);
    setFile(selected);
  }, []);

  // Changing a setting re-checks the file, so the shown result always matches the settings
  const update = (patch, recheck = true) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    if (recheck && file && phase && phase !== 'imported') send('validate', file, next);
  };
  const recheckOnBlur = () => {
    if (file && phase && phase !== 'imported' && !busy) send('validate', file, settings);
  };

  const clearFile = () => {
    setFile(null);
    setSettings((s) => ({ ...s, confirmReplace: false }));
    resetResults();
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleImport = async () => {
    const ready = report?.summary.willImport;
    const replaced = report?.summary.replacedQuestions || 0;
    const left = report ? report.summary.totalRows - ready : 0;
    const ok = await confirm({
      title: report ? `Import ${ready} questions?` : 'Import this file?',
      message: [
        left > 0 ? `${left} row(s) will not be imported.` : '',
        replaced > 0 ? `${replaced} existing question(s) will be permanently replaced.` : '',
        !report ? 'The file will be checked first; problems will be listed if it cannot be imported.' : '',
      ].filter(Boolean).join(' ') || 'All rows in the file will be added to the question bank.',
      confirmLabel: 'Import',
      danger: replaced > 0,
    });
    if (ok) send('import', file, settings);
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await api.get('/admin/question-imports/template', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Question_Upload_Template.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not download the template');
    }
  };

  const needsReplaceTick = settings.policy === 'replace_exam' && !settings.confirmReplace;
  const imported = phase === 'imported';
  const blocked = phase === 'checked' && report && !report.canImport;
  const importDisabled = !file || Boolean(busy) || needsReplaceTick || blocked || imported || Boolean(fileError);
  const importLabel = report && phase === 'checked' && report.canImport
    ? `Import ${report.summary.willImport} questions`
    : 'Import questions';

  return (
    <div className="excel-import-wrap fade-up">
      <PageHeader
        title="Import Questions"
        subtitle="Upload an Excel (.xlsx) sheet of bilingual MCQs. Check it first, then import."
        actions={
          <button type="button" onClick={handleDownloadTemplate} className="btn btn-secondary">
            <Download size={15} /> Download template
          </button>
        }
      />

      <div className="card imp-section">
        <div className="import-steps">
          <span className={`import-step-pill ${file ? 'done' : 'active'}`}>1. Choose file</span>
          <span className={`import-step-pill ${phase ? 'done' : file ? 'active' : ''}`}>2. Check file</span>
          <span className={`import-step-pill ${imported ? 'done' : phase ? 'active' : ''}`}>3. Import</span>
        </div>

        <div
          className={`demo-dropzone ${dragging ? 'dragover' : ''}`}
          role="button"
          tabIndex={0}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!busy && e.dataTransfer.files?.[0]) selectFile(e.dataTransfer.files[0]);
          }}
          onClick={() => !busy && inputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !busy) { e.preventDefault(); inputRef.current?.click(); }
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx"
            style={{ display: 'none' }}
            onClick={(e) => { e.stopPropagation(); e.target.value = ''; }}
            onChange={(e) => e.target.files?.[0] && selectFile(e.target.files[0])}
          />
          <div className="dropzone-icon-wrap"><UploadCloud size={24} /></div>
          <div className="dropzone-text">
            <h3>Drag and drop your Excel file here, or click to browse</h3>
            <p>.xlsx only · up to 10 MB · column names in row 1</p>
          </div>
          {file && (
            <div className="file-info-badge">
              <FileSpreadsheet size={16} />
              <span>{file.name}</span>
              <span style={{ opacity: 0.7 }}>({(file.size / 1024).toFixed(1)} KB)</span>
              {!busy && (
                <button
                  type="button"
                  className="btn-clear-file"
                  onClick={(e) => { e.stopPropagation(); clearFile(); }}
                  aria-label="Remove selected file"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          )}
        </div>

        <p className="imp-hint">
          <strong>Required columns:</strong> Question No., Subject, Question (English/Hindi), Option A–D (English/Hindi), Correct Answer (A/B/C/D).{' '}
          <strong>Also used:</strong> Exam, Year, Shift / Session, Remarks. Other columns are ignored.
        </p>

        <div className="demo-form-grid">
          <div className="demo-form-group">
            <label htmlFor="imp-mode">If some rows have errors</label>
            <select id="imp-mode" className="demo-form-control input-field" value={settings.mode} disabled={Boolean(busy)} onChange={(e) => update({ mode: e.target.value })}>
              <option value="strict">Strict – import nothing</option>
              <option value="partial">Partial – import the correct rows</option>
            </select>
          </div>
          <div className="demo-form-group">
            <label htmlFor="imp-policy">If questions are already in bank</label>
            <select id="imp-policy" className="demo-form-control input-field" value={settings.policy} disabled={Boolean(busy)} onChange={(e) => update({ policy: e.target.value, confirmReplace: false })}>
              <option value="reject_duplicates">Stop and show them</option>
              <option value="skip_existing">Skip existing questions</option>
              <option value="replace_exam">Replace paper's questions</option>
            </select>
          </div>
          <div className="demo-form-group">
            <label htmlFor="imp-exam" title="Used only for rows where the Exam cell is blank">Default Exam (blank cells)</label>
            <input id="imp-exam" type="text" className="input-field" placeholder="Optional" value={settings.examName} disabled={busy === 'import'} onChange={(e) => update({ examName: e.target.value }, false)} onBlur={recheckOnBlur} />
          </div>
          <div className="demo-form-group">
            <label htmlFor="imp-year" title="Used only for rows where the Year cell is blank">Default Year</label>
            <input id="imp-year" type="number" className="input-field" placeholder="Optional" min={1900} max={2100} value={settings.year} disabled={busy === 'import'} onChange={(e) => update({ year: e.target.value }, false)} onBlur={recheckOnBlur} />
          </div>
          <div className="demo-form-group">
            <label htmlFor="imp-shift" title="Used only for rows where the Shift / Session cell is blank">Default Shift / Session</label>
            <input id="imp-shift" type="text" className="input-field" placeholder="Optional" value={settings.shift} disabled={busy === 'import'} onChange={(e) => update({ shift: e.target.value }, false)} onBlur={recheckOnBlur} />
          </div>
        </div>

        {settings.policy === 'replace_exam' && (
          <div className="replace-confirm-box">
            <label className="checkbox-label">
              <input type="checkbox" checked={settings.confirmReplace} onChange={(e) => update({ confirmReplace: e.target.checked }, false)} />
              <span>
                <strong>Confirm replacement:</strong> delete all existing questions of every paper in this file and add the rows from this file instead.
                {settings.mode === 'partial' && ' Rows with errors will not come back, because their old versions are deleted too.'}
              </span>
            </label>
          </div>
        )}

        <div className="actions-bar">
          <button type="button" className="btn btn-secondary" disabled={!file || Boolean(busy) || imported} onClick={() => send('validate', file, settings)}>
            <SearchCheck size={16} /> Check file
          </button>
          <button type="button" className="btn btn-primary" disabled={importDisabled} onClick={handleImport}>
            <Rocket size={16} /> {importLabel}
          </button>
          {busy && (
            <span className="imp-busy" role="status">
              <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
              {progress < 100
                ? `Uploading… ${progress}%`
                : busy === 'validate' ? 'Checking every row…' : 'Importing questions. Please keep this page open…'}
            </span>
          )}
          {!busy && blocked && <span className="imp-why-disabled">Import is disabled. See the reasons below.</span>}
          {!busy && needsReplaceTick && file && <span className="imp-why-disabled">Tick the confirmation box to import.</span>}
        </div>
      </div>

      {fileError && <MissingColumns info={fileError.info} message={fileError.message} />}

      {report && <Results report={report} phase={phase} onAnother={clearFile} onBank={() => navigate('/admin/questions')} />}
    </div>
  );
}

function Verdict({ report, phase }) {
  const s = report.summary;
  const notImported = s.errorRows + s.skippedRows + s.unreadRows;
  let tone;
  let title;
  let text;

  if (phase === 'imported') {
    tone = notImported ? 'is-warn' : 'is-good';
    title = `${s.imported} questions imported`;
    text = notImported
      ? `${[s.errorRows && `${s.errorRows} rejected due to errors`, s.skippedRows && `${s.skippedRows} skipped (already in bank)`, s.unreadRows && `${s.unreadRows} not read (file too big)`].filter(Boolean).join(', ')}. The list below shows each one.`
      : 'Every row in the file is now in the question bank.';
  } else if (!report.canImport) {
    tone = 'is-bad';
    title = phase === 'rejected' ? 'Nothing was imported' : 'This file cannot be imported yet';
    text = 'Fix the reasons below. Nothing has been changed in the question bank.';
  } else {
    tone = notImported ? 'is-warn' : 'is-good';
    title = `Ready to import ${s.willImport} of ${s.totalRows} rows`;
    text = notImported
      ? `${notImported} row(s) will be left out. The list below shows which ones and why.`
      : s.warningRows ? `No errors. ${s.warningRows} row(s) have warnings but will still be imported.` : 'No problems found.';
  }

  const Icon = tone === 'is-good' ? CheckCircle2 : tone === 'is-warn' ? AlertTriangle : XCircle;
  return (
    <div className={`imp-verdict ${tone}`} role="status">
      <Icon size={20} />
      <div>
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
    </div>
  );
}

function Results({ report, phase, onAnother, onBank }) {
  const s = report.summary;
  const done = phase === 'imported';

  return (
    <>
      <div className="card imp-section">
        <Verdict report={report} phase={phase} />
        {!done && <BlockerList blockers={report.blockers} />}
        {s.unreadRows > 0 && (
          <p className="imp-hint">Excel rows from {s.firstUnreadRow} onwards ({s.unreadRows} rows) were not read because the file is too big. Put them in a second file.</p>
        )}
        {done && (
          <div className="flex gap-2 flex-wrap" style={{ marginTop: 14 }}>
            <button type="button" className="btn btn-primary" onClick={onBank}><Database size={15} /> Open Question Bank</button>
            <button type="button" className="btn btn-secondary" onClick={onAnother}><UploadCloud size={15} /> Import another file</button>
          </div>
        )}
        <ColumnInfo columns={report.columns} ignored={report.ignoredColumns} />
      </div>

      <div className="stats-grid stats-grid-4">
        <KpiCard icon={Rows3} label="Rows in file" value={s.totalRows} sub={`Sheet: ${report.sheetName}`} accent="#5F63EA" index={0} />
        <KpiCard icon={CheckCircle2} label={done ? 'Imported' : 'Ready to import'} value={done ? s.imported : s.willImport} sub={s.warningRows ? `${s.warningRows} with warnings` : 'Rows'} accent="#059669" index={1} />
        <KpiCard icon={XCircle} label="Errors" value={s.errorRows} sub="Rows to fix in Excel" accent="#DC2626" index={2} />
        <KpiCard
          icon={SkipForward}
          label="Already in bank"
          value={s.duplicateRows + s.skippedRows}
          sub={s.skippedRows ? 'Skipped' : s.duplicateRows ? 'Blocking import' : 'None'}
          accent="#D97706"
          index={3}
        />
      </div>

      <Panel title="Exam papers in this file" subtitle="What happens to each paper" flush>
        <PaperBreakdown papers={report.papers} done={done} />
      </Panel>

      <Panel title="Rows that need attention" subtitle="Excel row, column, reason and how to fix it">
        <ProblemRows key={`${phase}-${report.mode}-${report.duplicatePolicy}`} rows={report.rows} fileName={report.fileName} />
      </Panel>

      {report.preview?.length > 0 && !done && <Preview questions={report.preview} />}
    </>
  );
}

function Preview({ questions }) {
  return (
    <Panel title="Question preview" subtitle={`First ${questions.length} correct rows, exactly as they will be saved`}>
      <div className="questions-preview-list">
        {questions.map((q) => (
          <article key={q.excelRow} className="q-preview-card">
            <div className="q-header-row">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="q-badge">Question #{q.question_no}</span>
                <span className="q-subject-pill">{q.subject}</span>
                <span className="q-subject-pill">{q.exam_label}</span>
              </div>
              <span className="key-badge">Key: Option {q.correct_answer}</span>
            </div>
            {q.question_en && <div className="q-text-en">{q.question_en}</div>}
            {q.question_hi && <div className="q-text-hi">{q.question_hi}</div>}
            {q.remarks && <div className="text-xs text-dim" style={{ marginBottom: 8 }}>Remarks: {q.remarks}</div>}
            <div className="options-preview-grid">
              {q.options.map((opt) => (
                <div key={opt.key} className={`opt-pill ${opt.is_correct ? 'is-correct' : ''}`}>
                  <div className="opt-key-circle">{opt.key}</div>
                  <div style={{ minWidth: 0 }}>
                    {opt.text_en && <div style={{ fontWeight: 500 }}>{opt.text_en}</div>}
                    {opt.text_hi && <div className="hindi text-muted" style={{ fontSize: '0.82rem' }}>{opt.text_hi}</div>}
                  </div>
                </div>
              ))}
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}
