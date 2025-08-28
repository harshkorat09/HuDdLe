import { createContext, useContext, useState, useEffect } from 'react'
import { auth, db } from '../firebase'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendEmailVerification
} from 'firebase/auth'
import { doc, getDoc, setDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore'

const AuthContext = createContext()

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [userRole, setUserRole] = useState(null)
  const [loading, setLoading] = useState(true)

  // Handle authentication state changes
  useEffect(() => {
    console.log('Setting up auth listener')
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          console.log('User authenticated:', firebaseUser.email)
          
          // Get or create user document
          const userRef = doc(db, 'users', firebaseUser.uid)
          const userDoc = await getDoc(userRef)
          
          if (userDoc.exists()) {
            const userData = userDoc.data()
            console.log('User data found:', userData)
            
            // Update user state with Firestore data
            setUser({
              ...firebaseUser,
              ...userData,
              role: userData.role || 'user'
            })
            setUserRole(userData.role || 'user')
            
            // Update last login with both server timestamp and local date
            const currentDate = new Date().toISOString()
            await setDoc(userRef, {
              lastLogin: serverTimestamp(),
              lastLoginISO: currentDate
            }, { merge: true })
            
            // Update local state with the ISO date
            setUser(prev => ({
              ...prev,
              lastLogin: currentDate
            }))
          } else {
            console.log('Creating new user document')
            // Create new user document with properly handled timestamps
            const newUserData = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName || '',
              role: 'user',
              createdAt: new Date().toISOString(), // Use ISO string for initial creation
              lastLogin: new Date().toISOString()
            }
            
            // Create the document with server timestamp
            await setDoc(userRef, {
              ...newUserData,
              createdAt: serverTimestamp(),
              lastLogin: serverTimestamp()
            })

            // Update local state with the ISO string dates
            setUser({ ...firebaseUser, ...newUserData })
            setUserRole('user')
          }
        } else {
          console.log('No user authenticated')
          setUser(null)
          setUserRole(null)
        }
      } catch (error) {
        console.error('Error in auth state change:', error)
        // Don't clear user state on error to prevent flashing
      } finally {
        setLoading(false)
      }
    })

    return () => unsubscribe()
  }, [])

  // Request organizer role
  async function requestOrganizerRole() {
    if (!user) throw new Error('Must be logged in to request organizer role')
    
    await addDoc(collection(db, 'organizerRequests'), {
      userId: user.uid,
      email: user.email,
      status: 'pending',
      createdAt: new Date().toISOString()
    })
  }

  // Admin function to approve organizer request
  async function approveOrganizerRequest(requestId, userId) {
    if (!userRole === 'admin') throw new Error('Must be admin to approve requests')
    
    // Update user role
    await setDoc(doc(db, 'users', userId), {
      role: 'organizer'
    }, { merge: true })
    
    // Update request status
    await setDoc(doc(db, 'organizerRequests', requestId), {
      status: 'approved',
      approvedAt: new Date().toISOString()
    }, { merge: true })
  }

  // Check if user is admin
  const isAdmin = () => userRole === 'admin'
  
  // Check if user is organizer
  const isOrganizer = () => userRole === 'organizer'

  // 🔹 Signup + send verification email
  async function signup(email, password) {
    const cred = await createUserWithEmailAndPassword(auth, email, password)
    await sendEmailVerification(cred.user)
    return cred
  }

  // 🔹 Login
  async function login(email, password) {
    try {
      console.log('Attempting login for:', email);
      const userCred = await signInWithEmailAndPassword(auth, email, password);
      
      if (!userCred.user) {
        throw new Error('No user data received from Firebase');
      }
      
      // Get or create user document
      const userRef = doc(db, 'users', userCred.user.uid);
      const userDoc = await getDoc(userRef);
      
      const currentDate = new Date().toISOString();
      
      if (!userDoc.exists()) {
        console.log('Creating new user document');
        // Create new user document if it doesn't exist
        const newUserData = {
          uid: userCred.user.uid,
          email: userCred.user.email,
          displayName: userCred.user.displayName || '',
          role: 'user',
          createdAt: serverTimestamp(),
          createdAtISO: currentDate,
          lastLogin: serverTimestamp(),
          lastLoginISO: currentDate
        };
        
        await setDoc(userRef, newUserData);
      } else {
        console.log('Updating existing user document');
        // Update last login
        await setDoc(userRef, {
          lastLogin: serverTimestamp(),
          lastLoginISO: currentDate,
          email: userCred.user.email // Ensure email is up to date
        }, { merge: true });
      }
      
      return userCred;
    } catch (error) {
      console.error("Login error:", error);
      throw error;
    }
  }

  // 🔹 Logout
  async function logout() {
    try {
      await signOut(auth);
      setUser(null);
      setUserRole(null);
    } catch (error) {
      console.error("Logout error:", error);
      throw error;
    }
  }

  // 🔹 Resend verification email
  async function sendVerificationEmailAgain() {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser)
    }
  }

  const value = {
    user,
    currentUser: user, // Add currentUser alias for compatibility
    userRole, // Add userRole to context
    loading,  // Add loading state to context
    signup,
    login,
    logout,
    sendVerificationEmailAgain,
    isVerified: user?.emailVerified || false,
    isAdmin: () => userRole === 'admin',
    isOrganizer: () => userRole === 'organizer'
  }

  return (
    <AuthContext.Provider value={value}>
      {children} {/* Remove loading check to prevent flickering */}
    </AuthContext.Provider>
  )
}
