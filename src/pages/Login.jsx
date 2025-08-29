import { useForm } from 'react-hook-form'
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth"
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore"
import { auth, db } from "../firebase"
import { useNavigate } from "react-router-dom"
import { useState } from "react"
import ForgotPassword from "./ForgotPassword"
import { useAuth } from '../contexts/AuthContext'

export default function Login() {
  const { register, handleSubmit, formState: { errors } } = useForm()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const navigate = useNavigate()
  const { login } = useAuth()
  const [showForgot, setShowForgot] = useState(false)

  async function onSubmit(data) {
    setLoading(true)
    setError(null)
    console.log('Attempting login with:', { email: data.email })

    try {
      if (!data.email || !data.password) {
        throw new Error('Please enter both email and password')
      }

      console.log('Firebase auth state before login:', auth.currentUser)
      
      // Sign in with email and password using AuthContext
      console.log('Attempting Firebase signIn...')
      const userCred = await login(data.email, data.password)
      
      if (!userCred.user) {
        throw new Error('No user data received')
      }

      // Get user role from Firestore
      const userRef = doc(db, 'users', userCred.user.uid)
      const userDoc = await getDoc(userRef)
      
      if (userDoc.exists()) {
        const userData = userDoc.data()
        const role = userData.role
        const currentDate = new Date().toISOString()

        // Update user document with latest login
        await setDoc(userRef, {
          lastLogin: serverTimestamp(),
          lastLoginISO: currentDate,
          email: data.email,
          // Preserve existing data
          ...userData,
        }, { merge: true })
        
        // Check if user is an organizer with pending status
        if (role === 'organizer') {
          const requestDoc = await getDoc(doc(db, 'organizerRequests', userCred.user.uid))
          if (requestDoc.exists() && requestDoc.data().status === 'pending') {
            navigate('/request-pending')
            return
          }
        }
        
        // Redirect based on role
        switch (role) {
          case 'admin':
            navigate('/admin-dashboard')
            break
          case 'organizer':
            if (userData.approved) {
              navigate('/organizer-dashboard')
            } else {
              navigate('/request-pending')
            }
            break
          case 'user':
            navigate('/user-dashboard')
            break
          default:
            navigate('/user-dashboard')
        }
      } else {
        // Should not happen as users are created during registration
        setError('Account not found. Please register first.')
        return
      }
    } catch (err) {
      console.error('Login error:', err)
      if (err.message === 'Please enter both email and password') {
        setError(err.message)
      } else if (err.code === 'auth/invalid-email') {
        setError('Please enter a valid email address')
      } else if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError('Invalid email or password')
      } else {
        setError('Login failed. Please try again.')
      }
    }

    setLoading(false)
  }

  async function handleGoogle() {
    setLoading(true)
    setError(null)
    try {
      const provider = new GoogleAuthProvider()
      const result = await signInWithPopup(auth, provider)
      const user = result.user

      const userRef = doc(db, "users", user.uid)
      const userDoc = await getDoc(userRef)
      const currentDate = new Date().toISOString()

      if (!userDoc.exists()) {
        // First time Google sign in - Create new user
        const newUserData = {
          uid: user.uid,
          name: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
          createdAt: serverTimestamp(),
          createdAtISO: currentDate,
          lastLogin: serverTimestamp(),
          lastLoginISO: currentDate,
          role: "user", // Default role for Google sign-in
          profileType: "user"
        }
        await setDoc(userRef, newUserData)
        navigate('/user-dashboard')
        return
      }

      // Existing user - Update and redirect
      const userData = userDoc.data()
      const role = userData.role

      // Update last login
      await setDoc(userRef, {
        lastLogin: serverTimestamp(),
        lastLoginISO: currentDate,
        photoURL: user.photoURL // Update photo URL in case it changed
      }, { merge: true })

      // Check if user is an organizer with pending status
      if (role === 'organizer') {
        const requestDoc = await getDoc(doc(db, 'organizerRequests', user.uid))
        if (requestDoc.exists() && requestDoc.data().status === 'pending') {
          navigate('/request-pending')
          return
        }
      }

      // Redirect based on role
      switch (role) {
        case 'admin':
          navigate('/admin-dashboard')
          break
        case 'organizer':
          if (userData.approved) {
            navigate('/organizer-dashboard')
          } else {
            navigate('/request-pending')
          }
          break
        default:
          navigate('/user-dashboard')
      }
    } catch (err) {
      console.error("Login error:", err.message)
      setError("Google login failed. Please try again.")
    }
    
    setLoading(false)
  }

  if (showForgot) {
    return <ForgotPassword onBack={() => setShowForgot(false)} />;
  }
  return (
    <div className="flex items-start justify-center px-4 pt-8">
      <div className="card-p w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">Welcome Back</h1>
          <p className="text-gray-600 text-sm">Sign in to continue to your account</p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-100 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="text-center mb-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>You will be redirected to your appropriate dashboard after login</span>
            </div>
          </div>
          <div>
            <label className="label">Email</label>
            <input
              className={`input ${errors.email ? 'border-red-500' : ''}`}
              type="email"
              {...register('email', { 
                required: 'Email is required',
                pattern: {
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: "Please enter a valid email address"
                }
              })}
              placeholder="you@example.com"
            />
            {errors.email && (
              <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="label">Password</label>
            <input
              className={`input ${errors.password ? 'border-red-500' : ''}`}
              type="password"
              {...register('password', { 
                required: 'Password is required',
                minLength: {
                  value: 6,
                  message: 'Password must be at least 6 characters'
                }
              })}
              placeholder="••••••••"
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
            )}
          </div>

          <div className="flex justify-end">
            <button type="button" className="text-blue-500 hover:underline text-sm" onClick={() => setShowForgot(true)}>
              Forgot Password?
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white text-gray-500">Or continue with</span>
          </div>
        </div>

        <button
          onClick={handleGoogle}
          disabled={loading}
          className="btn-outline w-full flex items-center justify-center gap-2"
        >
          <img
            src="https://www.svgrepo.com/show/355037/google.svg"
            alt="Google"
            className="w-5 h-5"
          />
          <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
        </button>

        <div className="text-center text-sm text-gray-600">
          Don't have an account?{' '}
          <button
            onClick={() => navigate('/register')}
            className="text-blue-500 hover:text-blue-600"
          >
            Sign up
          </button>
        </div>
      </div>
    </div>
  )
}
