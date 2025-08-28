import { useForm } from 'react-hook-form'
import { createUserWithEmailAndPassword, updateProfile, onAuthStateChanged } from 'firebase/auth'
import { auth, db } from '../firebase'
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'
import { useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'

const ADMIN_SECRET = 'admin123' // In a real app, this would be handled securely

export default function RegisterAdmin() {
  const { register, handleSubmit } = useForm()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    // Check if user is already logged in
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // If already logged in, redirect to home
        navigate('/')
      }
    })
    return () => unsubscribe
  }, [navigate])

  async function onSubmit(data) {
    setLoading(true)
    setError(null)

    // Verify admin secret key
    if (data.adminSecret !== ADMIN_SECRET) {
      setError('Invalid admin secret key')
      setLoading(false)
      return
    }

    try {
      // Create user in Firebase Auth
      const userCred = await createUserWithEmailAndPassword(auth, data.email, data.password)

      // Add display name to Auth profile
      await updateProfile(userCred.user, { displayName: data.name })

      // Save admin user in Firestore
      await setDoc(doc(db, 'users', userCred.user.uid), {
        uid: userCred.user.uid,
        name: data.name,
        email: data.email,
        role: 'admin',
        createdAt: serverTimestamp()
      })

      // Redirect to admin dashboard
      navigate('/admin-dashboard')

    } catch (err) {
      console.error('Registration Error:', err)
      if (err.code === 'auth/email-already-in-use') {
        setError('This email is already registered. Please log in.')
      } else if (err.code === 'auth/weak-password') {
        setError('Password should be at least 6 characters.')
      } else if (err.code === 'auth/invalid-email') {
        setError('Please enter a valid email address.')
      } else {
        setError(err.message)
      }
    }

    setLoading(false)
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="card-p w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">Create Admin Account</h1>
          <p className="text-gray-600 text-sm">Register as an administrator</p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-100 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="label">Name</label>
            <input
              className="input"
              {...register('name', { required: true })}
              placeholder="Admin Name"
            />
          </div>

          <div>
            <label className="label">Email</label>
            <input
              className="input"
              type="email"
              {...register('email', { required: true })}
              placeholder="admin@example.com"
            />
          </div>

          <div>
            <label className="label">Password</label>
            <input
              className="input"
              type="password"
              {...register('password', { required: true, minLength: 6 })}
              placeholder="••••••••"
            />
          </div>

          <div>
            <label className="label">Admin Secret Key</label>
            <input
              className="input"
              type="password"
              {...register('adminSecret', { required: true })}
              placeholder="Enter admin secret key"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full"
          >
            {loading ? 'Creating account…' : 'Register as Admin'}
          </button>
        </form>
      </div>
    </div>
  )
}
