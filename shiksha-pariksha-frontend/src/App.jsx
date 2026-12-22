import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute, PublicRoute } from './components/common/ProtectedRoute';
import { FeedbackProvider } from './components/ui/Feedback';
import ErrorBoundary from './components/ui/ErrorBoundary';
import './index.css';
import './components/ui/ui.css';

// Lazy-loaded portals
const LoginPage       = lazy(() => import('./components/auth/LoginPage'));
const AdminPortal     = lazy(() => import('./components/admin/AdminPortal'));
const DistrictPortal  = lazy(() => import('./components/district/DistrictPortal'));
const TeacherPortal   = lazy(() => import('./components/teacher/TeacherPortal'));
const StudentPortal   = lazy(() => import('./components/student/StudentPortal'));
const ParentPortal    = lazy(() => import('./components/parent/ParentPortal'));

function PageLoader() {
  return (
    <div className="loader-block" style={{ minHeight: '100vh' }}>
      <div className="spinner" />
      <span>Loading…</span>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter basename={import.meta.env.BASE_URL || '/abhyas/'}>
        <AuthProvider>
          <FeedbackProvider>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Public */}
                <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />

                <Route path="/admin/*" element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminPortal />
                  </ProtectedRoute>
                } />

                <Route path="/district/*" element={
                  <ProtectedRoute allowedRoles={['district']}>
                    <DistrictPortal />
                  </ProtectedRoute>
                } />

                <Route path="/teacher/*" element={
                  <ProtectedRoute allowedRoles={['teacher']}>
                    <TeacherPortal />
                  </ProtectedRoute>
                } />

                <Route path="/student/*" element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentPortal />
                  </ProtectedRoute>
                } />

                <Route path="/parent/*" element={
                  <ProtectedRoute allowedRoles={['parent']}>
                    <ParentPortal />
                  </ProtectedRoute>
                } />

                <Route path="*" element={<Navigate to="/login" replace />} />
              </Routes>
            </Suspense>
          </FeedbackProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
