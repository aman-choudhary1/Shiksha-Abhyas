import React, { useEffect, useState, useCallback, useRef } from 'react';
import { UploadCloud, FileText, Download, Trash2, X } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, Panel, EmptyState, SkeletonList, SearchInput } from '../ui/Layout';
import { fileUrl, formatDate } from '../../utils/format';
import { useToast, useConfirm } from '../ui/Feedback';

const ACCEPT = '.pdf,.docx,.doc,.pptx,.txt';

function formatSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function UploadMaterial() {
  const toast = useToast();
  const confirm = useConfirm();
  const fileInputRef = useRef(null);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [search, setSearch] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classLevel, setClassLevel] = useState('');
  const [file, setFile] = useState(null);

  const loadMaterials = useCallback(() => {
    return api.get('/admin/materials')
      .then((r) => setMaterials((r.data.data || []).filter((m) => m.is_active !== false)))
      .catch((err) => toast.error(err.response?.data?.message || 'Failed to load materials'))
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  const pickFile = (f) => {
    if (!f) return;
    setFile(f);
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return toast.warning('Choose a file to upload');
    if (!title.trim()) return toast.warning('Enter a title');

    setUploading(true);
    const form = new FormData();
    form.append('title', title.trim());
    form.append('description', description.trim());
    if (classLevel) form.append('class_level', classLevel);
    form.append('file', file);

    try {
      await api.post('/admin/materials', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      });
      toast.success(`"${title.trim()}" uploaded`);
      setTitle('');
      setDescription('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      loadMaterials();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (m) => {
    const ok = await confirm({
      title: 'Remove this material?',
      message: `"${m.title}" will no longer be visible to students and parents.`,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/admin/materials/${m.id}`);
      toast.success('Material removed');
      loadMaterials();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  const q = search.toLowerCase();
  const filtered = materials.filter((m) => m.title?.toLowerCase().includes(q) || m.file_name?.toLowerCase().includes(q));

  return (
    <div className="fade-up">
      <PageHeader
        title="Study Materials"
        subtitle="Share revision notes, formula sheets and previous papers with students and parents."
      />

      <div className="builder-grid">
        <Panel title="Upload a file" icon={UploadCloud}>
          <form onSubmit={handleUpload} className="form-row">
            <div
              className={`drop-zone ${dragging ? 'dragging' : ''} ${file ? 'has-file' : ''}`}
              style={{ padding: '22px 16px' }}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); pickFile(e.dataTransfer.files?.[0]); }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT}
                style={{ display: 'none' }}
                onChange={(e) => pickFile(e.target.files?.[0])}
              />
              {file ? (
                <div className="flex items-center gap-2" style={{ justifyContent: 'center' }}>
                  <FileText size={18} color="var(--clr-success)" />
                  <span className="fw-600 truncate" style={{ maxWidth: 200 }}>{file.name}</span>
                  <span className="text-xs text-dim">{formatSize(file.size)}</span>
                  <button
                    type="button"
                    className="sb-icon-btn"
                    style={{ width: 24, height: 24 }}
                    onClick={(e) => { e.stopPropagation(); setFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                    aria-label="Remove file"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <>
                  <UploadCloud size={22} color="var(--clr-primary)" style={{ margin: '0 auto 6px' }} />
                  <div className="fw-600 text-sm">Drop a file or click to browse</div>
                  <div className="text-xs text-dim">PDF, DOC/DOCX, PPTX, TXT · up to 50 MB</div>
                </>
              )}
            </div>

            <div>
              <label className="form-label" htmlFor="mat-title">Title</label>
              <input
                id="mat-title"
                type="text"
                className="input-field"
                placeholder="e.g. CDP formula sheet"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div>
              <label className="form-label" htmlFor="mat-desc">Description <span className="text-dim">(optional)</span></label>
              <textarea
                id="mat-desc"
                className="input-field"
                rows={2}
                placeholder="What is this file about?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div>
              <label className="form-label" htmlFor="mat-class">Class <span className="text-dim">(optional)</span></label>
              <select id="mat-class" className="input-field" value={classLevel} onChange={(e) => setClassLevel(e.target.value)}>
                <option value="">All classes</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((c) => (
                  <option key={c} value={c}>Class {c}</option>
                ))}
              </select>
            </div>

            <button type="submit" className="btn btn-primary w-full" disabled={uploading}>
              {uploading ? <span className="spinner spinner-sm" style={{ borderTopColor: '#fff' }} /> : <UploadCloud size={15} />}
              {uploading ? 'Uploading…' : 'Upload material'}
            </button>
          </form>
        </Panel>

        <Panel
          title={`Shared materials (${materials.length})`}
          icon={FileText}
          actions={<SearchInput value={search} onChange={setSearch} placeholder="Search files…" width={220} />}
          flush
        >
          {loading ? (
            <div className="card-body"><SkeletonList rows={4} height={48} /></div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={FileText}
              title={materials.length === 0 ? 'No materials yet' : 'No matching files'}
              message={materials.length === 0 ? 'Upload a PDF or notes using the form.' : 'Try a different search.'}
            />
          ) : (
            <div className="list">
              {filtered.map((m) => (
                <div key={m.id} className="list-row">
                  <div className="list-icon"><FileText size={15} /></div>
                  <div className="list-main">
                    <div className="list-title truncate" title={m.title}>{m.title}</div>
                    <div className="list-sub truncate">
                      {(m.file_type || '').toUpperCase()} · {formatSize(m.file_size_bytes)} · {m.class_level ? `Class ${m.class_level}` : 'All classes'} · {formatDate(m.created_at)}
                    </div>
                  </div>
                  <div className="list-end">
                    <a href={fileUrl(m.file_url)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm" title="Download">
                      <Download size={13} /> <span className="desktop-only">Download</span>
                    </a>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm btn-icon"
                      onClick={() => handleDelete(m)}
                      aria-label={`Remove ${m.title}`}
                      title="Remove"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
