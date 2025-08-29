import { useEffect, useState } from "react"
// Feedback form modal state will be declared after imports
// Add state for feedback form modal
// (moved to after imports)
import EventFeedbackForm from "../components/EventFeedbackForm"
import { useParams, Link, useNavigate } from "react-router-dom"
import {
  doc,
  getDoc,
  addDoc,
  updateDoc,
  collection,
  serverTimestamp,
  query,
  where,
  getDocs,
} from "firebase/firestore"
import { db, auth } from "../firebase"
import { toast } from "react-hot-toast"
import { useAuth } from "../contexts/AuthContext"

export default function EventDetail() {
  const { id } = useParams();
  const { currentUser, userRole } = useAuth();
  const navigate = useNavigate();
  // Feedback submitted state
  // Feedback form modal state
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);

  // Check if user has already submitted feedback for this event
  useEffect(() => {
    if (!currentUser || !id) return;
    const checkFeedback = async () => {
      try {
        const feedbackQuery = query(
          collection(db, "eventFeedback"),
          where("eventId", "==", id),
          where("userId", "==", currentUser.uid)
        );
        const feedbackSnap = await getDocs(feedbackQuery);
        setFeedbackSubmitted(!feedbackSnap.empty);
      } catch (err) {
        // fail open: allow feedback if error
        setFeedbackSubmitted(false);
      }
    };
    checkFeedback();
  }, [currentUser, id]);
  // Handle individual registration
  const handleRegister = async () => {
    if (!currentUser) {
      toast.error("You must be logged in to register");
      return;
    }
    setRegistering(true);
    try {
      // Check if already registered as individual
      const q = query(
        collection(db, "registrations"),
        where("eventId", "==", id),
        where("userId", "==", currentUser.uid)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        toast.error("You are already registered for this event");
        setRegistering(false);
        return;
      }
      // Check if user is a member of any team registered for this event
      let userTeamIds = [];
      const teamQ = query(collection(db, "teamMembers"), where("userId", "==", currentUser.uid));
      const teamSnap = await getDocs(teamQ);
      userTeamIds = teamSnap.docs.map(d => d.data().teamId);
      if (userTeamIds.length > 0) {
        const teamRegQ = query(collection(db, "eventTeamRegistrations"), where("eventId", "==", id), where("teamId", "in", userTeamIds));
        const teamRegSnap = await getDocs(teamRegQ);
        if (!teamRegSnap.empty) {
          toast.error("You are already registered for this event as a team member");
          setRegistering(false);
          return;
        }
      }
      // Register
      await addDoc(collection(db, "registrations"), {
        eventId: id,
        userId: currentUser.uid,
        userEmail: currentUser.email,
        registeredAt: serverTimestamp(),
        checkedIn: false,
        checkedInAt: null,
        checkedInAtISO: null,
      });
      setIsRegistered(true);
      toast.success("Successfully registered for event");
    } catch (err) {
      console.error("Error registering:", err);
      toast.error("Failed to register");
    } finally {
      setRegistering(false);
    }
  };

  console.log("Auth Context:", { currentUser, userRole });

  // State
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [registering, setRegistering] = useState(false)
  const [userTeams, setUserTeams] = useState([])
  const [selectedTeam, setSelectedTeam] = useState("")
  const [teamRegistrations, setTeamRegistrations] = useState([])
  const [allTeams, setAllTeams] = useState([])
  const [joiningTeam, setJoiningTeam] = useState(false)

  // Check permissions AFTER event is loaded
  const canEdit =
    event &&
    (userRole === "admin" ||
      userRole === "organizer" ||
      (currentUser && event.createdBy === currentUser.uid))

  // Fetch all teams and user's teams
  useEffect(() => {
    if (!currentUser) return;

    const fetchTeams = async () => {
      try {
        // Get all teams
        const allTeamsQuery = query(collection(db, "teams"));
        const allTeamsSnap = await getDocs(allTeamsQuery);
        const allTeamsData = allTeamsSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setAllTeams(allTeamsData);

        // Get teams where user is a member
        const teamsQuery = query(
          collection(db, "teams"),
          where("members", "array-contains", currentUser.uid)
        );
        const teamsSnap = await getDocs(teamsQuery);
        const teams = teamsSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        // Get existing team registrations for this event
        const registrationsQuery = query(
          collection(db, "eventTeamRegistrations"),
          where("eventId", "==", id)
        );
        const registrationsSnap = await getDocs(registrationsQuery);
        const registrations = registrationsSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        setUserTeams(teams);
        setTeamRegistrations(registrations);
      } catch (err) {
        console.error("Error fetching teams:", err);
        toast.error("Failed to load teams");
      }
    };

    fetchTeams();
  }, [currentUser, id]);

  // Fetch event
  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const ref = doc(db, "events", id)
        const snap = await getDoc(ref)

        if (snap.exists()) {
          setEvent({ id: snap.id, ...snap.data() })
        } else {
          setError("Event not found")
        }
      } catch (err) {
        console.error("Error fetching event:", err)
        setError("Failed to load event")
      } finally {
        setLoading(false)
      }
    }

    fetchEvent()
  }, [id])

  // States for registration and check-in
  const [isRegistered, setIsRegistered] = useState(false)
  const [checkedIn, setCheckedIn] = useState(false)
  const [checkedInAt, setCheckedInAt] = useState(null)
  const [checkingIn, setCheckingIn] = useState(false)
  // Track if user is registered as a team member
  const [isTeamRegistered, setIsTeamRegistered] = useState(false)
  // Team check-in state
  const [teamCheckedIn, setTeamCheckedIn] = useState(false)
  const [teamCheckedInAt, setTeamCheckedInAt] = useState(null)
  const [checkingInTeam, setCheckingInTeam] = useState(false)

  // Check if user is registered (individual or as a team member)
  useEffect(() => {
    if (!currentUser || !id) return;

    const checkRegistration = async () => {
      try {
        // Check individual registration
        const registrationQuery = query(
          collection(db, "registrations"),
          where("eventId", "==", id),
          where("userId", "==", currentUser.uid)
        );
        const registrationSnap = await getDocs(registrationQuery);
        if (!registrationSnap.empty) {
          setIsRegistered(true);
          const regData = registrationSnap.docs[0].data();
          if (regData.checkedIn) {
            setCheckedIn(true);
            setCheckedInAt(regData.checkedInAtISO);
          }
        } else {
          setIsRegistered(false);
          setCheckedIn(false);
          setCheckedInAt(null);
        }

        // Check if user is a member of a team registered for this event
        let foundTeam = false;
        let foundTeamId = null;
        for (const team of userTeams) {
          const isTeamReg = teamRegistrations.some(reg => reg.teamId === team.id);
          if (isTeamReg) {
            foundTeam = true;
            foundTeamId = team.id;
            break;
          }
        }
        setIsTeamRegistered(foundTeam);

        // If registered as team, check team check-in status for this user
        if (foundTeam && foundTeamId) {
          // Find the registration doc for this team and event
          const regDoc = teamRegistrations.find(reg => reg.teamId === foundTeamId);
          if (regDoc && regDoc.checkedInMembers && Array.isArray(regDoc.checkedInMembers)) {
            const memberCheck = regDoc.checkedInMembers.find(m => m.userId === currentUser.uid);
            if (memberCheck) {
              setTeamCheckedIn(true);
              setTeamCheckedInAt(memberCheck.checkedInAtISO);
            } else {
              setTeamCheckedIn(false);
              setTeamCheckedInAt(null);
            }
          } else {
            setTeamCheckedIn(false);
            setTeamCheckedInAt(null);
          }
        } else {
          setTeamCheckedIn(false);
          setTeamCheckedInAt(null);
        }
      } catch (err) {
        console.error("Error checking registration:", err);
      }
    };

    checkRegistration();
  }, [currentUser, id, userTeams, teamRegistrations]);
  // ...existing code...

  const handleCheckIn = async () => {
    if (!currentUser) {
      toast.error("You must be logged in to check in")
      return
    }

    setCheckingIn(true)
    try {
      const registrationQuery = query(
        collection(db, "registrations"),
        where("eventId", "==", id),
        where("userId", "==", currentUser.uid)
      )
      const registrationSnap = await getDocs(registrationQuery)

      if (registrationSnap.empty) {
        toast.error("You must register for the event before checking in")
        return
      }

      const registration = registrationSnap.docs[0]
      await updateDoc(doc(db, "registrations", registration.id), {
        checkedIn: true,
        checkedInAt: serverTimestamp(),
        checkedInAtISO: new Date().toISOString(),
      })

      setCheckedIn(true)
      setCheckedInAt(new Date().toISOString())
      toast.success("Successfully checked in to event")
    } catch (err) {
      console.error("Error checking in:", err)
      toast.error("Failed to check in")
    } finally {
      setCheckingIn(false)
    }
  }

  const handleTeamRegister = async (teamId) => {
    if (!currentUser) {
      toast.error("You must be logged in to register a team");
      return;
    }

    setRegistering(true);
    const toastId = toast.loading("Registering team...");

    try {
      // Get team size
      const teamQuery = query(
        collection(db, "teamMembers"),
        where("teamId", "==", teamId)
      );
      const teamSnap = await getDocs(teamQuery);
      const teamSize = teamSnap.size;

      // Check if team size is within event's limit
      if (event.maxTeamSize && teamSize > event.maxTeamSize) {
        toast.error(`This event only allows teams with ${event.maxTeamSize} or fewer members. Your team has ${teamSize} members.`, { id: toastId });
        setRegistering(false);
        return;
      }

      // Check if team is already registered
      const registrationQuery = query(
        collection(db, "eventTeamRegistrations"),
        where("eventId", "==", id),
        where("teamId", "==", teamId)
      );
      const registrationSnap = await getDocs(registrationQuery);
      if (!registrationSnap.empty) {
        toast.error("This team is already registered for this event", { id: toastId });
        setRegistering(false);
        return;
      }

      // Check if any member of this team is also a member of another team registered for this event
      const allTeamRegsQ = query(collection(db, "eventTeamRegistrations"), where("eventId", "==", id));
      const allTeamRegsSnap = await getDocs(allTeamRegsQ);
      const allRegisteredTeamIds = allTeamRegsSnap.docs.map(d => d.data().teamId);
      if (allRegisteredTeamIds.length > 0) {
        // Get all members of all registered teams (except this team)
        const otherTeamIds = allRegisteredTeamIds.filter(tid => tid !== teamId);
        if (otherTeamIds.length > 0) {
          const otherMembersQ = query(collection(db, "teamMembers"), where("teamId", "in", otherTeamIds));
          const otherMembersSnap = await getDocs(otherMembersQ);
          const otherMemberUserIds = otherMembersSnap.docs.map(d => d.data().userId);
          // Get all members of this team
          const thisTeamMembersQ = query(collection(db, "teamMembers"), where("teamId", "==", teamId));
          const thisTeamMembersSnap = await getDocs(thisTeamMembersQ);
          const thisTeamUserIds = thisTeamMembersSnap.docs.map(d => d.data().userId);
          // Check for intersection
          const overlap = thisTeamUserIds.some(uid => otherMemberUserIds.includes(uid));
          if (overlap) {
            toast.error("A member of this team is already registered in another team for this event.", { id: toastId });
            setRegistering(false);
            return;
          }
        }
      }

      // Register the team
      const docRef = await addDoc(collection(db, "eventTeamRegistrations"), {
        eventId: id,
        teamId,
        registeredBy: currentUser.uid,
        teamSize,
        registeredAt: serverTimestamp(),
      });

      // Immediately update teamRegistrations state so UI updates without refresh
      setTeamRegistrations(prev => [
        ...prev,
        {
          id: docRef.id,
          eventId: id,
          teamId,
          registeredBy: currentUser.uid,
          teamSize,
          registeredAt: new Date(),
        }
      ]);

      toast.success("Team successfully registered for event", { id: toastId });
    } catch (err) {
      console.error("Error registering team:", err);
      toast.error("Failed to register team: " + err.message, { id: toastId });
    }
    setRegistering(false);
  };

  const handleTeamCheckIn = async () => {
    if (!currentUser) {
      toast.error("You must be logged in to check in");
      console.log("Check-in failed: no currentUser");
      return;
    }
    setCheckingInTeam(true);
    try {
      // Find the user's team registered for this event
      let foundTeamId = null;
      for (const team of userTeams) {
        const isTeamReg = teamRegistrations.some(reg => reg.teamId === team.id);
        if (isTeamReg) {
          foundTeamId = team.id;
          break;
        }
      }
      if (!foundTeamId) {
        toast.error("No registered team found for check-in");
        console.log("Check-in failed: no registered team found", { userTeams, teamRegistrations });
        return;
      }
      // Find the registration doc for this team and event
      const regDocSnap = teamRegistrations.find(reg => reg.teamId === foundTeamId);
      if (!regDocSnap) {
        toast.error("No registration found for your team");
        console.log("Check-in failed: no registration doc found", { foundTeamId, teamRegistrations });
        return;
      }
      // Update checkedInMembers array in eventTeamRegistrations
      const regRef = doc(db, "eventTeamRegistrations", regDocSnap.id);
      const checkedInAtISO = new Date().toISOString();
      const checkedInMember = { userId: currentUser.uid, checkedInAtISO };
      // Get current checkedInMembers
      let checkedInMembers = Array.isArray(regDocSnap.checkedInMembers) ? regDocSnap.checkedInMembers : [];
      // Prevent duplicate check-in
      if (checkedInMembers.some(m => m.userId === currentUser.uid)) {
        toast.success("Already checked in");
        setTeamCheckedIn(true);
        setTeamCheckedInAt(checkedInAtISO);
        setCheckingInTeam(false);
        console.log("Check-in skipped: already checked in");
        return;
      }
      checkedInMembers = [...checkedInMembers, checkedInMember];
      await updateDoc(regRef, { checkedInMembers });
      // Update teamRegistrations state so UI updates immediately
      setTeamRegistrations(prev => prev.map(reg =>
        reg.id === regDocSnap.id
          ? { ...reg, checkedInMembers }
          : reg
      ));
      setTeamCheckedIn(true);
      setTeamCheckedInAt(checkedInAtISO);
      toast.success("Checked in as team member!");
      console.log("Check-in success");
    } catch (err) {
      console.error("Error checking in as team member:", err);
      toast.error("Failed to check in as team member");
    } finally {
      setCheckingInTeam(false);
    }
  };


  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  if (loading) return <div className="p-6">Loading event...</div>
  if (error) return <div className="p-6 text-red-500">{error}</div>
  if (!event) return null

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      <div className="max-w-4xl mx-auto p-6">
        {/* Back button */}
        <Link
          to="/events"
          className="inline-flex items-center text-blue-600 hover:text-blue-700 mb-6"
        >
          <svg
            className="w-5 h-5 mr-2"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
          Back to Events
        </Link>

        {/* Main content card */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          {/* Event banner/image */}
          {event.posterUrl ? (
            <img
              src={event.posterUrl}
              alt={event.title}
              className="w-full h-64 object-cover"
            />
          ) : (
            <div className="w-full h-64 bg-gradient-to-r from-blue-500 to-blue-600 flex items-center justify-center">
              <h1 className="text-4xl font-bold text-white">{event.title}</h1>
            </div>
          )}

          {/* Content grid */}
          <div className="grid md:grid-cols-3 gap-8 p-8">
            {/* Left column - Event details */}
            <div className="md:col-span-2 space-y-6">
                <div>
                  <h1 className="text-3xl font-bold text-gray-900 mb-2">
                    {event.title}
                  </h1>
                  <div className="flex flex-wrap gap-2 mb-4">
                    <span className="badge bg-blue-100 text-blue-800 border-blue-200">
                      {event.category || "General"}
                    </span>
                    <span className="badge bg-purple-100 text-purple-800 border-purple-200">
                      {event.mode}
                    </span>
                    {event.verified && (
                      <span className="badge bg-green-100 text-green-800 border-green-200">
                        Verified
                      </span>
                    )}
                  </div>
                </div>

                {/* Event Description Section */}
                <div className="bg-gray-50 rounded-lg p-6 my-6">
                  <h2 className="text-xl font-semibold text-gray-900 mb-4">About This Event</h2>
                  
                  {/* Summary Section */}
                  {event.summary && (
                    <div className="mb-6">
                      <h3 className="font-semibold text-gray-800 mb-2">Summary</h3>
                      <p className="text-gray-600 whitespace-pre-wrap leading-relaxed">
                        {event.summary}
                      </p>
                    </div>
                  )}

                  {/* Description Section */}
                  {event.description && (
                    <div className="prose max-w-none">
                      <h3 className="font-semibold text-gray-800 mb-2">Description</h3>
                      <p className="text-gray-600 whitespace-pre-wrap leading-relaxed">
                        {event.description}
                      </p>
                    </div>
                  )}

                  {/* Agenda Section */}
                  {event.agenda && (
                    <div className="mt-6">
                      <h3 className="font-semibold text-gray-800 mb-2">Event Agenda</h3>
                      <p className="text-gray-600 whitespace-pre-wrap leading-relaxed">
                        {event.agenda}
                      </p>
                    </div>
                  )}

                  {/* Requirements Section */}
                  {event.requirements && (
                    <div className="mt-6">
                      <h3 className="font-semibold text-gray-800 mb-2">Requirements</h3>
                      <p className="text-gray-600 whitespace-pre-wrap leading-relaxed">
                        {event.requirements}
                      </p>
                    </div>
                  )}
                </div>              {/* Time and Location */}
              <div className="space-y-4">
                <div className="flex items-start space-x-3">
                  <svg
                    className="w-6 h-6 text-gray-500 mt-1"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                  <div>
                    <p className="font-semibold text-gray-900">Date & Time</p>
                    <p className="text-gray-600">
                      {new Date(
                        event.start?.seconds
                          ? event.start.seconds * 1000
                          : event.start
                      ).toLocaleString()}
                    </p>
                    <p className="text-gray-600">
                      to{" "}
                      {new Date(
                        event.end?.seconds
                          ? event.end.seconds * 1000
                          : event.end
                      ).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <svg
                    className="w-6 h-6 text-gray-500 mt-1"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  <div>
                    <p className="font-semibold text-gray-900">Venue</p>
                    <p className="text-gray-600">
                      {event.location?.name || "Online"}
                    </p>
                    {event.location?.address && (
                      <p className="text-gray-500 text-sm">
                        {event.location.address}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-8">
                {!currentUser || (!isRegistered && !currentUser) ? (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <p className="text-yellow-800">Please login to register for this event.</p>
                    <Link to="/login" className="text-blue-600 hover:text-blue-700 font-medium mt-2 inline-block">
                      Login now →
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Registration Section */}
                    <div className="bg-blue-50 border border-blue-100 rounded-lg p-4">
                      <h3 className="font-semibold text-blue-900 mb-2">Event Registration</h3>
                      {isRegistered ? (
                        <div>
                          <div className="flex items-center gap-2 text-green-700 mb-3">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                            </svg>
                            <span className="font-medium">You're registered for this event!</span>
                          </div>
                          {!checkedIn && (
                            <p className="text-sm text-blue-600 mb-3">
                              You can check in when you arrive at the event.
                            </p>
                          )}
                        </div>
                      ) : !isTeamRegistered ? (
                        <button
                          onClick={handleRegister}
                          disabled={registering}
                          className="w-full sm:w-auto px-6 py-2.5 rounded-lg font-medium transition bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {registering ? "Processing..." : "Register as Individual"}
                        </button>
                      ) : null}

                      {/* Register as Team Option (if criteria met) */}
                      {!isRegistered && event?.maxTeamSize > 0 && userTeams.length > 0 && !isTeamRegistered && (
                        <div className="mt-6 p-4 border rounded-lg bg-gray-50">
                          <h3 className="text-lg font-semibold mb-2">Register as Team</h3>
                          <p className="text-sm text-gray-600 mb-4">
                            Only team creators can register their team. Team must not exceed the member limit.
                          </p>
                          <div className="space-y-3">
                            {userTeams
                              .filter(team => (team.members?.length || 0) <= event.maxTeamSize)
                              .map(team => {
                                const teamSize = team.members?.length || 0;
                                const isTeamRegistered = teamRegistrations.some(reg => reg.teamId === team.id);
                                const isSizeValid = teamSize > 1 && teamSize <= event.maxTeamSize;
                                return (
                                  <div key={team.id} className="p-4 rounded-lg border border-gray-200">
                                    <div className="flex items-center justify-between mb-2">
                                      <div>
                                        <h4 className="font-medium">{team.name}</h4>
                                        <p className="text-sm text-gray-600">
                                          {teamSize} {teamSize === 1 ? 'member' : 'members'}
                                        </p>
                                      </div>
                                      {isTeamRegistered ? (
                                        <span className="text-green-600 text-sm font-medium">Registered</span>
                                      ) : !isSizeValid ? (
                                        <span className="text-red-600 text-sm">
                                          {teamSize > event.maxTeamSize ? 'Team too large' : 'Need at least 2 members'}
                                        </span>
                                      ) : (
                                        <button
                                          onClick={() => handleTeamRegister(team.id)}
                                          disabled={registering}
                                          className="btn-primary btn-sm"
                                        >
                                          Register as Team
                                        </button>
                                      )}
                                    </div>
                                    {/* Team Members List */}
                                    <div className="mt-2">
                                      <p className="text-sm font-medium mb-1">Team Members:</p>
                                      <div className="grid grid-cols-2 gap-2">
                                        {team.members?.map((memberId, idx) => (
                                          <span key={idx} className="text-sm text-gray-600">
                                            {memberId === currentUser.uid ? 'You' : team.memberEmails?.[idx] || memberId}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Team Registrations Section for Organizers/Admins - Removed as per request */}

                    {/* Check-in Section for Individual or Team Registration */}
                    {(isRegistered || isTeamRegistered) && (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <h3 className="font-semibold text-gray-900 mb-2">Event Check-in</h3>
                        {/* Individual check-in */}
                        {isRegistered && (
                          checkedIn ? (
                            <div className="flex items-center gap-2 text-green-700">
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                              </svg>
                              <span>Checked in successfully!</span>
                            </div>
                          ) : (
                            <>
                              {new Date() >= new Date(event.start?.seconds ? event.start.seconds * 1000 : event.start) ? (
                                <button
                                  onClick={handleCheckIn}
                                  disabled={checkingIn}
                                  className="w-full sm:w-auto px-6 py-2.5 rounded-lg font-medium transition bg-gray-600 text-white hover:bg-gray-700 disabled:opacity-50"
                                >
                                  {checkingIn ? "Processing..." : "Check In"}
                                </button>
                              ) : (
                                <p className="text-sm text-gray-600">
                                  Check-in will be available when the event starts
                                </p>
                              )}
                            </>
                          )
                        )}
                        {/* Team check-in */}
                        {isTeamRegistered && !isRegistered && (
                          teamCheckedIn ? (
                            <div className="flex items-center gap-2 text-green-700">
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                              </svg>
                              <span>Checked in successfully as team member!</span>
                            </div>
                          ) : (
                            <>
                              {new Date() >= new Date(event.start?.seconds ? event.start.seconds * 1000 : event.start) ? (
                                <button
                                  onClick={handleTeamCheckIn}
                                  disabled={checkingInTeam}
                                  className="w-full sm:w-auto px-6 py-2.5 rounded-lg font-medium transition bg-gray-600 text-white hover:bg-gray-700 disabled:opacity-50"
                                >
                                  {checkingInTeam ? "Processing..." : "Check In as Team Member"}
                                </button>
                              ) : (
                                <p className="text-sm text-gray-600">
                                  Check-in will be available when the event starts
                                </p>
                              )}
                            </>
                          )
                        )}
                        {/* Check-in time display */}
                        {isRegistered && checkedIn && checkedInAt && (
                          <p className="text-sm text-green-700 mt-2">
                            Checked in at: {new Date(checkedInAt).toLocaleString()}
                          </p>
                        )}
                        {isTeamRegistered && !isRegistered && teamCheckedIn && teamCheckedInAt && (
                          <p className="text-sm text-green-700 mt-2">
                            Checked in at: {new Date(teamCheckedInAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right column - Feedback Button */}
            <div className="bg-gray-50 p-6 rounded-xl">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Event Feedback
              </h3>
              {/* Show feedback button for checked-in users (individual or team) */}
              {(checkedIn || teamCheckedIn) && !feedbackSubmitted ? (
                <div className="flex flex-col items-center">
                  <button
                    className="px-6 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition mb-2"
                    onClick={() => setShowFeedbackForm(true)}
                  >
                    Give Feedback
                  </button>
                  {showFeedbackForm && (
                    <div className="w-full mt-4">
                      <h4 className="font-semibold mb-2">We value your feedback!</h4>
                      <EventFeedbackForm eventId={event.id} userId={currentUser?.uid} onSubmitted={() => { setFeedbackSubmitted(true); setShowFeedbackForm(false); }} />
                    </div>
                  )}
                </div>
              ) : (checkedIn && checkedInAt) || (teamCheckedIn && teamCheckedInAt) ? (
                <div className="mt-4 p-3 bg-green-50 rounded-lg">
                  <p className="text-sm text-green-700">
                    ✓ Checked in at: {new Date(checkedInAt || teamCheckedInAt).toLocaleString()}
                  </p>
                </div>
              ) : null}
              {feedbackSubmitted && (
                <div className="mt-4 p-3 bg-blue-50 rounded-lg text-blue-700">Thank you for your feedback!</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
