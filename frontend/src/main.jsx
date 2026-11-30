import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles.css';
import { AuthProvider } from './context/AuthContext.jsx';
import AppShell from './components/AppShell.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LoginPage from './pages/LoginPage.jsx';
import JobSearchPage from './pages/JobSearchPage.jsx';
import EmployerPostingsPage from './pages/EmployerPostingsPage.jsx';
import JobPostingEditorPage from './pages/JobPostingEditorPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route path="/jobs" element={<JobSearchPage />} />
          <Route
            path="/employer/postings"
            element={
              <ProtectedRoute allowedRoles={['employer']}>
                <EmployerPostingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employer/postings/new"
            element={
              <ProtectedRoute allowedRoles={['employer']}>
                <JobPostingEditorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employer/postings/:id/edit"
            element={
              <ProtectedRoute allowedRoles={['employer']}>
                <JobPostingEditorPage />
              </ProtectedRoute>
            }
          />
          <Route path="/analytics" element={<AnalyticsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/jobs" replace />} />
      </Routes>
    </AuthProvider>
  </BrowserRouter>
);
