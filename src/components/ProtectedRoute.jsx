import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function ProtectedRoute({ children, allowedRoles = ['user', 'organizer', 'admin'] }) {
  const { user, userRole, loading } = useAuth()
  const location = useLocation()
  
  // Debug logging
  console.log('ProtectedRoute State:', {
    pathname: location.pathname,
    user: user?.email,
    userRole,
    allowedRoles,
    loading
  })

  console.log('ProtectedRoute:', { user, userRole, loading, allowedRoles })

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh] text-gray-500">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4">Loading...</p>
        </div>
      </div>
    )
  }

  // If not logged in, redirect to login with return path
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Check if user has required role
  if (!allowedRoles.includes(userRole)) {
    console.warn('Access denied. User role:', userRole, 'Required roles:', allowedRoles)
    return <Navigate to="/" replace />
  }

  // User is logged in and has the required role
  return children
}
