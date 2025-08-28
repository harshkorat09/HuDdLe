import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { db, auth } from '../firebase'
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc
} from 'firebase/firestore'

export default function EventAttendance() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [event, setEvent] = useState(null)
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [userRole, setUserRole] = useState(null)

  useEffect(() => {
    async function fetchEventAndAttendance() {
      if (!auth.currentUser) {
        navigate('/login')
        return
      }

      try {
        // Get user role
        const userRef = doc(db, 'users', auth.currentUser.uid)
        const userSnap = await getDoc(userRef)
        
        if (!userSnap.exists()) {
          throw new Error('User not found')
        }
        
        const role = userSnap.data().role
        setUserRole(role)

        // Only allow admin or the event organizer
        if (role !== 'admin' && role !== 'organizer') {
          navigate('/')
          return
        }

        // Fetch event details
        const eventRef = doc(db, 'events', id)
        const eventSnap = await getDoc(eventRef)

        if (!eventSnap.exists()) {
          throw new Error('Event not found')
        }

        const eventData = { id: eventSnap.id, ...eventSnap.data() }
        
        // If organizer, verify they created the event
        if (role === 'organizer' && eventData.createdBy !== auth.currentUser.uid) {
          navigate('/')
          return
        }

        setEvent(eventData)

        // Fetch all registrations for this event
        const registrationsQuery = query(
          collection(db, 'registrations'),
          where('eventId', '==', id)
        )
        const registrationsSnap = await getDocs(registrationsQuery)

        // Get user details for each registration
        const registrationsWithUsers = await Promise.all(
          registrationsSnap.docs.map(async (doc) => {
            const regData = doc.data()
            const userSnap = await getDoc(doc(db, 'users', regData.userId))
            return {
              id: doc.id,
              ...regData,
              user: userSnap.exists() ? userSnap.data() : { email: 'Unknown user' }
            }
          })
        )

        setRegistrations(registrationsWithUsers)
      } catch (err) {
        console.error('Error fetching data:', err)
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchEventAndAttendance()
  }, [id, navigate])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading attendance data...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <p className="text-red-600">{error}</p>
          <Link to="/" className="text-blue-600 hover:underline mt-4 inline-block">
            ← Back to Events
          </Link>
        </div>
      </div>
    )
  }

  if (!event) {
    return null
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold mb-2">{event.title}</h1>
          <p className="text-gray-600">
            {event.start && new Date(event.start.seconds * 1000).toLocaleDateString()}
          </p>
        </div>
        <Link
          to={`/event/${id}`}
          className="text-blue-600 hover:text-blue-700"
        >
          ← Back to Event
        </Link>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="p-6">
          <h2 className="text-lg font-semibold mb-4">Attendance Summary</h2>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {registrations.length}
              </div>
              <div className="text-sm text-gray-600">Total Registrations</div>
            </div>
            
            <div className="bg-green-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {registrations.filter(r => r.checkedIn).length}
              </div>
              <div className="text-sm text-gray-600">Checked In</div>
            </div>
            
            <div className="bg-yellow-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-yellow-600">
                {registrations.filter(r => r.checkedIn && r.checkedOut).length}
              </div>
              <div className="text-sm text-gray-600">Completed Attendance</div>
            </div>
            
            <div className="bg-red-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-red-600">
                {registrations.filter(r => !r.checkedIn).length}
              </div>
              <div className="text-sm text-gray-600">Not Attended</div>
            </div>
          </div>

          <h3 className="text-lg font-semibold mb-4">Participant List</h3>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50">
                  <th className="px-4 py-2 text-left text-gray-600">Name</th>
                  <th className="px-4 py-2 text-left text-gray-600">Email</th>
                  <th className="px-4 py-2 text-left text-gray-600">Status</th>
                  <th className="px-4 py-2 text-left text-gray-600">Check-in Time</th>
                  <th className="px-4 py-2 text-left text-gray-600">Check-out Time</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {registrations.map((reg) => (
                  <tr key={reg.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      {reg.user.firstName} {reg.user.lastName}
                    </td>
                    <td className="px-4 py-3">{reg.user.email}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          reg.checkedOut
                            ? 'bg-green-100 text-green-800'
                            : reg.checkedIn
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {reg.checkedOut
                          ? 'Completed'
                          : reg.checkedIn
                          ? 'Checked In'
                          : 'Not Attended'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {reg.checkedInAtISO
                        ? new Date(reg.checkedInAtISO).toLocaleString()
                        : '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {reg.checkedOutAtISO
                        ? new Date(reg.checkedOutAtISO).toLocaleString()
                        : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
