import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext.jsx'

import Landing from './pages/Landing.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Dashboard from './pages/Dashboard.jsx'
import TrackSelection from './pages/TrackSelection.jsx'
import TrackDetail from './pages/TrackDetail.jsx'
import PhaseDetail from './pages/PhaseDetail.jsx'
import QuizPage from './pages/QuizPage.jsx'
import QuizResult from './pages/QuizResult.jsx'
import NotificationsPage from './pages/NotificationsPage.jsx'

import LearnerLayout from './components/LearnerLayout.jsx'
import AdminLayout from './components/AdminLayout.jsx'
import { RequireAuth, RequireAdmin } from './components/guards.jsx'

import AdminDashboard from './pages/admin/AdminDashboard.jsx'
import AdminContent from './pages/admin/AdminContent.jsx'
import AdminQuestions from './pages/admin/AdminQuestions.jsx'
import AdminUsers from './pages/admin/AdminUsers.jsx'

export default function App() {
  const { user, loading } = useAuth()
  if (loading) return <div className="fullpage-center"><div className="spinner" /></div>

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Learner area */}
      <Route
        path="/app"
        element={
          <RequireAuth>
            <LearnerLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="tracks" element={<TrackSelection />} />
        <Route path="track/:trackId" element={<TrackDetail />} />
        <Route path="track/:trackId/phase/:phaseId" element={<PhaseDetail />} />
        <Route path="track/:trackId/phase/:phaseId/quiz" element={<QuizPage />} />
        <Route path="track/:trackId/phase/:phaseId/result/:attemptId" element={<QuizResult />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      {/* Admin area */}
      <Route
        path="/admin"
        element={
          <RequireAuth>
            <RequireAdmin>
              <AdminLayout />
            </RequireAdmin>
          </RequireAuth>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="content" element={<AdminContent />} />
        <Route path="questions" element={<AdminQuestions />} />
        <Route path="users" element={<AdminUsers />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
