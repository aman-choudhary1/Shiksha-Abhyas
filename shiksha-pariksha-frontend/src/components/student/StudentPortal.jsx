import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { LayoutDashboard, Target, Trophy } from 'lucide-react';
import PortalShell from '../common/PortalShell';
import LearnerDashboard from '../common/LearnerDashboard';
import TestList from '../common/TestList';
import TakeTest from '../common/TakeTest';
import MyResults from '../common/MyResults';

const NAV = [
  { to: '/student', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/student/tests', icon: Target, label: 'Practice Tests' },
  { to: '/student/results', icon: Trophy, label: 'My Results' },
];

export default function StudentPortal() {
  return (
    <PortalShell
      role="student"
      portalTitle="Student"
      portalSubtitle="Learning Hub"
      badgeLabel="Student"
      navItems={NAV}
    >
      <Routes>
        <Route
          index
          element={
            <LearnerDashboard
              role="student"
              accent="#4F46E5"
              subtitle="Take timed mock tests, track your accuracy and get exam-ready."
            />
          }
        />
        <Route path="tests" element={<TestList role="student" />} />
        <Route path="tests/:testId/take" element={<TakeTest role="student" />} />
        <Route path="results" element={<MyResults role="student" />} />
      </Routes>
    </PortalShell>
  );
}
