import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore'

// Initialize Firebase (use your config from src/firebase.js)
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID
}

const app = initializeApp(firebaseConfig)
const auth = getAuth(app)
const db = getFirestore(app)

async function fixAdminRole() {
  try {
    // Sign in as admin
    const userCred = await signInWithEmailAndPassword(auth, 'admin@example.com', 'admin123')
    
    // Get user document
    const userDoc = await getDoc(doc(db, 'users', userCred.user.uid))
    
    if (userDoc.exists()) {
      // Update role to ensure it's admin
      await setDoc(doc(db, 'users', userCred.user.uid), {
        role: 'admin'
      }, { merge: true })
      console.log('Admin role fixed')
    } else {
      // Create new admin document if it doesn't exist
      await setDoc(doc(db, 'users', userCred.user.uid), {
        uid: userCred.user.uid,
        email: 'admin@example.com',
        role: 'admin',
        name: 'Admin'
      })
      console.log('Admin document created')
    }
  } catch (error) {
    console.error('Error fixing admin role:', error)
  }
}

fixAdminRole()
