import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Search,
  X,
  CheckSquare,
  Square,
  Rocket,
  HelpCircle,
  Sparkles,
  Zap,
  Trash2,
  BookOpen,
  GraduationCap,
  Users,
} from 'lucide-react';
import api from '../../services/api';
import { PageHeader } from '../ui/Layout';

const PAGE_SIZE = 100;

const AUDIENCES = [
  { id: 'teacher', label: 'Teachers', Icon: BookOpen },
  { id: 'student', label: 'Students', Icon: GraduationCap },
  { id: 'both', label: 'Both', Icon: Users },
];

export default function CreateTest() {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classLevel, setClassLevel] = useState('');
  const [durationMins, setDurationMins] = useState(30);
  const [targetRole, setTargetRole] = useState('teacher');

  // Question bank browsing
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [examFilter, setExamFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [search, setSearch] = useState('');
  const [availableQuestions, setAvailableQuestions] = useState([]);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingQ, setLoadingQ] = useState(false);

  // Selection (Set keeps insertion order = order of questions in the test)
  const [selectedQIds, setSelectedQIds] = useState(new Set());

  // Quick Build
  const [qbCount, setQbCount] = useState('');
  const [qbOrder, setQbOrder] = useState('number');
  const [qbBusy, setQbBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Exam papers (once)
  useEffect(() => {
    api.get('/admin/exams')
      .then((res) => setExams(res.data.data || []))
      .catch(() => {});
  }, []);

  // Subjects available in the selected paper
  useEffect(() => {
    const url = examFilter ? `/admin/subjects?exam_id=${examFilter}` : '/admin/subjects';
    api.get(url)
      .then((res) => setSubjects((res.data.data || []).filter((s) => s.question_count > 0)))
      .catch(() => setSubjects([]));
  }, [examFilter]);

  const fetchQuestions = useCallback(async (pageNo) => {
    const params = new URLSearchParams({ page: String(pageNo), limit: String(PAGE_SIZE) });
    if (examFilter) params.set('exam_id', examFilter);
    if (subjectFilter) params.set('subject_id', subjectFilter);
    if (search.trim()) params.set('search', search.trim());
    const res = await api.get(`/admin/questions?${params.toString()}`);
    return res.data.data || { questions: [], pagination: { total: 0 } };
  }, [examFilter, subjectFilter, search]);

  // Reload the first page whenever filters change
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoadingQ(true);
      fetchQuestions(1)
        .then((data) => {
          if (!active) return;
          setAvailableQuestions(data.questions || []);
          setTotalQuestions(data.pagination?.total || 0);
          setPage(1);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingQ(false);
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [fetchQuestions]);

  const handleLoadMore = async () => {
    setLoadingQ(true);
    try {
      const data = await fetchQuestions(page + 1);
      setAvailableQuestions((prev) => [...prev, ...(data.questions || [])]);
      setPage(page + 1);
    } catch {
      /* keep current list */
    } finally {
      setLoadingQ(false);
    }
  };

  const handleExamChange = (value) => {
    setExamFilter(value);
    setSubjectFilter('');
  };

  const selectedExam = useMemo(
    () => exams.find((e) => String(e.id) === String(examFilter)),
    [exams, examFilter]
  );
  const selectedSubject = useMemo(
    () => subjects.find((s) => String(s.id) === String(subjectFilter)),
    [subjects, subjectFilter]
  );

  // Quick Build: add many questions in one click from the current Paper / Subject filters
  const handleQuickAdd = async () => {
    if (!examFilter && !subjectFilter) {
      setError('Quick Build: select an Exam Paper or a Subject first');
      return;
    }
    setQbBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await api.post('/admin/questions/pick', {
        exam_id: examFilter || undefined,
        subject_id: subjectFilter || undefined,
        count: qbCount === '' ? undefined : parseInt(qbCount, 10),
        order: qbOrder,
        exclude_ids: Array.from(selectedQIds),
      });
      const { ids = [], requested, available } = res.data.data || {};
      if (ids.length === 0) {
        setNotice('No new questions to add — all matching questions are already selected.');
        return;
      }
      const newTotal = selectedQIds.size + ids.length;
      setSelectedQIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.add(id));
        return next;
      });
      // Suggest 1 minute per question (CTET/TET pattern) while the duration is still below that
      if ((parseInt(durationMins, 10) || 0) < newTotal) {
        setDurationMins(Math.min(300, newTotal));
      }

      const source = [selectedExam?.label, selectedSubject?.name].filter(Boolean).join(' / ');
      if (!title.trim()) {
        setTitle(`${source} – ${qbCount ? `${ids.length} Questions` : 'Full'} Mock Test`);
      }
      setNotice(
        `Added ${ids.length} question(s) from ${source}` +
          (requested && requested > ids.length ? ` (only ${available} available)` : '') +
          '.'
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Quick Build failed');
    } finally {
      setQbBusy(false);
    }
  };

  const handleClearSelection = () => {
    setSelectedQIds(new Set());
    setNotice('');
  };

  const displayedQuestions = availableQuestions;

  const toggleQuestion = (id) => {
    setSelectedQIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allDisplayedSelected =
    displayedQuestions.length > 0 && displayedQuestions.every((q) => selectedQIds.has(q.id));

  const handleSelectAll = () => {
    setSelectedQIds((prev) => {
      const next = new Set(prev);
      if (allDisplayedSelected) {
        displayedQuestions.forEach((q) => next.delete(q.id));
      } else {
        displayedQuestions.forEach((q) => next.add(q.id));
      }
      return next;
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim()) return setError('Please enter a test title');
    if (selectedQIds.size === 0) return setError('Please select at least 1 question for this test');

    setSaving(true);
    setError('');

    try {
      await api.post('/admin/tests', {
        title: title.trim(),
        description: description.trim(),
        subject_id: subjectFilter ? parseInt(subjectFilter, 10) : null,
        class_level: targetRole !== 'teacher' && classLevel ? parseInt(classLevel, 10) : null,
        duration_mins: parseInt(durationMins, 10) || 30,
        target_role: targetRole,
        question_ids: Array.from(selectedQIds),
      });

      navigate('/admin/tests');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create test');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fade-up">
      <PageHeader
        title="Create Practice Test"
        subtitle="Pick an exam paper and add questions in one click with Quick Build, or pick them one by one."
        actions={
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/admin/tests')}>
            <ArrowLeft size={15} /> Back to tests
          </button>
        }
      />

      {error && <div className="form-error mb-4">⚠️ {error}</div>}

      <form onSubmit={handleSave} className="builder-grid">
        {/* Left Column: Test settings */}
        <div className="card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={16} color="var(--clr-primary)" />
            <h3 className="card-title">Test settings</h3>
          </div>

          <div>
            <label className="form-label">Test Title *</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. CTET 2023 Paper 2 – Full Mock Test"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="form-label">Description</label>
            <textarea
              className="input-field"
              rows={3}
              placeholder="Brief instructions or summary for test takers..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <span className="form-label" id="audience-label">Who is this test for?</span>
            <div className="audience-switch" role="radiogroup" aria-labelledby="audience-label">
              {AUDIENCES.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={targetRole === id}
                  className={targetRole === id ? 'active' : ''}
                  onClick={() => setTargetRole(id)}
                >
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
          </div>

          <div className={`settings-row ${targetRole === 'teacher' ? 'is-single' : ''}`}>
            {targetRole !== 'teacher' && (
              <div>
                <label className="form-label" htmlFor="class-level">Class Level</label>
                <select id="class-level" className="input-field" value={classLevel} onChange={(e) => setClassLevel(e.target.value)}>
                  <option value="">Any class</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((c) => (
                    <option key={c} value={c}>Class {c}</option>
                  ))}
                </select>
                <small className="field-hint">Shown to students on the test card.</small>
              </div>
            )}
            <div>
              <label className="form-label" htmlFor="duration">Duration (minutes)</label>
              <input
                id="duration"
                type="number"
                min={5}
                max={300}
                className="input-field"
                value={durationMins}
                onChange={(e) => setDurationMins(e.target.value)}
              />
            </div>
          </div>

          <div className="soft-item-card" style={{ marginTop: '4px', padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span className="text-muted" style={{ fontSize: '0.86rem' }}>Questions Selected</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <strong style={{ color: 'var(--clr-primary)', fontFamily: 'var(--font-heading)' }}>{selectedQIds.size}</strong>
                {selectedQIds.size > 0 && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleClearSelection}
                    title="Remove all selected questions"
                  >
                    <Trash2 size={13} /> <span>Clear</span>
                  </button>
                )}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="text-muted" style={{ fontSize: '0.86rem' }}>Estimated Total Marks</span>
              <strong style={{ color: 'var(--clr-success)', fontFamily: 'var(--font-heading)' }}>{selectedQIds.size}</strong>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary w-full"
            style={{ marginTop: '4px', padding: '12px' }}
            disabled={saving}
          >
            <Rocket size={16} />
            <span>{saving ? 'Creating Test...' : 'Create & Save Test'}</span>
          </button>
        </div>

        {/* Right Column: Question picker */}
        <div className="card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Filters: Exam Paper + Subject + Search */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr', gap: '10px' }}>
            <div>
              <label className="form-label">Exam Paper</label>
              <select className="input-field" value={examFilter} onChange={(e) => handleExamChange(e.target.value)}>
                <option value="">All Papers</option>
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.label} ({ex.question_count})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">Subject</label>
              <select className="input-field" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
                <option value="">All Subjects</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name} ({sub.question_count})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">Search</label>
              <div className="search-box">
                <Search size={15} className="search-box-icon" />
                <input
                  type="text"
                  className="input-field"
                  placeholder="English / Hindi text..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Quick Build */}
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--clr-primary-soft)',
              border: '1px solid #C7D2FE',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'flex-end',
              gap: '12px',
            }}
          >
            <div style={{ flex: '1 1 200px', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--clr-text)' }}>
                <Zap size={15} color="var(--clr-primary)" /> Quick Build
              </div>
              <p className="text-muted" style={{ fontSize: '0.8rem', marginTop: 2 }}>
                Adds questions from the selected Paper / Subject in one click. Repeat per subject to mix sections.
              </p>
            </div>
            <div style={{ width: 110 }}>
              <label className="form-label">How many?</label>
              <input
                type="number"
                min={1}
                max={1000}
                className="input-field"
                placeholder="All"
                value={qbCount}
                onChange={(e) => setQbCount(e.target.value)}
              />
            </div>
            <div style={{ width: 160 }}>
              <label className="form-label">Order</label>
              <select className="input-field" value={qbOrder} onChange={(e) => setQbOrder(e.target.value)}>
                <option value="number">By Question No.</option>
                <option value="random">Random</option>
              </select>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleQuickAdd}
              disabled={qbBusy || (!examFilter && !subjectFilter)}
              title={!examFilter && !subjectFilter ? 'Select an Exam Paper or Subject first' : ''}
            >
              <Zap size={15} />
              <span>{qbBusy ? 'Adding...' : qbCount ? `Add ${qbCount}` : 'Add All'}</span>
            </button>
          </div>

          {notice && (
            <div style={{ fontSize: '0.85rem', color: 'var(--clr-success)', fontWeight: 600 }}>✓ {notice}</div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 className="card-title">
                Or pick manually ({displayedQuestions.length} of {totalQuestions} shown)
              </h3>
              <p className="text-muted" style={{ fontSize: '0.85rem' }}>Click a question card to add / remove it</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleSelectAll}>
              {allDisplayedSelected ? <CheckSquare size={15} /> : <Square size={15} />}
              <span>{allDisplayedSelected ? 'Deselect Shown' : 'Select Shown'}</span>
            </button>
          </div>

          {loadingQ && displayedQuestions.length === 0 && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}><div className="spinner" /></div>
          )}

          {!loadingQ && displayedQuestions.length === 0 && (
            <div className="coming-soon" style={{ minHeight: '24vh' }}>
              <div className="cs-icon-wrap"><HelpCircle size={26} /></div>
              <h3>No questions found</h3>
              <p>Try clearing your filters or import questions from an Excel sheet first.</p>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '580px', overflowY: 'auto', paddingRight: '4px' }}>
            {displayedQuestions.map((q) => {
              const isChecked = selectedQIds.has(q.id);
              return (
                <div
                  key={q.id}
                  onClick={() => toggleQuestion(q.id)}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    background: isChecked ? 'var(--clr-primary-soft)' : '#FFFFFF',
                    border: `1px solid ${isChecked ? '#A5B4FC' : 'var(--clr-border)'}`,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '13px',
                    transition: 'all 0.18s ease',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    style={{ marginTop: '3px' }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                      {q.question_number && <span className="badge badge-muted">Q{q.question_number}</span>}
                      <span className="badge badge-primary">{q.subject_name || 'Subject'}</span>
                      {q.exam_name && (
                        <span className="badge badge-muted">
                          {q.exam_name} {q.year}{q.shift ? ` · ${q.shift}` : ''}
                        </span>
                      )}
                    </div>
                    {q.question_text_en && (
                      <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--clr-text)', marginBottom: '2px' }}>
                        {q.question_text_en}
                      </p>
                    )}
                    {q.question_text_hi && (
                      <p className="hindi" style={{ fontSize: '0.84rem', color: 'var(--clr-text-muted)' }}>
                        {q.question_text_hi}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
            {displayedQuestions.length > 0 && displayedQuestions.length < totalQuestions && (
              <button type="button" className="btn btn-secondary" onClick={handleLoadMore} disabled={loadingQ}>
                {loadingQ ? 'Loading...' : `Load more (${totalQuestions - displayedQuestions.length} remaining)`}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
