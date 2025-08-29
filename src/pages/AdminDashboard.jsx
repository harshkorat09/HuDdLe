import { useState, useEffect } from 'react';
import { FaUsers, FaCalendarAlt, FaStar, FaMapMarkerAlt, FaRegEye } from 'react-icons/fa';
import EventFeedbackSummary from '../components/EventFeedbackSummary';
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
  const [feedbackModalEvent, setFeedbackModalEvent] = useState(null);
  const [feedbackStats, setFeedbackStats] = useState({});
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
      const allEvents = await Promise.all(snap.docs.map(async (doc) => {
        const event = { id: doc.id, ...doc.data() };
        // Count registrations for this event
        let registrationCount = 0;
        let avgRating = null;
        try {
          const regSnap = await getDocs(query(collection(db, 'registrations'), where('eventId', '==', event.id)));
          registrationCount = regSnap.size;
          // Fetch feedback for this event
          const fbSnap = await getDocs(query(collection(db, 'eventFeedback'), where('eventId', '==', event.id)));
          const feedbacks = fbSnap.docs.map(doc => doc.data());
          if (feedbacks.length) {
            avgRating = (feedbacks.reduce((sum, f) => sum + (f.rating || 0), 0) / feedbacks.length).toFixed(2);
          }
          setFeedbackStats(prev => ({ ...prev, [event.id]: { avgRating, feedbackCount: feedbacks.length } }));
        } catch {}
        return { ...event, registrationCount };
      }));
      setEvents(allEvents);
    } catch (err) {
      console.error('Failed to fetch events:', err);
    } finally {
      setEventsLoading(false);
    }
  };


  // Fetch both individual and team participants for event
  async function fetchParticipants(eventId) {
    setParticipantsLoading(true);
    setParticipantsError(null);
    setParticipants([]);
    try {
      // Fetch individual registrations
      const q = query(collection(db, 'registrations'), where('eventId', '==', eventId));
      const snap = await getDocs(q);
      const individualRegs = await Promise.all(snap.docs.map(async (regDoc) => {
        const regData = { id: regDoc.id, ...regDoc.data(), type: 'individual' };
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

      // Fetch team registrations
      const teamQ = query(collection(db, 'eventTeamRegistrations'), where('eventId', '==', eventId));
      const teamSnap = await getDocs(teamQ);
      const teamRegs = await Promise.all(teamSnap.docs.map(async (teamRegDoc) => {
        const teamRegData = { id: teamRegDoc.id, ...teamRegDoc.data(), type: 'team' };
        // Fetch team info
        let teamInfo = {};
        let members = [];
        try {
          const teamDocSnap = await getDoc(doc(db, 'teams', teamRegData.teamId));
          if (teamDocSnap.exists()) {
            teamInfo = teamDocSnap.data();
          }
          // Fetch team members
          const membersQ = query(collection(db, 'teamMembers'), where('teamId', '==', teamRegData.teamId));
          const membersSnap = await getDocs(membersQ);
          members = await Promise.all(membersSnap.docs.map(async (memDoc) => {
            const memData = { id: memDoc.id, ...memDoc.data() };
            let userInfo = {};
            try {
              const userSnap = await getDoc(doc(db, 'users', memData.userId));
              if (userSnap.exists()) {
                userInfo = userSnap.data();
              }
            } catch (e) { /* ignore */ }
            return { ...memData, ...userInfo };
          }));
        } catch (e) { /* ignore */ }
        return { ...teamRegData, team: teamInfo, members };
      }));

      setParticipants({ individuals: individualRegs, teams: teamRegs });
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

  // Dashboard summary stats
  const totalEvents = events.length;
  const totalRegistrations = events.reduce((sum, e) => sum + (e.registrationCount || 0), 0);
  const allFeedbacks = Object.values(feedbackStats).reduce((arr, stat) => arr.concat(stat && stat.feedbackCount ? [stat] : []), []);
  const avgRating = allFeedbacks.length ? (allFeedbacks.reduce((sum, s) => sum + Number(s.avgRating || 0), 0) / allFeedbacks.length).toFixed(2) : null;

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-8">
      <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">Admin Dashboard</h1>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow p-6 flex flex-col items-center">
          <FaCalendarAlt className="text-blue-500 text-3xl mb-2" />
          <div className="text-2xl font-bold">{totalEvents}</div>
          <div className="text-gray-600">Total Events</div>
        </div>
        <div className="bg-white rounded-xl shadow p-6 flex flex-col items-center">
          <FaUsers className="text-green-500 text-3xl mb-2" />
          <div className="text-2xl font-bold">{totalRegistrations}</div>
          <div className="text-gray-600">Total Registrations</div>
        </div>
        <div className="bg-white rounded-xl shadow p-6 flex flex-col items-center">
          <FaStar className="text-yellow-400 text-3xl mb-2" />
          <div className="text-2xl font-bold">{avgRating || '--'}</div>
          <div className="text-gray-600">Avg. Event Rating</div>
        </div>
      </div>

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
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((e) => (
              <div
                key={e.id}
                className="bg-white rounded-xl shadow p-4 flex flex-col gap-3 relative hover:shadow-lg transition"
              >
                {e.posterUrl && (
                  <img src={e.posterUrl} alt={e.title} className="w-full h-32 object-cover rounded mb-2" />
                )}
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-lg line-clamp-1">{e.title}</span>
                  {e.verified && <span className="ml-2 px-2 py-0.5 text-xs rounded bg-green-100 text-green-700">Verified</span>}
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-gray-500 mb-1">
                  <span className="flex items-center gap-1"><FaCalendarAlt />{e.start?.seconds ? new Date(e.start.seconds * 1000).toLocaleDateString() : ''}</span>
                  <span className="flex items-center gap-1"><FaMapMarkerAlt />{e.location?.name || 'Online'}</span>
                  <span className="flex items-center gap-1"><FaRegEye />{e.views || 0} views</span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs mb-2">
                  <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded">{e.category}</span>
                  <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded">{e.mode}</span>
                </div>
                <div className="flex items-center gap-4 mb-2">
                  <span className="flex items-center gap-1 text-green-700"><FaUsers />{e.registrationCount || 0} regs</span>
                  <span className="flex items-center gap-1 text-yellow-500"><FaStar />{feedbackStats[e.id]?.avgRating || '--'}</span>
                </div>
                <div className="flex gap-2 mt-auto">
                  <button
                    onClick={() => {
                      setSelectedEvent(e)
                      fetchParticipants(e.id)
                    }}
                    className="px-3 py-1 rounded bg-blue-100 text-blue-700 hover:bg-blue-200 font-medium"
                  >
                    View Participants
                  </button>
                  <button
                    onClick={() => setFeedbackModalEvent(e)}
                    className="px-3 py-1 rounded bg-yellow-100 text-yellow-700 hover:bg-yellow-200 font-medium"
                  >
                    View Feedback
                  </button>
                  <button
                    onClick={() => navigate(`/event/${e.id}/edit`)}
                    className="px-3 py-1 rounded bg-green-100 text-green-700 hover:bg-green-200 font-medium"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Feedback Modal */}
      {feedbackModalEvent && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 px-2">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-lg relative overflow-y-auto max-h-[90vh]">
            <button
              className="absolute top-2 right-2 text-gray-500 hover:text-gray-700 text-2xl"
              onClick={() => setFeedbackModalEvent(null)}
            >
              &times;
            </button>
            <h3 className="text-xl font-bold mb-4">Feedback for: {feedbackModalEvent.title}</h3>
            <EventFeedbackSummary eventId={feedbackModalEvent.id} />
          </div>
        </div>
      )}

      {/* Participants Modal (Individual & Team) */}
      {selectedEvent && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 w-full max-w-xs sm:max-w-2xl relative overflow-y-auto max-h-[90vh]">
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
            {/* Feedback summary for this event */}
            <EventFeedbackSummary eventId={selectedEvent.id} />
            {participantsLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-500 border-t-transparent"></div>
              </div>
            ) : participantsError ? (
              <div className="p-4 text-center text-red-500 bg-red-50 rounded-lg">
                {participantsError}
              </div>
            ) : (!participants.individuals?.length && !participants.teams?.length) ? (
              <div className="p-4 text-center text-gray-500 bg-gray-50 rounded-lg">
                No participants registered yet.
              </div>
            ) : (
              <div className="space-y-6">
                {/* Individual Participants */}
                {participants.individuals?.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-lg mb-2">Individual Participants</h4>
                    {/* Individual Check-in Summary */}
                    <div className="mb-2 p-2 rounded bg-blue-50 text-blue-900 text-sm">
                      {(() => {
                        const individuals = Array.isArray(participants.individuals) ? participants.individuals : [];
                        const total = individuals.length;
                        const checkedIn = individuals.filter(p => p.checkedIn).length;
                        return (
                          <div>Checked in: <span className="font-semibold">{checkedIn}</span> / {total}</div>
                        );
                      })()}
                    </div>
                    <ul className="divide-y">
                      {(Array.isArray(participants.individuals) ? participants.individuals : []).map((p) => (
                        <li key={p.id} className="py-3">
                          <div className="font-medium text-lg">{p.fullName || p.name || 'No name'}</div>
                          <div className="mt-2 space-y-1.5">
                            <div className="text-sm text-gray-600">Email: {p.email || 'Not provided'}</div>
                            <div className="text-sm text-gray-600">User ID: {p.userId}</div>
                            <div className="text-sm text-gray-600">Registration ID: {p.id}</div>
                            {p.status && (
                              <div className="text-sm text-gray-600">Status: {p.status}</div>
                            )}
                            {typeof p.checkedIn !== 'undefined' && (
                              <div className={`text-sm ${p.checkedIn ? 'text-green-600' : 'text-gray-600'}`}>Check-in: {p.checkedIn ? 'Yes' : 'No'}</div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {/* Team Participants */}
                {participants.teams?.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-lg mb-2">Team Participants</h4>
                    {/* Team Check-in Summary */}
                    <div className="mb-2 p-2 rounded bg-blue-50 text-blue-900 text-sm">
                      {(() => {
                        const teams = Array.isArray(participants.teams) ? participants.teams : [];
                        const totalTeams = teams.length;
                        const teamsWithCheckins = teams.filter(team => Array.isArray(team.checkedInMembers) && team.checkedInMembers.length > 0).length;
                        let totalTeamMembers = 0;
                        let checkedInTeamMembers = 0;
                        teams.forEach(team => {
                          totalTeamMembers += Array.isArray(team.members) ? team.members.length : 0;
                          if (Array.isArray(team.checkedInMembers)) {
                            checkedInTeamMembers += team.checkedInMembers.length;
                          }
                        });
                        return (
                          <>
                            <div>Teams checked in: <span className="font-semibold">{teamsWithCheckins}</span> / {totalTeams}</div>
                            <div>Team members checked in: <span className="font-semibold">{checkedInTeamMembers}</span> / {totalTeamMembers}</div>
                          </>
                        );
                      })()}
                    </div>
                    <ul className="divide-y">
                      {(Array.isArray(participants.teams) ? participants.teams : []).map((team) => (
                        <li key={team.id} className="py-3">
                          <div className="font-medium text-lg">Team: {team.team?.name || 'Unnamed Team'}</div>
                          <div className="text-sm text-gray-600 mb-1">Team ID: {team.teamId}</div>
                          <div className="text-sm text-gray-600 mb-2">Registration ID: {team.id}</div>
                          {/* Show number of checked-in members for this team */}
                          {Array.isArray(team.checkedInMembers) && (
                            <div className="text-sm text-green-700">Checked-in members: {team.checkedInMembers.length} / {Array.isArray(team.members) ? team.members.length : 0}</div>
                          )}
                          <div className="ml-4 mt-2">
                            <div className="font-semibold text-sm mb-1">Members:</div>
                            <ul className="list-disc ml-5">
                              {(Array.isArray(team.members) ? team.members : []).map((m) => {
                                // Check if this member is checked in
                                const isCheckedIn = Array.isArray(team.checkedInMembers) && team.checkedInMembers.some(mem => mem.userId === m.userId);
                                return (
                                  <li key={m.id} className="mb-1">
                                    <span className="font-medium">{m.fullName || m.name || 'No name'}</span>
                                    <span className="ml-2 text-xs text-gray-500">({m.email || 'No email'})</span>
                                    <span className={`ml-2 text-xs ${isCheckedIn ? 'text-green-600' : 'text-gray-600'}`}>Check-in: {isCheckedIn ? 'Yes' : 'No'}</span>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
