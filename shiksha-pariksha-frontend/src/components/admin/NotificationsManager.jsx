import React, { useEffect, useState, useCallback } from 'react';
import { Bell, Send, AlertCircle, Megaphone } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, Panel, EmptyState, SkeletonList } from '../ui/Layout';
import { timeAgo } from '../../utils/format';
import { useToast } from '../ui/Feedback';

const AUDIENCE = {
  all: 'Everyone',
  student: 'Students',
  teacher: 'Teachers',
  parent: 'Parents',
};

export default function NotificationsManager() {
  const toast = useToast();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetRole, setTargetRole] = useState('all');
  const [isImportant, setIsImportant] = useState(false);

  const loadNotices = useCallback(() => {
    return api.get('/admin/notifications')
      .then((r) => setNotifications(r.data.data || []))
      .catch((err) => toast.error(err.response?.data?.message || 'Failed to load notices'))
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  const handlePost = async (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return toast.warning('Add a title and a message');

    setPosting(true);
    try {
      await api.post('/admin/notifications', {
        title: title.trim(),
        body: body.trim(),
        target_role: targetRole,
        is_important: isImportant,
      });
      toast.success(`Notice sent to ${AUDIENCE[targetRole].toLowerCase()}`);
      setTitle('');
      setBody('');
      setIsImportant(false);
      loadNotices();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to post notice');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="fade-up">
      <PageHeader
        title="Notices"
        subtitle="Send announcements, exam dates and alerts to students, teachers and parents."
      />

      <div className="builder-grid">
        <Panel title="New notice" icon={Megaphone}>
          <form onSubmit={handlePost} className="form-row">
            <div>
              <label className="form-label" htmlFor="n-title">Title</label>
              <input
                id="n-title"
                type="text"
                className="input-field"
                placeholder="e.g. CTET mock test on Sunday"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
              />
            </div>

            <div>
              <label className="form-label" htmlFor="n-body">Message</label>
              <textarea
                id="n-body"
                className="input-field"
                rows={4}
                placeholder="Write the full announcement…"
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>

            <div>
              <span className="form-label">Send to</span>
              <div className="filter-chips" style={{ marginBottom: 0, display: 'flex' }}>
                {Object.entries(AUDIENCE).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`filter-chip ${targetRole === id ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => setTargetRole(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={isImportant} onChange={(e) => setIsImportant(e.target.checked)} />
              Mark as urgent
            </label>

            <button type="submit" className="btn btn-primary w-full" disabled={posting}>
              <Send size={14} /> {posting ? 'Sending…' : 'Send notice'}
            </button>
          </form>
        </Panel>

        <Panel title={`Sent notices (${notifications.length})`} icon={Bell} flush>
          {loading ? (
            <div className="card-body"><SkeletonList rows={4} height={56} /></div>
          ) : notifications.length === 0 ? (
            <EmptyState icon={Bell} title="No notices yet" message="Notices you send will appear here." />
          ) : (
            <div className="list">
              {notifications.map((n) => (
                <div key={n.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <div
                    className="list-icon"
                    style={n.is_important ? { background: 'var(--clr-danger-soft)', color: 'var(--clr-danger)' } : undefined}
                  >
                    {n.is_important ? <AlertCircle size={15} /> : <Bell size={15} />}
                  </div>
                  <div className="list-main">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="list-title">{n.title}</span>
                      {n.is_important && <span className="badge badge-danger">Urgent</span>}
                    </div>
                    <p className="text-sm text-muted" style={{ marginTop: 2, whiteSpace: 'pre-line' }}>{n.body}</p>
                    <div className="list-sub" style={{ marginTop: 4 }}>
                      To {AUDIENCE[n.target_role] || 'Everyone'} · {timeAgo(n.created_at)}
                    </div>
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
