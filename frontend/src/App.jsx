import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// Layouts
import TeacherLayout from './layouts/TeacherLayout';
import StudentLayout from './layouts/StudentLayout';

// Common Components
import ProtectedRoute from './components/common/ProtectedRoute';

// Pages
import LandingPage from './pages/LandingPage';
import TeacherLoginPage from './pages/teacher/TeacherLoginPage';
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import ExamsPage from './pages/teacher/ExamsPage';
import StudentsPage from './pages/teacher/StudentsPage';
import LiveMonitoringPage from './pages/teacher/LiveMonitoringPage';
import AlertsPage from './pages/teacher/AlertsPage';
import ReportsPage from './pages/teacher/ReportsPage';
import StudentJoinPage from './pages/student/StudentJoinPage';
import StudentExamDashboard from './pages/student/StudentExamDashboard';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Landing Page */}
        <Route path="/" element={<LandingPage />} />

        {/* Teacher Authentication */}
        <Route path="/teacher/login" element={<TeacherLoginPage />} />

        {/* Teacher Console (Protected) */}
        <Route
          path="/teacher"
          element={
            <ProtectedRoute>
              <TeacherLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/teacher/dashboard" replace />} />
          <Route path="dashboard" element={<TeacherDashboard />} />
          <Route path="exams" element={<ExamsPage />} />
          <Route path="students" element={<StudentsPage />} />
          <Route path="monitoring" element={<LiveMonitoringPage />} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="reports" element={<ReportsPage />} />
        </Route>

        {/* Student Examinee Portal */}
        <Route path="/student" element={<StudentLayout />}>
          <Route index element={<Navigate to="/student/join" replace />} />
          <Route path="join" element={<StudentJoinPage />} />
          <Route path="dashboard" element={<StudentExamDashboard />} />
        </Route>

        {/* Fallback route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
