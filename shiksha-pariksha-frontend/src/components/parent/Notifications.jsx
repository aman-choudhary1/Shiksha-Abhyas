import React, { useEffect, useState } from 'react';
import { Bell, AlertCircle, Check, CheckCheck } from 'lucide-react';
import api from '../../services/api';
import { PageHeader, EmptyState, SkeletonList } from '../ui/Layout';
import { formatDate } from '../../utils/format';
import { useToast } from '../ui/Feedback';

export default function Notifications() {
  const toast = useToast();
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/parent/notifications')
      .then((res) => setNotices(res.data.data || []))
      .catch(() => toast.error('Failed to load notices'))
      .finally(() => setLoading(false));
  }, [toast]);

  const markRead = async (id) => {
    setNotices((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)));
    try {
      await api.post(`/parent/notifications/${id}/read`);
    } catch {
      /* optimistic — will re-sync on next load */
    }
  };

  const unread = notices.filter((n) => !n.read_at);

  const markAllRead = async () => {
    await Promise.all(unread.map((n) => markRead(n.id)));
    toast.success('All notices marked as read');
  };

  return (
    <div className="fade-up">
      <PageHeader
        title="Notices"
        subtitle="Announcements, exam schedules and updates from the school."
        actions={
          unread.length > 0 && (
            <button type="button" className="btn btn-secondary" onClick={markAllRead}>
              <CheckCheck size={15} /> Mark all read ({unread.length})
            </button>
          )
        }
      />

      <div className="card">
        {loading ? (
          <div className="card-body"><SkeletonList rows={4} height={60} /></div>
        ) : notices.length === 0 ? (
          <EmptyState icon={Bell} title="You're all caught up" message="New notices from the school will appear here." />
        ) : (
          <div className="list">
            {notices.map((n) => {
              const isUnread = !n.read_at;
              return (
                <div
                  key={n.id}
                  className="list-row"
                  style={{ alignItems: 'flex-start', padding: '14px 18px', background: isUnread ? '#FBFBFF' : undefined }}
                >
                  <div
                    className="list-icon"
                    style={n.is_important ? { background: 'var(--clr-danger-soft)', color: 'var(--clr-danger)' } : undefined}
                  >
                    {n.is_important ? <AlertCircle size={15} /> : <Bell size={15} />}
                  </div>
                  <div className="list-main">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="list-title" style={{ fontWeight: isUnread ? 700 : 600 }}>{n.title}</span>
                      {n.is_important && <span className="badge badge-danger">Urgent</span>}
                      {isUnread && <span className="badge badge-primary badge-dot">New</span>}
                    </div>
                    <p className="text-sm text-muted" style={{ marginTop: 4, whiteSpace: 'pre-line', lineHeight: 1.6 }}>{n.body}</p>
                    <div className="list-sub" style={{ marginTop: 6 }}>{formatDate(n.created_at, true)}</div>
                  </div>
                  {isUnread && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => markRead(n.id)}>
                      <Check size={13} /> Mark read
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
