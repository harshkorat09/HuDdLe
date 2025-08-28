import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, getDocs, doc, updateDoc, query, where, getDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function AdminDashboard() {
  const [organizerRequests, setOrganizerRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const { isAdmin } = useAuth();
  const navigate = useNavigate();

  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [participantsError, setParticipantsError] = useState(null);

  useEffect(() => {
    let mounted = true;

    async function loadIfAdmin() {
      try {
        if (typeof isAdmin === 'function' && isAdmin()) {
          await fetchOrganizerRequests();
          await fetchAllEvents();
        } else {
          if (mounted) setLoading(false);
          if (mounted) setEventsLoading(false);
        }
      } catch (err) {
        console.error('Failed to fetch organizer requests:', err);
        if (mounted) setLoading(false);
        if (mounted) setEventsLoading(false);
      }
    }

    loadIfAdmin();

    return () => { mounted = false };
  }, [isAdmin]);

  // Fetch all events
  const fetchAllEvents = async () => {
    setEventsLoading(true);
    try {
      const q = query(collection(db, 'events'));
      const snap = await getDocs(q);
      const allEvents = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setEvents(allEvents);
    } catch (err) {
      console.error('Failed to fetch events:', err);
    } finally {
      setEventsLoading(false);
    }
  };

  // Fetch participants for event
  async function fetchParticipants(eventId) {
    setParticipantsLoading(true);
    setParticipantsError(null);
    setParticipants([]);
    try {
      const q = query(collection(db, 'registrations'), where('eventId', '==', eventId));
      const snap = await getDocs(q);
      const regs = await Promise.all(snap.docs.map(async (regDoc) => {
        const regData = { id: regDoc.id, ...regDoc.data() };
        let userInfo = {};
        if (regData.userId) {
          try {
            const userSnap = await getDoc(doc(db, 'users', regData.userId));
            if (userSnap.exists()) {
              userInfo = userSnap.data();
            }
          } catch (e) { /* ignore */ }
        }
        return { ...regData, ...userInfo };
      }));
      setParticipants(regs);
    } catch (err) {
      setParticipantsError('Failed to load participants');
    } finally {
      setParticipantsLoading(false);
    }
  }

  const fetchOrganizerRequests = async () => {
    try {
      const q = query(collection(db, 'organizerRequests'), where('status', '==', 'pending'));
      const querySnapshot = await getDocs(q);
      const requests = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setOrganizerRequests(requests);
    } catch (error) {
      console.error('Error fetching requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestAction = async (requestId, userId, action) => {
    try {
      const requestRef = doc(db, 'organizerRequests', requestId);
      const userRef = doc(db, 'users', userId);

      await updateDoc(requestRef, {
        status: action,
        updatedAt: new Date().toISOString()
      });

      if (action === 'approved') {
        await updateDoc(userRef, { role: 'organizer' });
      }

      fetchOrganizerRequests();
    } catch (error) {
      console.error('Error updating request:', error);
    }
  };

  if (!isAdmin()) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center p-4">
          <div className="text-xl font-semibold text-red-600 mb-2">Unauthorized Access</div>
          <p className="text-gray-600">You must be an admin to view this page.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center p-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6">
      <h1 className="text-2xl md:text-3xl font-bold mb-6">Admin Dashboard</h1>

      {/* Organizer Requests Section */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4">Organizer Requests</h2>
        {organizerRequests.length === 0 ? (
          <div className="bg-gray-50 rounded-lg p-4 text-gray-500">No pending requests</div>
        ) : (
          <div className="grid gap-4">
            {organizerRequests.map((request) => (
              <div key={request.id} className="bg-white rounded-lg shadow p-4 space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="font-semibold text-lg">{request.name}</div>
                    <div className="space-y-1 text-sm text-gray-600">
                      <p>Email: {request.email}</p>
                      <p>Phone: {request.phone || 'Not provided'}</p>
                      <p>Organization: {request.organization || 'Not provided'}</p>
                      <p>Applied: {new Date(request.createdAt).toLocaleDateString()}</p>
                      <p className="text-gray-700 mt-2">{request.reason}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleRequestAction(request.id, request.userId, 'approved')}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleRequestAction(request.id, request.userId, 'rejected')}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Events Section */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4">All Events</h2>
        {eventsLoading ? (
          <div className="text-gray-500">Loading events…</div>
        ) : events.length === 0 ? (
          <div className="text-gray-500">No events found.</div>
        ) : (
          <div className="grid gap-4">
            {events.map((e) => (
              <div key={e.id} className="bg-white shadow rounded-lg p-4">
                <div className="flex flex-col md:flex-row justify-between gap-4">
                  <div className="space-y-2">
                    <h3 className="font-semibold text-lg break-words">{e.title}</h3>
                    <div className="flex flex-wrap gap-2 text-sm">
                      <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded">{e.category}</span>
                      <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded">{e.mode}</span>
                      {e.start && (
                        <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded">
                          {new Date(e.start.seconds * 1000).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                    <button
                      className="w-full sm:w-auto px-4 py-2 rounded bg-blue-100 text-blue-700 hover:bg-blue-200"
                      onClick={() => {
                        setSelectedEvent(e);
                        fetchParticipants(e.id);
                      }}
                    >
                      View Participants
                    </button>
                    <button
                      onClick={() => navigate(`/event/${e.id}/edit`)}
                      className="w-full sm:w-auto px-4 py-2 rounded bg-green-100 text-green-700 hover:bg-green-200"
                    >
                      Edit Event
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Participants Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 w-full max-w-xs sm:max-w-lg relative overflow-y-auto max-h-[90vh]">
            <div className="sticky top-0 bg-white pb-4 mb-2 border-b">
              <button
                className="absolute top-0 right-0 w-8 h-8 flex items-center justify-center text-gray-500 hover:text-gray-700"
                onClick={() => {
                  setSelectedEvent(null);
                  setParticipants([]);
                }}
              >
                ×
              </button>
              <h3 className="text-xl font-bold pr-8">Participants for: {selectedEvent.title}</h3>
            </div>
            
            {participantsLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-500 border-t-transparent"></div>
              </div>
            ) : participantsError ? (
              <div className="p-4 text-center text-red-500 bg-red-50 rounded-lg">
                {participantsError}
              </div>
            ) : participants.length === 0 ? (
              <div className="p-4 text-center text-gray-500 bg-gray-50 rounded-lg">
                No participants registered yet.
              </div>
            ) : (
              <ul className="divide-y">
                {participants.map((p) => (
                  <li key={p.id} className="py-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <div className="font-medium text-lg">{p.fullName || p.name || 'No name'}</div>
                        <div className="mt-1 space-y-1">
                          <div className="text-sm text-gray-600">Email: {p.email || 'Not provided'}</div>
                          <div className="text-sm text-gray-600">User ID: {p.userId}</div>
                          <div className="text-sm text-gray-600">Registration ID: {p.id}</div>
                          {p.status && (
                            <div className="text-sm text-gray-600">Status: {p.status}</div>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
