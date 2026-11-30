import React, { useEffect, useState } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { LayoutDashboard, TrendingUp, BookOpen, Bell, Users, ArrowRight, BarChart3, AlertCircle } from 'lucide-react';
import PortalShell from '../common/PortalShell';
import KpiCard from '../common/KpiCard';
import ChildReport from './ChildReport';
import Hero from '../ui/Hero';
import StudyMaterials from './StudyMaterials';
import Notifications from './Notifications';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Panel, EmptyState, SkeletonList } from '../ui/Layout';
import { timeAgo } from '../../utils/format';

const NAV = [
  { to: '/parent', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/parent/report', icon: TrendingUp, label: "Child's Report" },
  { to: '/parent/materials', icon: BookOpen, label: 'Study Materials' },
  { to: '/parent/notifications', icon: Bell, label: 'Notices' },
];

export default function ParentPortal() {
  return (
    <PortalShell
      role="parent"
      portalTitle="Parent"
      portalSubtitle="Family Portal"
      badgeLabel="Parent"
      navItems={NAV}
      notificationsTo="/parent/notifications"
    >
      <Routes>
        <Route index element={<ParentDashboard />} />
        <Route path="report" element={<ChildReport />} />
        <Route path="materials" element={<StudyMaterials />} />
        <Route path="notifications" element={<Notifications />} />
      </Routes>
    </PortalShell>
  );
}

function ParentDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [children, setChildren] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/parent/children').then((r) => setChildren(r.data.data || [])).catch(() => {}),
      api.get('/parent/materials').then((r) => setMaterials(r.data.data?.materials || [])).catch(() => {}),
      api.get('/parent/notifications').then((r) => setNotices(r.data.data || [])).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  const unread = notices.filter((n) => !n.read_at).length;

  return (
    <div className="fade-up">
      <Hero
        name={user?.name}
        subtitle="Follow your child's practice test performance, study materials and school notices."
        actions={
          <button type="button" className="btn btn-hero" onClick={() => navigate('/parent/report')}>
            <BarChart3 size={15} /> View report
          </button>
        }
      />

      <div className="stats-grid stats-grid-3 mb-6">
        <KpiCard
          icon={Users}
          label="Linked children"
          value={children.length}
          sub={children.map((c) => c.full_name?.split(' ')[0]).join(', ') || 'No child linked'}
          accent="#D97706"
          index={0}
          loading={loading}
          onClick={() => navigate('/parent/report')}
        />
        <KpiCard
          icon={BookOpen}
          label="Study materials"
          value={materials.length}
          sub="Files available"
          accent="#4F46E5"
          index={1}
          loading={loading}
          onClick={() => navigate('/parent/materials')}
        />
        <KpiCard
          icon={Bell}
          label="Notices"
          value={notices.length}
          sub={unread ? `${unread} unread` : 'All caught up'}
          accent="#E11D48"
          index={2}
          loading={loading}
          onClick={() => navigate('/parent/notifications')}
        />
      </div>

      <div className="split-2col">
        <Panel
          title="Your children"
          icon={Users}
          actions={
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/parent/report')}>
              Full report <ArrowRight size={13} />
            </button>
          }
          flush
        >
          {loading ? (
            <div className="card-body"><SkeletonList rows={2} height={48} /></div>
          ) : children.length === 0 ? (
            <EmptyState compact icon={Users} title="No child linked" message="Ask the school administrator to link your child's account." />
          ) : (
            <div className="list">
              {children.map((c) => (
                <div key={c.id} className="list-row is-clickable" onClick={() => navigate('/parent/report')}>
                  <div className="avatar" style={{ background: '#4F46E5' }}>{c.full_name?.charAt(0) || 'S'}</div>
                  <div className="list-main">
                    <div className="list-title">{c.full_name}</div>
                    <div className="list-sub truncate">
                      {[c.class_level && `Class ${c.class_level}${c.section ? `-${c.section}` : ''}`, c.school_name].filter(Boolean).join(' · ') || 'Student'}
                    </div>
                  </div>
                  <ArrowRight size={14} color="var(--clr-text-faint)" />
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Latest notices"
          icon={Bell}
          actions={
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/parent/notifications')}>
              All notices <ArrowRight size={13} />
            </button>
          }
          flush
        >
          {loading ? (
            <div className="card-body"><SkeletonList rows={3} height={44} /></div>
          ) : notices.length === 0 ? (
            <EmptyState compact icon={Bell} title="No notices" message="School announcements will appear here." />
          ) : (
            <div className="list">
              {notices.slice(0, 4).map((n) => (
                <div key={n.id} className="list-row is-clickable" onClick={() => navigate('/parent/notifications')}>
                  <div
                    className="list-icon"
                    style={n.is_important ? { background: 'var(--clr-danger-soft)', color: 'var(--clr-danger)' } : undefined}
                  >
                    {n.is_important ? <AlertCircle size={15} /> : <Bell size={15} />}
                  </div>
                  <div className="list-main">
                    <div className="list-title truncate">{n.title}</div>
                    <div className="list-sub truncate">{n.body}</div>
                  </div>
                  <span className="text-xs text-dim">{timeAgo(n.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
