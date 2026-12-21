import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { LayoutDashboard, Target, Trophy, BookOpenCheck, PenLine, RotateCcw } from 'lucide-react';
import PortalShell from '../common/PortalShell';
import LearnerDashboard from '../common/LearnerDashboard';
import TestList from '../common/TestList';
import TakeTest from '../common/TakeTest';
import MyResults from '../common/MyResults';
import Practice from '../common/Practice';
import AttemptReview from '../common/AttemptReview';
import WrittenHome from './written/WrittenHome';
import Mistakes from './Mistakes';

const NAV = [
  { to: '/student', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/student/tests', icon: Target, label: 'Practice Tests' },
  { to: '/student/practice', icon: BookOpenCheck, label: 'Practice' },
  { to: '/student/written', icon: PenLine, label: 'Written Practice' },
  { to: '/student/mistakes', icon: RotateCcw, label: 'My Mistakes' },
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
              accent="#5F63EA"
              subtitle="Take timed mock tests, track your accuracy and get exam-ready."
            />
          }
        />
        <Route path="tests" element={<TestList role="student" />} />
        <Route path="tests/:testId/take" element={<TakeTest role="student" />} />
        <Route path="practice" element={<Practice role="student" />} />
        <Route path="written" element={<WrittenHome />} />
        <Route path="mistakes" element={<Mistakes />} />
        <Route path="results" element={<MyResults role="student" />} />
        <Route path="results/:attemptId" element={<AttemptReview role="student" />} />
      </Routes>
    </PortalShell>
  );
}
