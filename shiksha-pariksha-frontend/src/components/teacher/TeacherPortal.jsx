import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { LayoutDashboard, ClipboardList, Trophy, BookOpenCheck, ShieldCheck } from 'lucide-react';
import PortalShell from '../common/PortalShell';
import LearnerDashboard from '../common/LearnerDashboard';
import TestList from '../common/TestList';
import TakeTest from '../common/TakeTest';
import MyResults from '../common/MyResults';
import Practice from '../common/Practice';
import AttemptReview from '../common/AttemptReview';
import ExamCentre from './ExamCentre';

const NAV = [
  { to: '/teacher', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/teacher/tests', icon: ClipboardList, label: 'Practice Tests' },
  { to: '/teacher/practice', icon: BookOpenCheck, label: 'Practice' },
  { to: '/teacher/exam-centre', icon: ShieldCheck, label: 'Exam Centre' },
  { to: '/teacher/results', icon: Trophy, label: 'My Results' },
];

export default function TeacherPortal() {
  return (
    <PortalShell
      role="teacher"
      portalTitle="Teacher"
      portalSubtitle="Skill Portal"
      badgeLabel="Teacher"
      navItems={NAV}
    >
      <Routes>
        <Route
          index
          element={
            <LearnerDashboard
              role="teacher"
              accent="#059669"
              subtitle="Practise CTET / TET papers, track your accuracy and sharpen your preparation."
            />
          }
        />
        <Route path="tests" element={<TestList role="teacher" />} />
        <Route path="tests/:testId/take" element={<TakeTest role="teacher" />} />
        <Route path="practice" element={<Practice role="teacher" />} />
        <Route path="exam-centre" element={<ExamCentre />} />
        <Route path="exam-centre/:testId" element={<TakeTest role="teacher" exam />} />
        <Route path="results" element={<MyResults role="teacher" />} />
        <Route path="results/:attemptId" element={<AttemptReview role="teacher" />} />
      </Routes>
    </PortalShell>
  );
}
