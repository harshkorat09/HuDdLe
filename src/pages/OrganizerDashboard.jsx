import { useEffect, useState } from 'react'
import {
  collection,
  onSnapshot,
  query,
  where,
  getDoc,
  doc,
  getDocs
} from 'firebase/firestore'
import { db, auth } from '../firebase'
import { onAuthStateChanged } from 'firebase/auth'
import { useNavigate } from 'react-router-dom'

export default function OrganizerDashboard() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState(null)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  const [selectedEvent, setSelectedEvent] = useState(null)
  const [participants, setParticipants] = useState([])
  const [participantsLoading, setParticipantsLoading] = useState(false)
  const [participantsError, setParticipantsError] = useState(null)

  // ✅ Check authentication & fetch events
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        navigate('/login') // redirect if not logged in
      } else {
        try {
          const userRef = doc(db, 'users', u.uid)
          const snap = await getDoc(userRef)
          if (!snap.exists() || snap.data().role !== 'organizer') {
            navigate('/') // not an organizer → send home
          } else {
            setUser(u)
            // Fetch events and registration stats
            const q = query(collection(db, 'events'), where('createdBy', '==', u.uid))
            const snapEvents = await getDocs(q)
            const items = await Promise.all(snapEvents.docs.map(async (d) => {
              const event = { id: d.id, ...d.data() }
              // Count registrations for this event
              let registrationCount = 0
              try {
                const regSnap = await getDocs(query(collection(db, 'registrations'), where('eventId', '==', event.id)))
                registrationCount = regSnap.size
              } catch {}
              return { ...event, registrationCount }
            }))
            setEvents(items)
            setLoading(false)
          }
        } catch (err) {
          console.error(err)
          setError('Something went wrong.')
          setLoading(false)
        }
      }
    })
    return () => unsub()
  }, [navigate])

  // ✅ Fetch participants for a given event
  async function fetchParticipants(eventId) {
    setParticipantsLoading(true)
    setParticipantsError(null)
    setParticipants([])
    try {
      const q = query(collection(db, 'registrations'), where('eventId', '==', eventId))
      const snap = await getDocs(q)

      // Fetch user info for each registration
      const regs = await Promise.all(
        snap.docs.map(async (regDoc) => {
          const regData = { id: regDoc.id, ...regDoc.data() }
          let userInfo = {}
          try {
            const userSnap = await getDoc(doc(db, 'users', regData.userId))
            if (userSnap.exists()) {
              userInfo = userSnap.data()
            }
          } catch (e) {
            /* ignore */
          }
          return { ...regData, ...userInfo }
        })
      )

      setParticipants(regs)
    } catch (err) {
      setParticipantsError('Failed to load participants')
    } finally {
      setParticipantsLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-8">
      <h1 className="text-2xl md:text-3xl font-bold">Organizer Dashboard</h1>
      <p className="text-gray-600 text-sm">Manage your events and track registrations.</p>

      <section>
        <h2 className="text-lg font-semibold mb-3">My Created Events</h2>

        {loading ? (
          <div className="text-gray-500 animate-pulse">Loading your events…</div>
        ) : error ? (
          <div className="text-red-500">{error}</div>
        ) : events.length === 0 ? (
          <div className="p-6 border rounded-lg text-center text-gray-500 bg-gray-50">
            <p>You haven’t created any events yet.</p>
            <button
              onClick={() => navigate('/create-event')}
              className="mt-3 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
            >
              + Create Event
            </button>
          </div>
        ) : (
          <div className="grid gap-4">
            {events.map((e) => (
              <div
                key={e.id}
                className="border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-lg break-words max-w-xs sm:max-w-md">
                    {e.title}
                  </div>
                  <div className="text-sm text-gray-500">
                    {e.category} | {e.mode}
                  </div>
                  <div className="text-xs text-blue-700 mt-1">
                    Views: {e.views || 0} | Registrations: {e.registrationCount || 0}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setSelectedEvent(e)
                      fetchParticipants(e.id)
                    }}
                    className="px-3 py-1 rounded bg-blue-100 text-blue-700 hover:bg-blue-200"
                  >
                    View Participants
                  </button>
                  <button
                    onClick={() => navigate(`/event/${e.id}/edit`)}
                    className="px-3 py-1 rounded bg-green-100 text-green-700 hover:bg-green-200"
                  >
                    Edit Event
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Participants Modal/Section */}
      {selectedEvent && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 px-2">
          <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 w-full max-w-xs sm:max-w-lg relative overflow-y-auto max-h-[90vh]">
            <button
              className="absolute top-2 right-2 text-gray-500 hover:text-gray-700"
              onClick={() => {
                setSelectedEvent(null)
                setParticipants([])
              }}
            >
              &times;
            </button>
            <h3 className="text-xl font-bold mb-4">
              Participants for: {selectedEvent.title}
            </h3>
            {participantsLoading ? (
              <div>Loading participants...</div>
            ) : participantsError ? (
              <div className="text-red-500">{participantsError}</div>
            ) : participants.length === 0 ? (
              <div className="text-gray-500">No participants registered yet.</div>
            ) : (
              <ul className="divide-y">
                {participants.map((p) => (
                  <li key={p.id} className="py-3">
                    <div className="font-medium text-lg">{p.fullName || p.name || 'No name'}</div>
                    <div className="mt-2 space-y-1.5">
                      <div className="text-sm text-gray-600">
                        Email: {p.email || 'Not provided'}
                      </div>
                      <div className="text-sm text-gray-600">
                        User ID: {p.userId}
                      </div>
                      <div className="text-sm text-gray-600">
                        Registration ID: {p.id}
                      </div>
                      {p.status && (
                        <div className="text-sm text-gray-600">
                          Status: {p.status}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
