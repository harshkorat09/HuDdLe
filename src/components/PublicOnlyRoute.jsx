import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function PublicOnlyRoute({ children }) {
  const { user } = useAuth()

  // If user is logged in, redirect to home
  if (user) {
    return <Navigate to="/" replace />
  }

  return children
}
