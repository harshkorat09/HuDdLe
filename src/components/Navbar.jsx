import { Link, NavLink } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { db, auth } from '../firebase'
import { doc, getDoc } from 'firebase/firestore'
import {
  FaCalendarAlt,
  FaUsers,
  FaTachometerAlt,
  FaPlus,
  FaMapMarkedAlt,
  FaUser,
  FaSignOutAlt
} from 'react-icons/fa'

export default function Navbar() {
  const [user, setUser] = useState(null)
  const [userRole, setUserRole] = useState(null)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        try {
          console.log('Current user:', currentUser.email)
          const userRef = doc(db, 'users', currentUser.uid)
          const userDoc = await getDoc(userRef)

          if (userDoc.exists()) {
            setUser(currentUser)
            setUserRole(userDoc.data().role || null)
            console.log('Role set:', userDoc.data().role)
          } else {
            setUser(currentUser)
            setUserRole(null)
          }
        } catch (error) {
          console.error('Error fetching user role:', error)
          setUser(currentUser)
          setUserRole(null)
        }
      } else {
        setUser(null)
        setUserRole(null)
      }
    })

    return () => unsubscribe()
  }, [])

  console.log('Navbar rendered with userRole:', userRole)

  return (
    <header className="sticky top-0 z-40 border-b bg-gradient-to-r from-indigo-300/60 via-blue-300/60 to-sky-300/60 backdrop-blur shadow-lg">
  <div className="w-full px-4">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link to="/welcome" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-gray-900 to-gray-700 flex items-center justify-center text-white font-extrabold shadow-sm">
              H
            </div>
            <span className="font-extrabold text-lg md:text-xl tracking-tight text-gray-800">Huddle</span>
          </Link>

          {/* Navbar Links */}
          <nav>
            <ul className="flex items-center gap-8">
              <li>
                <NavLink
                  to="/"
                  className={({ isActive }) =>
                    `relative flex items-center justify-center group ${isActive ? 'text-gray-800' : 'text-gray-600 hover:text-gray-800'}`
                  }
                >
                  <FaCalendarAlt className="text-xl" />
                  <span className="absolute left-1/2 -bottom-4 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap transition-opacity">
                    Events
                  </span>
                </NavLink>
              </li>

              <li>
                <NavLink
                  to="/map"
                  className={({ isActive }) =>
                    `relative flex items-center justify-center group ${isActive ? 'text-gray-800' : 'text-gray-600 hover:text-gray-800'}`
                  }
                >
                  <FaMapMarkedAlt className="text-xl" />
                  <span className="absolute left-1/2 -bottom-4 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap transition-opacity">
                    Event Map
                  </span>
                </NavLink>
              </li>

              <li>
                <NavLink
                  to="/team"
                  className={({ isActive }) =>
                    `relative flex items-center justify-center group ${isActive ? 'text-gray-800' : 'text-gray-600 hover:text-gray-800'}`
                  }
                >
                  <FaUsers className="text-xl" />
                  <span className="absolute left-1/2 -bottom-4 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap transition-opacity">
                    Team
                  </span>
                </NavLink>
              </li>

              {user && (
                <>
                  {/* Admin Links */}
                  {userRole === 'admin' ? (
                    <>
                      <li>
                        <NavLink
                          to="/admin-dashboard"
                          className={({ isActive }) =>
                            `relative flex items-center justify-center group ${isActive ? 'text-gray-800' : 'text-gray-600 hover:text-gray-800'}`
                          }
                        >
                          <FaTachometerAlt className="text-xl" />
                          <span className="absolute left-1/2 -bottom-4 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap transition-opacity">
                            Admin Dashboard
                          </span>
                        </NavLink>
                      </li>
                      <li>
                        <NavLink
                          to="/create-event"
                          className={({ isActive }) =>
                            `relative flex items-center justify-center group ${isActive ? 'text-blue-500' : 'text-gray-700 hover:text-blue-500'}`
                          }
                        >
                          <FaPlus className="text-xl" />
                          <span className="absolute left-1/2 -bottom-4 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap transition-opacity">
                            Create Event
                          </span>
                        </NavLink>
                      </li>
                    </>
                  ) : userRole === 'organizer' ? (
                    <>
                      <li>
                        <NavLink
                          to="/organizer-dashboard"
                          className={({ isActive }) =>
                            `relative flex items-center justify-center group ${isActive ? 'text-gray-800' : 'text-gray-600 hover:text-gray-800'}`
                          }
                        >
                          <FaTachometerAlt className="text-xl" />
                          <span className="absolute left-1/2 -bottom-4 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap transition-opacity">
                            Organizer Dashboard
                          </span>
                        </NavLink>
                      </li>
                      <li>
                        <NavLink
                          to="/create-event"
                          className={({ isActive }) =>
                            `relative flex items-center justify-center group ${isActive ? 'text-blue-500' : 'text-gray-700 hover:text-blue-500'}`
                          }
                        >
                          <FaPlus className="text-xl" />
                          <span className="absolute left-1/2 -bottom-4 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap transition-opacity">
                            Create Event
                          </span>
                        </NavLink>
                      </li>
                    </>
                  ) : (
                    <li>
                      <NavLink
                        to="/user-dashboard"
                        className={({ isActive }) =>
                          `relative flex items-center justify-center group ${isActive ? 'text-gray-800' : 'text-gray-600 hover:text-gray-800'}`
                        }
                      >
                        <FaTachometerAlt className="text-xl" />
                        <span className="absolute left-1/2 -bottom-4 transform -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap transition-opacity">
                          Dashboard
                        </span>
                      </NavLink>
                    </li>
                  )}

                  {/* Profile link for all logged-in users */}
                  <li>
                    <NavLink
                      to="/profile"
                      className={({ isActive }) =>
                        `flex items-center gap-2 ${isActive ? 'text-gray-800' : 'text-gray-600 hover:text-gray-800'}`
                      }
                    >
                      <FaUser className="text-lg" />
                      <span>Profile</span>
                    </NavLink>
                  </li>
                </>
              )}
            </ul>
          </nav>

          {/* Right Side (Auth State) */}
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <div className="hidden sm:flex items-center gap-3">
                  <img
                    src={
                      user.photoURL ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(
                        user.displayName || 'U'
                      )}&background=111827&color=fff&rounded=true`
                    }
                    alt="avatar"
                    className="w-8 h-8 rounded-full object-cover border"
                  />
                  <div className="text-sm">
                    <div className="font-medium leading-none text-gray-800">
                      {user.displayName || 'You'}
                    </div>
                    <div className="text-xs text-gray-600">
                      {user.email?.split('@')[0]}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => signOut(auth)}
                  className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/80 border border-gray-300 text-gray-700 text-sm hover:bg-white backdrop-blur"
                >
                  <FaSignOutAlt />
                  <span>Logout</span>
                </button>

                <button
                  onClick={() => signOut(auth)}
                  className="inline-flex sm:hidden items-center justify-center w-10 h-10 rounded-lg bg-white/80 border border-gray-300 text-gray-700"
                  title="Logout"
                >
                  ⎋
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-white/50"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-3 py-1.5 rounded-lg bg-white/80 text-gray-700 text-sm font-medium shadow-sm hover:bg-white backdrop-blur border border-gray-300"
                >
                  Sign up
                </Link>
                <Link
                  to="/register-admin"
                  className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:text-gray-800"
                >
                  Admin Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}