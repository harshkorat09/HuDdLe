import { useEffect, useState } from 'react'
import { collection, query, where, doc, getDoc, onSnapshot } from 'firebase/firestore'
import { db, auth } from '../firebase'

export default function Profile() {
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState(null)

  useEffect(() => {
    if (!auth.currentUser) return
    setUser(auth.currentUser)

    // query registrations of this user
    const q = query(collection(db, 'registrations'), where('userId', '==', auth.currentUser.uid))

    // real-time listener
    const unsub = onSnapshot(q, async (snap) => {
      const regData = []
      for (let d of snap.docs) {
        const reg = { id: d.id, ...d.data() }

        // fetch related event details
        if (reg.eventId) {
          const evSnap = await getDoc(doc(db, 'events', reg.eventId))
          if (evSnap.exists()) {
            reg.event = { id: evSnap.id, ...evSnap.data() }
          }
        }

        regData.push(reg)
      }

      setRegistrations(regData)
      setLoading(false)
    })

    return () => unsub() // cleanup listener
  }, [])

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 space-y-8">
      {/* User Info */}
      <section className="bg-white rounded-2xl shadow p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">My Portfolio</h1>
            <p className="text-gray-600 text-sm">
              {user?.displayName || 'User'} • {user?.email}
            </p>
          </div>
          <div>
            <button
              onClick={() => auth.signOut()}
              className="px-4 py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 transition"
            >
              Logout
            </button>
          </div>
        </div>
        
        {/* Personal Information */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <h3 className="font-medium mb-4">Personal Information</h3>
            <div className="space-y-2">
              <div>
                <span className="text-gray-600">Name:</span>
                <p className="font-medium">{user?.firstName} {user?.lastName}</p>
              </div>
              <div>
                <span className="text-gray-600">Email:</span>
                <p className="font-medium">{user?.email}</p>
              </div>
              <div>
                <span className="text-gray-600">Phone:</span>
                <p className="font-medium">{user?.phone || 'Not provided'}</p>
              </div>
              <div>
                <span className="text-gray-600">Date of Birth:</span>
                <p className="font-medium">
                  {user?.dateOfBirth ? new Date(user.dateOfBirth).toLocaleDateString() : 'Not provided'}
                </p>
              </div>
              <div>
                <span className="text-gray-600">Gender:</span>
                <p className="font-medium">{user?.gender || 'Not specified'}</p>
              </div>
            </div>
          </div>

          {user?.college && (
            <div>
              <h3 className="font-medium mb-4">College Information</h3>
              <div className="space-y-2">
                <div>
                  <span className="text-gray-600">College:</span>
                  <p className="font-medium">{user.college.name}</p>
                </div>
                <div>
                  <span className="text-gray-600">Position:</span>
                  <p className="font-medium">{user.college.position}</p>
                </div>
                <div>
                  <span className="text-gray-600">Department:</span>
                  <p className="font-medium">{user.college.department}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Portfolio */}
      <section>
        <h2 className="text-lg font-semibold mb-3">My Registrations</h2>

        {loading ? (
          <div className="text-gray-500">Loading portfolio…</div>
        ) : registrations.length === 0 ? (
          <div className="text-gray-500">No registrations yet. Join an event to get started!</div>
        ) : (
          <div className="grid gap-4">
            {registrations.map((r) => (
              <div
                key={r.id}
                className="bg-white border rounded-2xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 shadow-sm"
              >
                <div>
                  <h3 className="font-semibold text-lg">
                    {r.event?.title || 'Event deleted'}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {r.event?.category || '—'} • {r.event?.mode || '—'} •{' '}
                    {r.event?.start
                      ? new Date(
                          r.event.start.seconds
                            ? r.event.start.seconds * 1000
                            : r.event.start
                        ).toLocaleString()
                      : '—'}
                  </p>
                  <span
                    className={`mt-1 inline-block text-xs font-medium px-2 py-1 rounded-lg ${
                      r.status === 'completed'
                        ? 'bg-green-100 text-green-600'
                        : r.status === 'pending'
                        ? 'bg-yellow-100 text-yellow-600'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {r.status || 'registered'}
                  </span>
                </div>

                {/* Certificate status */}
                {r.status === 'completed' && r.certificateUrl ? (
                  <a
                    href={r.certificateUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 text-sm bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition"
                  >
                    View Certificate
                  </a>
                ) : (
                  <span className="text-xs text-gray-500">Certificate pending</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
