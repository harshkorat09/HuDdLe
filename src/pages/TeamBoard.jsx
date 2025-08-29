// Teams.jsx
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  collection,
  addDoc,
  query,
  where,
  serverTimestamp,
  deleteDoc,
  doc,
  onSnapshot,
  updateDoc,
  getDocs,
  getDoc,
  arrayUnion,
  writeBatch,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { db, auth } from "../firebase"; // adjust path if needed
import { toast } from "react-hot-toast";
import { useAuth } from "../contexts/AuthContext";

export default function Teams() {
  const { userRole } = useAuth();
  const [teams, setTeams] = useState([]);
  const [joinedTeams, setJoinedTeams] = useState([]);
  const [createdTeams, setCreatedTeams] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [members, setMembers] = useState([]);
  const [memberUserInfo, setMemberUserInfo] = useState({});
  const [email, setEmail] = useState("");
  const [teamName, setTeamName] = useState("");
  // Delete Team (only by creator)
  async function deleteTeam(teamId) {
    if (!currentUser) return toast.error("Not authenticated");
    const team = teams.find((t) => t.id === teamId);
    if (!team || team.createdBy !== currentUser.uid) return toast.error("Only the team creator can delete this team.");
    if (!window.confirm("Are you sure you want to delete this team? This cannot be undone.")) return;
    const toastId = toast.loading("Deleting team...");
    try {
      // Delete all teamMembers
      const membersSnap = await getDocs(query(collection(db, "teamMembers"), where("teamId", "==", teamId)));
      for (const docu of membersSnap.docs) {
        await deleteDoc(doc(db, "teamMembers", docu.id));
      }
      // Delete all join requests
      const reqSnap = await getDocs(query(collection(db, "teamJoinRequests"), where("teamId", "==", teamId)));
      for (const docu of reqSnap.docs) {
        await deleteDoc(doc(db, "teamJoinRequests", docu.id));
      }
      // Delete the team itself
      await deleteDoc(doc(db, "teams", teamId));
      toast.success("Team deleted!", { id: toastId });
      if (selectedTeam === teamId) setSelectedTeam(null);
    } catch (err) {
      console.error("deleteTeam error:", err);
      toast.error("Failed to delete team: " + (err.message || err), { id: toastId });
    }
  }
  const [teamDescription, setTeamDescription] = useState("");
  const [teamSkills, setTeamSkills] = useState(""); // comma-separated
  const [teamCollege, setTeamCollege] = useState("");
  const [teamYear, setTeamYear] = useState("");
  const [teamVisibility, setTeamVisibility] = useState("public");
  const [loading, setLoading] = useState(true);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [search, setSearch] = useState("");
  const [filterSkill, setFilterSkill] = useState("");
  const [filterCollege, setFilterCollege] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [joinRequests, setJoinRequests] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);

  const navigate = useNavigate();

  // Auth listener to avoid redirecting while firebase initializes
  useEffect(() => {
    setLoading(true);
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (!user) {
        // do not navigate immediately - show toast and redirect after small delay to allow UI to react
        toast.error("Please login to access teams");
        navigate("/login");
      }
      setLoading(false);
    });

    return () => unsubAuth();
  }, [navigate]);

  // Listen to teams (with search and advanced filters)
  useEffect(() => {
    if (!currentUser) {
      setTeams([]);
      setJoinedTeams([]);
      return;
    }

    setLoading(true);
    // Create query to get all teams
    const teamQuery = query(collection(db, "teams"));
    
    const unsubscribeTeams = onSnapshot(
      teamQuery,
      (snapshot) => {
        let teamList = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        
        // Filter out private teams that user didn't create (unless admin)
        teamList = teamList.filter(team => 
          team.visibility === "public" || 
          team.createdBy === currentUser.uid ||
          userRole === "admin"
        );

        // Teams created by current user
        setCreatedTeams(teamList.filter(t => t.createdBy === currentUser.uid));

        // Filter by search
        if (search.trim()) {
          teamList = teamList.filter((t) =>
            (t.name || "").toLowerCase().includes(search.toLowerCase())
          );
        }
        // Filter by skill
        if (filterSkill.trim()) {
          teamList = teamList.filter((t) =>
            (t.skills || []).some((s) =>
              s.toLowerCase().includes(filterSkill.toLowerCase())
            )
          );
        }
        // Filter by college
        if (filterCollege.trim()) {
          teamList = teamList.filter((t) =>
            (t.college || "").toLowerCase().includes(filterCollege.toLowerCase())
          );
        }
        // Filter by year
        if (filterYear.trim()) {
          teamList = teamList.filter((t) =>
            (t.year || "").toString() === filterYear
          );
        }

        setTeams(teamList);

        // Set joined teams for current user (based on teams.members array)
        setJoinedTeams(
          teamList.filter(
            (t) => Array.isArray(t.members) && t.members.includes(currentUser.uid)
          )
        );

        setLoading(false);
      },
      (err) => {
        console.error("teams onSnapshot error:", err);
        toast.error("Failed to load teams: " + (err.message || err));
        setLoading(false);
      }
    );

    return () => unsubscribeTeams();
  }, [search, filterSkill, filterCollege, filterYear, currentUser, userRole]);

  // Listen to pending join requests for current user
  useEffect(() => {
    if (!currentUser) return;
    const q = query(
      collection(db, "teamJoinRequests"),
      where("userId", "==", currentUser.uid),
      where("status", "==", "pending")
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setPendingRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => {
        console.error("pending requests onSnapshot error:", err);
      }
    );
    return () => unsub();
  }, [currentUser]);

  // Listen to Members of Selected Team only
  useEffect(() => {
    if (!selectedTeam) {
      setMembers([]);
      setMemberUserInfo({});
      return;
    }

    const memberQuery = query(
      collection(db, "teamMembers"),
      where("teamId", "==", selectedTeam)
    );

    const unsubscribeMembers = onSnapshot(
      memberQuery,
      async (snapshot) => {
        const memberList = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setMembers(memberList);
        // Fetch user info for each member
        const userInfo = {};
        await Promise.all(memberList.map(async (member) => {
          if (member.userId) {
            try {
              const userDoc = await getDoc(doc(db, "users", member.userId));
              if (userDoc.exists()) {
                userInfo[member.userId] = userDoc.data();
              }
            } catch {}
          }
        }));
        setMemberUserInfo(userInfo);
      },
      (err) => {
        console.error("members onSnapshot error:", err);
        toast.error("Failed to load members");
      }
    );

    return () => unsubscribeMembers();
  }, [selectedTeam]);

  // Create Team (public by default)
  async function createTeam(e) {
    e.preventDefault();
    if (!teamName.trim()) return toast.warning("Please enter a team name");
    if (!currentUser) return toast.error("You must be logged in to create a team");

    const toastId = toast.loading("Creating team...");
    try {
      await addDoc(collection(db, "teams"), {
        name: teamName,
        description: teamDescription,
        skills: teamSkills.split(',').map(s => s.trim()).filter(Boolean),
        college: teamCollege.trim(),
        year: teamYear.trim(),
        createdBy: currentUser.uid,
        createdAt: serverTimestamp(),
        members: [currentUser.uid],
        visibility: teamVisibility,
      });

      setTeamName("");
      setTeamDescription("");
      setTeamSkills("");
      setTeamCollege("");
      setTeamYear("");
      toast.success("Team created successfully!", { id: toastId });
    } catch (err) {
      console.error("createTeam error:", err);
      toast.error("Failed to create team: " + (err.message || err), { id: toastId });
    }
  }

  // Request to Join Team
  async function requestToJoin(teamId) {
    if (!currentUser) return toast.error("Please login to request to join");
    const toastId = toast.loading("Requesting to join team...");
    try {
      // Check if already requested
      const q = query(
        collection(db, "teamJoinRequests"),
        where("teamId", "==", teamId),
        where("userId", "==", currentUser.uid)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        toast.dismiss(toastId);
        return toast("Already requested to join this team.");
      }

      // Optionally, check if already a member
      const team = teams.find((t) => t.id === teamId);
      if (team && Array.isArray(team.members) && team.members.includes(currentUser.uid)) {
        toast.dismiss(toastId);
        return toast("You are already a member of this team.");
      }

      // Get user details from users collection
      const userDoc = await getDoc(doc(db, "users", currentUser.uid));
      const userData = userDoc.data();

      await addDoc(collection(db, "teamJoinRequests"), {
        teamId,
        userId: currentUser.uid,
        email: currentUser.email || "",
        fullName: userData.fullName || "",
        phone: userData.phone || "",
        college: userData.college || {},
        dateOfBirth: userData.dateOfBirth || null,
        gender: userData.gender || "",
        skills: userData.skills || [],
        status: "pending",
        requestedAt: serverTimestamp(),
      });

      toast.success("Join request sent!", { id: toastId });
    } catch (err) {
      console.error("requestToJoin error:", err);
      toast.error("Failed to send join request: " + (err.message || err), { id: toastId });
    }
  }

  // Approve Join Request (for team creator)
  async function approveJoinRequest(requestId, userId, teamId) {
    if (!currentUser) return toast.error("Not authenticated");
    const toastId = toast.loading("Approving join request...");
    try {
      const batch = writeBatch(db);

      // Update teams document members using arrayUnion
      const teamRef = doc(db, "teams", teamId);
      batch.update(teamRef, {
        members: arrayUnion(userId),
      });

      // Mark the join request as approved
      const reqRef = doc(db, "teamJoinRequests", requestId);
      batch.update(reqRef, { status: "approved" });

      // Optionally, add to teamMembers collection as a record
      const memberDocRef = doc(collection(db, "teamMembers")); // new doc ref
      batch.set(memberDocRef, {
        teamId,
        userId,
        email: "", // optional: fill if you want
        role: "member",
        status: "active",
        invitedBy: currentUser.uid,
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      toast.success("Member added!", { id: toastId });
    } catch (err) {
      console.error("approveJoinRequest error:", err);
      toast.error("Failed to approve request: " + (err.message || err), { id: toastId });
    }
  }

  // Fetch join requests for selected team (if current user is creator)
  useEffect(() => {
    if (!selectedTeam || !currentUser) {
      setJoinRequests([]);
      return;
    }

    const team = teams.find((t) => t.id === selectedTeam);
    if (!team || team.createdBy !== currentUser.uid) {
      setJoinRequests([]);
      return;
    }

    const q = query(
      collection(db, "teamJoinRequests"),
      where("teamId", "==", selectedTeam),
      where("status", "==", "pending")
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setJoinRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => {
        console.error("joinRequests onSnapshot error:", err);
      }
    );
    return () => unsub();
  }, [selectedTeam, teams, currentUser]);

  // Check if team has reached member limit
  async function checkTeamSize(teamId) {
    const memberQuery = query(
      collection(db, "teamMembers"),
      where("teamId", "==", teamId)
    );
    const snapshot = await getDocs(memberQuery);
    return snapshot.size;
  }

  // Add Member (invite by email)
  async function addMember(e) {
    e.preventDefault();
    if (!email.trim()) return toast.warning("Please enter an email address");
    if (!selectedTeam) return toast.warning("Please select a team first");
    if (!currentUser) return toast.error("Not authenticated");

    const toastId = toast.loading("Inviting member...");
    try {
      await addDoc(collection(db, "teamMembers"), {
        email: email.trim(),
        teamId: selectedTeam,
        invitedBy: currentUser.uid,
        role: "member",
        status: "pending",
        createdAt: serverTimestamp(),
      });

      setEmail("");
      toast.success("Member invited successfully!", { id: toastId });
    } catch (err) {
      console.error("addMember error:", err);
      toast.error("Failed to invite member: " + (err.message || err), { id: toastId });
    }
  }

  // Remove Member
  async function removeMember(memberId) {
    if (!currentUser) return toast.error("Not authenticated");
    const toastId = toast.loading("Removing member...");
    try {
      await deleteDoc(doc(db, "teamMembers", memberId));
      toast.success("Member removed successfully!", { id: toastId });
    } catch (err) {
      console.error("removeMember error:", err);
      toast.error("Failed to remove member: " + (err.message || err), { id: toastId });
    }
  }

  // Reject Join Request
async function rejectJoinRequest(requestId) {
  if (!currentUser) return toast.error("Not authenticated");
  const toastId = toast.loading("Rejecting request...");
  try {
    const reqRef = doc(db, "teamJoinRequests", requestId);
    await updateDoc(reqRef, {
      status: "rejected",
      rejectedAt: serverTimestamp(),
      rejectedBy: currentUser.uid
    });
    toast.success("Request rejected", { id: toastId });
  } catch (err) {
    console.error("rejectJoinRequest error:", err);
    toast.error("Failed to reject request: " + (err.message || err), { id: toastId });
  }
}

  // UI
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold mb-2">Team Board</h1>
      <p className="text-gray-600 mb-6">Create, join, and manage your teams. Find teammates and collaborate easily.</p>

      {/* Create Team Section */}
      <div className="bg-white rounded-xl shadow p-6 mb-8">
        <h2 className="text-xl font-semibold mb-4">Create a New Team</h2>
        <form onSubmit={createTeam} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input type="text" value={teamName} onChange={e => setTeamName(e.target.value)} placeholder="Team name" className="input w-full" required />
          <input type="text" value={teamCollege} onChange={e => setTeamCollege(e.target.value)} placeholder="College (e.g. IIT Delhi)" className="input w-full" />
          <input type="text" value={teamSkills} onChange={e => setTeamSkills(e.target.value)} placeholder="Skills (comma separated)" className="input w-full" />
          <input type="number" value={teamYear} onChange={e => setTeamYear(e.target.value)} placeholder="Year (e.g. 2)" className="input w-full" />
          <textarea value={teamDescription} onChange={e => setTeamDescription(e.target.value)} placeholder="Team description" className="input w-full md:col-span-2" />
          <div className="flex items-center gap-4 md:col-span-2">
            <label className="flex items-center gap-2">
              <input type="radio" name="visibility" value="public" defaultChecked onChange={e => setTeamVisibility(e.target.value)} className="form-radio" />
              <span className="text-sm">Public</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="visibility" value="private" onChange={e => setTeamVisibility(e.target.value)} className="form-radio" />
              <span className="text-sm">Private</span>
            </label>
            <button type="submit" className="btn-primary ml-auto">Create Team</button>
          </div>
        </form>
      </div>

      {/* Teams Section */}
      <div className="grid md:grid-cols-2 gap-8">
        {/* All Teams List */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">All Teams</h2>
            <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search teams..." className="input w-48" />
          </div>
          <div className="space-y-4">
            {teams.length === 0 ? (
              <p className="text-gray-500">No teams found</p>
            ) : (
              teams.map(team => {
                let status = null;
                if (Array.isArray(team.members) && currentUser && team.members.includes(currentUser.uid)) {
                  status = <span className="text-green-600 text-xs font-semibold">Member</span>;
                } else if (pendingRequests.some(r => r.teamId === team.id)) {
                  status = <span className="text-yellow-600 text-xs font-semibold">Requested</span>;
                } else if (team.visibility === "public") {
                  status = <button className="btn-primary btn-xs" onClick={e => { e.stopPropagation(); requestToJoin(team.id); }}>Request to Join</button>;
                } else {
                  status = <span className="text-gray-400 text-xs">Private</span>;
                }
                return (
                  <div key={team.id} className={`rounded-xl border p-4 shadow-sm bg-gray-50 mb-2 cursor-pointer transition ${selectedTeam === team.id ? 'ring-2 ring-blue-300' : ''}`} onClick={() => setSelectedTeam(team.id)}>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-semibold text-lg">{team.name}</h3>
                      <span className={`text-xs px-2 py-1 rounded ${team.visibility === 'private' ? 'bg-gray-100 text-gray-600' : 'bg-green-100 text-green-600'}`}>{team.visibility}</span>
                    </div>
                    <div className="text-sm text-gray-600 mb-1">{team.college} {team.year && <span>• Year {team.year}</span>}</div>
                    <div className="text-xs text-gray-500 mb-1">{team.skills?.join(', ')}</div>
                    <div className="text-gray-700 mb-2">{team.description}</div>
                    <div className="flex gap-2">{status}</div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Team Details & Members */}
        <div>
          {selectedTeam ? (
            <div className="bg-white rounded-xl shadow p-6">
              <button className="text-xs text-blue-500 mb-2" onClick={() => setSelectedTeam(null)}>&larr; Back to all teams</button>
              <h2 className="text-lg font-semibold mb-2">Team Members</h2>
              {loading ? (
                <div className="text-gray-500">Loading...</div>
              ) : members.length === 0 ? (
                <div className="text-gray-500">No members yet</div>
              ) : (
                <ul className="space-y-2 mb-4">
                  {members.map(member => {
                    const user = member.userId ? memberUserInfo[member.userId] : null;
                    return (
                      <li key={member.id} className="p-2 rounded bg-gray-50 flex items-center justify-between">
                        <div>
                          <span className="text-sm font-medium">
                            {user ? (user.fullName || user.email) : (member.email || member.userId)}
                          </span>
                          {user && user.email && (
                            <span className="text-xs text-gray-500 ml-2">{user.email}</span>
                          )}
                        </div>
                        <span className="text-xs text-gray-500 ml-2">{member.status}</span>
                        {/* Only creator can remove others, member can leave */}
                        {selectedTeam && teams.find(t => t.id === selectedTeam)?.createdBy === currentUser?.uid ? (
                          member.userId !== currentUser.uid && (
                            <button onClick={() => removeMember(member.id)} className="text-red-600 text-xs hover:text-red-700">Remove</button>
                          )
                        ) : member.userId === currentUser?.uid ? (
                          <button onClick={async () => {
                            if (!window.confirm('Are you sure you want to leave this team?')) return;
                            await removeMember(member.id);
                          }} className="text-yellow-600 text-xs hover:text-yellow-700">Leave</button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
              {/* Invite Form */}
              <form onSubmit={addMember} className="flex gap-2 mb-4">
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Invite by email" className="input flex-1" required />
                <button type="submit" className="btn-primary">Invite</button>
              </form>
              {/* Join Requests (for team creator) */}
              {joinRequests.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-2">Join Requests</h3>
                  <ul className="space-y-2">
                    {joinRequests.map(req => (
                      <li key={req.id} className="p-3 rounded bg-yellow-50 flex flex-col md:flex-row md:items-center md:justify-between">
                        <div>
                          <span className="font-medium">{req.fullName}</span> <span className="text-xs text-gray-600">{req.email}</span>
                        </div>
                        <div className="flex gap-2 mt-2 md:mt-0">
                          <button onClick={() => approveJoinRequest(req.id, req.userId, req.teamId)} className="btn-primary btn-xs">Approve</button>
                          <button onClick={() => rejectJoinRequest(req.id)} className="btn-danger btn-xs">Reject</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow p-6 text-gray-500 text-center">Select a team to view members and details.</div>
          )}
        </div>
      </div>

      {/* Teams Created By Me */}
      <div className="bg-white rounded-xl shadow p-6 mt-8">
        <h2 className="text-lg font-semibold mb-4">Teams Created By Me</h2>
        {createdTeams.length === 0 ? (
          <p className="text-gray-500">You haven't created any teams yet.</p>
        ) : (
          <ul className="space-y-2">
            {createdTeams.map(team => (
              <li key={team.id} className="p-3 rounded bg-blue-50 flex flex-col md:flex-row md:items-center md:justify-between cursor-pointer" onClick={() => setSelectedTeam(team.id)}>
                <div>
                  <span className="font-medium">{team.name}</span>
                  <span className="text-xs text-gray-600 ml-2">{team.college}</span>
                </div>
                <span className="text-xs text-gray-500">Created {team.createdAt?.toDate ? team.createdAt.toDate().toLocaleDateString() : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Teams I Have Joined (not created) */}
      <div className="bg-white rounded-xl shadow p-6 mt-8">
        <h2 className="text-lg font-semibold mb-4">Teams I Have Joined</h2>
        {joinedTeams.filter(t => t.createdBy !== currentUser?.uid).length === 0 ? (
          <p className="text-gray-500">You haven't joined any teams yet.</p>
        ) : (
          <ul className="space-y-2">
            {joinedTeams.filter(t => t.createdBy !== currentUser?.uid).map(team => (
              <li key={team.id} className="p-3 rounded bg-green-50 flex flex-col md:flex-row md:items-center md:justify-between cursor-pointer" onClick={() => setSelectedTeam(team.id)}>
                <div>
                  <span className="font-medium">{team.name}</span>
                  <span className="text-xs text-gray-600 ml-2">{team.college}</span>
                </div>
                <span className="text-xs text-gray-500">Joined {team.createdAt?.toDate ? team.createdAt.toDate().toLocaleDateString() : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
