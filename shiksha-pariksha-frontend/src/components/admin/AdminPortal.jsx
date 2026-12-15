import React, { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  FileSpreadsheet,
  History,
  BookOpen,
  Bell,
  Settings,
  Database,
  MessageSquareWarning,
  FileBarChart,
} from 'lucide-react';
import api from '../../services/api';
import PortalShell from '../common/PortalShell';
import TestReports from '../common/TestReports';

// Admin Sub-pages
import AdminDashboard from './AdminDashboard';
import ExcelImport from './ExcelImport';
import ManageTests from './ManageTests';
import CreateTest from './CreateTest';
import UploadMaterial from './UploadMaterial';
import NotificationsManager from './NotificationsManager';
import ImportHistory from './ImportHistory';
import QuestionBank from './QuestionBank';
import QuestionReports from './QuestionReports';
import './QuestionReports.css';

const NAV = [
  { to: '/admin', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/admin/import', icon: FileSpreadsheet, label: 'Import Questions' },
  { to: '/admin/questions', icon: Database, label: 'Question Bank' },
  { to: '/admin/reports', icon: MessageSquareWarning, label: 'Reported Questions' },
  { to: '/admin/tests', icon: ClipboardList, label: 'Practice Tests' },
  { to: '/admin/results', icon: FileBarChart, label: 'Test Reports' },
  { to: '/admin/history', icon: History, label: 'Import History' },
  { to: '/admin/materials', icon: BookOpen, label: 'Study Materials' },
  { to: '/admin/notifications', icon: Bell, label: 'Notices' },
];

/* Open question reports, shown as a badge in the menu */
function useOpenReports() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const load = () => api.get('/admin/question-reports/summary')
      .then((r) => setCount(r.data.data?.open_questions || 0))
      .catch(() => {});
    load();
    const timer = setInterval(load, 120000);
    window.addEventListener('sp:reports-changed', load);
    return () => { clearInterval(timer); window.removeEventListener('sp:reports-changed', load); };
  }, []);
  return count;
}

export default function AdminPortal() {
  const openReports = useOpenReports();
  const navItems = NAV.map((n) => (n.to === '/admin/reports' ? { ...n, badge: openReports } : n));
  return (
    <PortalShell
      role="admin"
      portalTitle="Admin"
      portalSubtitle="Control Panel"
      badgeLabel="Administrator"
      brandIcon={Settings}
      avatarGradient="linear-gradient(135deg, #F43F5E, #FB7185)"
      navItems={navItems}
      notificationsTo="/admin/notifications"
    >
      <Routes>
        <Route index element={<AdminDashboard />} />
        <Route path="tests" element={<ManageTests />} />
        <Route path="results" element={<TestReports />} />
        <Route path="tests/create" element={<CreateTest />} />
        <Route path="import" element={<ExcelImport />} />
        <Route path="questions" element={<QuestionBank />} />
        <Route path="reports" element={<QuestionReports />} />
        <Route path="history" element={<ImportHistory />} />
        <Route path="materials" element={<UploadMaterial />} />
        <Route path="notifications" element={<NotificationsManager />} />
      </Routes>
    </PortalShell>
  );
}
