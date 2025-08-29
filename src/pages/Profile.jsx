
import { useEffect, useState } from 'react'
import { collection, query, where, doc, getDoc, onSnapshot, getDocs } from 'firebase/firestore'
import { db, auth } from '../firebase'

// Helper to get all teamIds for user
async function getUserTeamIds(userId) {
  const q = query(collection(db, 'teamMembers'), where('userId', '==', userId));
  const snap = await getDocs(q);
  return snap.docs.map(d => d.data().teamId);
}

export default function Profile() {
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState(null)

  useEffect(() => {
    if (!auth.currentUser) return;
    setUser(auth.currentUser);

    let unsubUserRegs = null;
    let unsubTeamRegs = null;
    let isMounted = true;

    // Helper to fetch and merge registrations
    async function fetchAllRegistrations() {
      // 1. Individual registrations
      const userRegQ = query(collection(db, 'registrations'), where('userId', '==', auth.currentUser.uid));
      unsubUserRegs = onSnapshot(userRegQ, async (userSnap) => {
        let regData = [];
        for (let d of userSnap.docs) {
          const reg = { id: d.id, ...d.data() };
          if (reg.eventId) {
            const evSnap = await getDoc(doc(db, 'events', reg.eventId));
            if (evSnap.exists()) reg.event = { id: evSnap.id, ...evSnap.data() };
          }
          regData.push(reg);
        }

        // 2. Team registrations (for all teams user is a member of)
        const teamIds = await getUserTeamIds(auth.currentUser.uid);
        if (teamIds.length > 0) {
          const teamRegQ = query(collection(db, 'eventTeamRegistrations'), where('teamId', 'in', teamIds));
          unsubTeamRegs = onSnapshot(teamRegQ, async (teamSnap) => {
            let teamRegData = [];
            for (let d of teamSnap.docs) {
              const reg = { id: d.id, ...d.data(), isTeam: true };
              if (reg.eventId) {
                const evSnap = await getDoc(doc(db, 'events', reg.eventId));
                if (evSnap.exists()) reg.event = { id: evSnap.id, ...evSnap.data() };
              }
              teamRegData.push(reg);
            }
            // Merge and dedupe by eventId (prefer team reg if both)
            const allRegs = [...teamRegData, ...regData];
            const deduped = [];
            const seen = new Set();
            for (const r of allRegs) {
              if (!r.eventId || seen.has(r.eventId)) continue;
              seen.add(r.eventId);
              deduped.push(r);
            }
            if (isMounted) {
              setRegistrations(deduped);
              setLoading(false);
            }
          });
        } else {
          // No team registrations
          if (isMounted) {
            setRegistrations(regData);
            setLoading(false);
          }
        }
      });
    }
    fetchAllRegistrations();
    return () => {
      isMounted = false;
      if (unsubUserRegs) unsubUserRegs();
      if (unsubTeamRegs) unsubTeamRegs();
    };
  }, []);

  // Stats
  const totalEvents = registrations.length;
  const completedEvents = registrations.filter(r => r.status === 'completed').length;
  const certificates = registrations.filter(r => r.certificateUrl).length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-8">
      {/* User Card */}
      <section className="bg-white rounded-2xl shadow p-6 flex flex-col md:flex-row md:items-center gap-8">
        <div className="flex flex-col items-center md:items-start gap-4 w-full md:w-1/3">
          <div className="w-24 h-24 rounded-full bg-blue-100 flex items-center justify-center text-4xl font-bold text-blue-700">
            {user?.displayName?.[0] || user?.firstName?.[0] || user?.email?.[0] || 'U'}
          </div>
          <div className="text-center md:text-left">
            <h1 className="text-2xl md:text-3xl font-bold">{user?.displayName || user?.firstName || 'User'}</h1>
            <p className="text-gray-600 text-sm">{user?.email}</p>
          </div>
          <button
            onClick={() => auth.signOut()}
            className="px-4 py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 transition mt-2"
          >
            Logout
          </button>
        </div>
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-blue-50 rounded-xl p-4 flex flex-col items-center">
            <span className="text-2xl font-bold text-blue-700">{totalEvents}</span>
            <span className="text-gray-600 text-sm">Events Registered</span>
          </div>
          <div className="bg-green-50 rounded-xl p-4 flex flex-col items-center">
            <span className="text-2xl font-bold text-green-700">{completedEvents}</span>
            <span className="text-gray-600 text-sm">Events Completed</span>
          </div>
        </div>
      </section>

      {/* Personal & College Info */}
      <section className="bg-white rounded-2xl shadow p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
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

              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
