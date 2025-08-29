import { ToastContainer } from 'react-toastify'
import Welcome from './pages/Welcome'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import Navbar from './components/Navbar'
import MapPage from './pages/MapPage'
import PublicOnlyRoute from './components/PublicOnlyRoute'
import Feed from './pages/Feed'
import EventDetail from './pages/EventDetail'
import CreateEvent from './pages/CreateEvent'
import TeamBoard from './pages/TeamBoard'
import EventFeedbackPage from './pages/EventFeedbackPage'
import OrganizerDashboard from './pages/OrganizerDashboard'
import AdminDashboard from './pages/AdminDashboard'
import Profile from './pages/Profile'
import College from './pages/College'
import Login from './pages/Login'
import Register from './pages/Register'
import RegisterAdmin from './pages/RegisterAdmin'
import RequestOrganizerRole from './pages/RequestOrganizerRole'
import DashboardTest from './pages/DashboardTest'
import UserDashboard from './pages/UserDashboard'
import EditEvent from './pages/EditEvent'
import EventAttendance from './pages/EventAttendance'
import ProtectedRoute from './components/ProtectedRoute'
import 'react-toastify/dist/ReactToastify.css'

export default function App() {
  function HomeRedirect() {
    const { currentUser } = useAuth();
    if (currentUser) return <Navigate to="/feed" replace />;
    return <Welcome />;
  }
  return (
    <AuthProvider>
      <div className="min-h-screen">
        <Navbar />
        <div className="px-0 py-0">
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/feed" element={<Feed />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/event/:id" element={<EventDetail />} />
            <Route
              path="/event/:id/feedback"
              element={<EventFeedbackPage />} />
            <Route path="/team" element={<TeamBoard />} />
            <Route path="/college/:id" element={<College />} />
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <Login />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <Register />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register-admin"
              element={
                <PublicOnlyRoute>
                  <RegisterAdmin />
                </PublicOnlyRoute>
              }
            />
            
            {/* Protected Admin Routes */}
            <Route 
              path="/admin-dashboard" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              } 
            />
            
            {/* Protected Admin & Organizer Routes */}
            <Route
              path="/event/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['admin', 'organizer']}>
                  <EditEvent />
                </ProtectedRoute>
              }
            />
            <Route
              path="/event/:id/attendance"
              element={
                <ProtectedRoute allowedRoles={['admin', 'organizer']}>
                  <EventAttendance />
                </ProtectedRoute>
              }
            />
            <Route
              path="/create-event"
              element={
                <ProtectedRoute allowedRoles={['admin', 'organizer']}>
                  <CreateEvent />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer-dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin', 'organizer']}>
                  <OrganizerDashboard />
                </ProtectedRoute>
              }
            />
            
            {/* Protected User Routes */}
            <Route
              path="/user-dashboard"
              element={
                <ProtectedRoute allowedRoles={['user']}>
                  <UserDashboard />
                </ProtectedRoute>
              }
            />
            
            {/* Protected Routes (any authenticated user) */}
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/request-organizer"
              element={
                <ProtectedRoute>
                  <RequestOrganizerRole />
                </ProtectedRoute>
              }
            />
            <Route
              path="/test-dashboard"
              element={
                <ProtectedRoute>
                  <DashboardTest />
                </ProtectedRoute>
              }
            />

            {/* Catch all */}
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </div>
        <ToastContainer
          position="top-right"
          autoClose={3000}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          rtl={false}
          pauseOnFocusLoss
          draggable
          pauseOnHover
          theme="light"
        />
      </div>
    </AuthProvider>
  )
}
