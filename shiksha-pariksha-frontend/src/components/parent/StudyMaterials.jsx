import React, { useEffect, useState } from 'react';
import { BookOpen, FileText, Download } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, EmptyState, SkeletonList, SearchInput } from '../ui/Layout';
import { fileUrl } from '../../utils/format';

export default function StudyMaterials() {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/parent/materials')
      .then((res) => setMaterials(res.data.data?.materials || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const q = search.toLowerCase();
  const filtered = materials.filter(
    (m) => m.title?.toLowerCase().includes(q) || m.subject_name?.toLowerCase().includes(q)
  );

  return (
    <div className="fade-up">
      <PageHeader
        title="Study Materials"
        subtitle="Revision notes, formula sheets and reference papers shared by the school."
        actions={<SearchInput value={search} onChange={setSearch} placeholder="Search materials…" />}
      />

      {loading ? (
        <div className="card-grid">
          {[0, 1, 2].map((i) => <div key={i} className="item-card"><SkeletonList rows={3} height={20} /></div>)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title={materials.length === 0 ? 'No materials yet' : 'No matching materials'}
            message={materials.length === 0 ? 'Files shared by the school will appear here.' : 'Try a different search.'}
          />
        </div>
      ) : (
        <div className="card-grid">
          {filtered.map((m) => (
            <article key={m.id} className="item-card">
              <div className="flex items-center justify-between gap-2">
                <span className="badge badge-muted truncate">{m.subject_name || 'General'}</span>
                <span className="badge badge-muted">{m.class_level ? `Class ${m.class_level}` : 'All classes'}</span>
              </div>
              <div>
                <h3 className="item-card-title">{m.title}</h3>
                {m.description && <p className="item-card-desc" style={{ marginTop: 4 }}>{m.description}</p>}
              </div>
              <div className="item-card-foot">
                <span className="item-meta"><span><FileText size={13} /> {(m.file_type || 'file').toUpperCase()}</span></span>
                <a href={fileUrl(m.file_url)} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                  <Download size={13} /> Download
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
