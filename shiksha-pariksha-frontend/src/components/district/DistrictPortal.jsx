import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { FileBarChart } from 'lucide-react';
import PortalShell from '../common/PortalShell';
import TestReports from '../common/TestReports';

// A district officer reads test reports for their own district; nothing else.
const NAV = [{ to: '/district', icon: FileBarChart, label: 'Test Reports' }];

export default function DistrictPortal() {
  return (
    <PortalShell
      role="district"
      portalTitle="District"
      portalSubtitle="Test Reports"
      badgeLabel="District Officer"
      navItems={NAV}
    >
      <Routes>
        <Route index element={<TestReports />} />
        <Route path="*" element={<Navigate to="/district" replace />} />
      </Routes>
    </PortalShell>
  );
}
