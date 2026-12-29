import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { FileBarChart, LayoutDashboard } from 'lucide-react';
import PortalShell from '../common/PortalShell';
import TestReports from '../common/TestReports';
import AdminDashboard from '../admin/AdminDashboard';

// A district officer sees the dashboard and test reports of their own district; nothing else.
const NAV = [
  { to: '/district', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/district/reports', icon: FileBarChart, label: 'Test Reports' },
];

export default function DistrictPortal() {
  return (
    <PortalShell
      role="district"
      portalTitle="District"
      portalSubtitle="Dashboard and reports"
      badgeLabel="District Officer"
      navItems={NAV}
    >
      <Routes>
        <Route index element={<AdminDashboard scope="district" />} />
        <Route path="reports" element={<TestReports />} />
        <Route path="*" element={<Navigate to="/district" replace />} />
      </Routes>
    </PortalShell>
  );
}
