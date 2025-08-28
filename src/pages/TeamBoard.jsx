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
  const [pendingRequests, setPendingRequests] = useState([]);
  const [members, setMembers] = useState([]);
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
  }, [search, filterSkill, filterCollege, filterYear, currentUser]);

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
      return;
    }

    const memberQuery = query(
      collection(db, "teamMembers"),
      where("teamId", "==", selectedTeam)
    );

    const unsubscribeMembers = onSnapshot(
      memberQuery,
      (snapshot) => {
        const memberList = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setMembers(memberList);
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
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl md:text-3xl font-bold mb-2">Team Board</h1>
      <p className="text-gray-600 text-sm mb-4">Manage your teams and members</p>
      {/* Advanced Filters */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center gap-4 flex-wrap">
        <input
          type="text"
          className="input max-w-xs"
          placeholder="Search by team name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <input
          type="text"
          className="input max-w-xs"
          placeholder="Filter by skill (e.g. React)"
          value={filterSkill}
          onChange={e => setFilterSkill(e.target.value)}
        />
        <input
          type="text"
          className="input max-w-xs"
          placeholder="Filter by college"
          value={filterCollege}
          onChange={e => setFilterCollege(e.target.value)}
        />
        <input
          type="number"
          className="input max-w-xs"
          placeholder="Year (e.g. 2)"
          value={filterYear}
          onChange={e => setFilterYear(e.target.value)}
        />
        <button
          className="btn-secondary px-3 py-1 rounded"
          onClick={() => { setSearch(""); setFilterSkill(""); setFilterCollege(""); setFilterYear(""); }}
          disabled={!search && !filterSkill && !filterCollege && !filterYear}
        >
          Reset
        </button>
      </div>
      <div className="grid md:grid-cols-2 gap-8">
        {/* Left column - Teams */}
        <div className="space-y-6">
          {/* Create Team Form */}
          <div className="card-p">
            <h2 className="text-lg font-semibold mb-4">Create New Team</h2>
            <form onSubmit={createTeam} className="space-y-4">
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Team name"
                className="input w-full"
                required
              />
              <textarea
                value={teamDescription}
                onChange={(e) => setTeamDescription(e.target.value)}
                placeholder="Team description"
                className="input w-full h-24"
              />
              <input
                type="text"
                value={teamSkills}
                onChange={e => setTeamSkills(e.target.value)}
                placeholder="Required skills (comma separated, e.g. React, Node)"
                className="input w-full"
              />
              <input
                type="text"
                value={teamCollege}
                onChange={e => setTeamCollege(e.target.value)}
                placeholder="College (e.g. IIT Delhi)"
                className="input w-full"
              />
              <input
                type="number"
                value={teamYear}
                onChange={e => setTeamYear(e.target.value)}
                placeholder="Year (e.g. 2)"
                className="input w-full"
              />
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="visibility"
                    value="public"
                    defaultChecked
                    onChange={e => setTeamVisibility(e.target.value)}
                    className="form-radio"
                  />
                  <span className="text-sm">Public</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="visibility"
                    value="private"
                    onChange={e => setTeamVisibility(e.target.value)}
                    className="form-radio"
                  />
                  <span className="text-sm">Private</span>
                </label>
              </div>
              <button type="submit" className="btn-primary w-full">
                Create Team
              </button>
            </form>
          </div>
          {/* Joined Teams */}
          <div className="card-p">
            <h2 className="text-lg font-semibold mb-3">Teams You Have Joined</h2>
            {loading ? (
              <p className="text-gray-500">Loading...</p>
            ) : joinedTeams.length === 0 ? (
              <p className="text-gray-500">You have not joined any teams yet.</p>
            ) : (
              <ul>
                {joinedTeams.map((team) => (
                  <li key={team.id} className="mb-2 flex items-center justify-between">
                    <span>{team.name}</span>
                    {team.createdBy === currentUser.uid && (
                      <button
                        className="btn-danger btn-xs ml-2"
                        title="Delete Team"
                        onClick={e => { e.stopPropagation(); deleteTeam(team.id); }}
                      >
                        Delete
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Pending Join Requests */}
          <div className="card-p">
            <h2 className="text-lg font-semibold mb-3">Pending Join Requests</h2>
            {pendingRequests.length === 0 ? (
              <p className="text-gray-500">No pending requests.</p>
            ) : (
              <div className="space-y-2">
                {pendingRequests.map((req) => {
                  const team = teams.find((t) => t.id === req.teamId);
                  return (
                    <div key={req.id} className="p-3 rounded border bg-yellow-50">
                      <div className="font-medium">{team ? team.name : "Team"}</div>
                      <div className="text-xs text-gray-600">Status: {req.status}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Teams List */}
          <div className="card-p">
            <h2 className="text-lg font-semibold mb-3">All Teams</h2>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search teams by name..."
              className="input w-full mb-3"
            />
            {teams.length === 0 ? (
              <p className="text-gray-500">No teams found</p>
            ) : (
              <div className="space-y-2">
                {teams.map((team) => {
                  let status = null;
                  if (Array.isArray(team.members) && currentUser && team.members.includes(currentUser.uid)) {
                    status = <span className="text-green-600 text-xs font-semibold">Member</span>;
                  } else if (pendingRequests.some((r) => r.teamId === team.id)) {
                    status = <span className="text-yellow-600 text-xs font-semibold">Requested</span>;
                  } else if (team.visibility === "public") {
                    status = (
                      <button
                        className="btn-primary btn-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          requestToJoin(team.id);
                        }}
                      >
                        Request to Join
                      </button>
                    );
                  } else {
                    status = <span className="text-gray-400 text-xs">Private</span>;
                  }
                  return (
                    <div
                      key={team.id}
                      className={`p-3 rounded border cursor-pointer transition ${
                        selectedTeam === team.id ? "bg-blue-50 border-blue-200" : "bg-gray-50 border-gray-200"
                      }`}
                      onClick={() => setSelectedTeam(team.id)}
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-medium">{team.name}</h3>
                        <span className={`text-xs px-2 py-1 rounded ${
                          team.visibility === "private" 
                            ? "bg-gray-100 text-gray-600" 
                            : "bg-green-100 text-green-600"
                        }`}>
                          {team.visibility}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">{team.description}</p>
                      <div className="flex gap-2 mt-2">{status}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right column - Members & Requests */}
        <div className="space-y-6">
          {/* Invite Form */}
          {selectedTeam && (
            <div className="card-p">
              <h2 className="text-lg font-semibold mb-4">Invite Members</h2>
              <form onSubmit={addMember} className="flex gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter email address"
                  className="input flex-1"
                  required
                />
                <button type="submit" className="btn-primary">
                  Invite
                </button>
              </form>
            </div>
          )}

          {/* Members List */}
          <div className="card-p">
            <h2 className="text-lg font-semibold mb-3">Team Members</h2>
            {loading ? (
              <div className="text-gray-500">Loading...</div>
            ) : members.length === 0 ? (
              <div className="text-gray-500">No members yet</div>
            ) : (
              <ul className="space-y-2">
                {members.map((member) => (
                  <li key={member.id} className="p-3 rounded bg-gray-50 flex items-center justify-between">
                    <div>
                      <span className="text-sm font-medium">{member.email || member.userId}</span>
                      <span className="text-xs text-gray-500 ml-2">{member.status}</span>
                    </div>
                    <button onClick={() => removeMember(member.id)} className="text-red-600 text-sm hover:text-red-700">
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Join Requests (for team creator) */}
          {selectedTeam && joinRequests.length > 0 && (
            <div className="card-p">
              <h2 className="text-lg font-semibold mb-3">Join Requests</h2>
              <ul className="space-y-2">
                {joinRequests.map((req) => (
                  <li key={req.id} className="p-4 rounded bg-yellow-50 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium">{req.fullName}</h4>
                        <span className="text-sm text-gray-600">{req.email}</span>
                      </div>
                      <span className="text-xs bg-yellow-200 px-2 py-1 rounded">{req.status}</span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-gray-600">Phone: {req.phone || 'Not provided'}</p>
                        <p className="text-gray-600">College: {req.college?.name || 'Not provided'}</p>
                        <p className="text-gray-600">Department: {req.college?.department || 'Not provided'}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Gender: {req.gender}</p>
                        <p className="text-gray-600">Date of Birth: {req.dateOfBirth ? new Date(req.dateOfBirth).toLocaleDateString() : 'Not provided'}</p>
                      </div>
                    </div>

                    {req.skills?.length > 0 && (
                      <div className="mt-2">
                        <p className="text-sm font-medium mb-1">Skills:</p>
                        <div className="flex flex-wrap gap-1">
                          {req.skills.map((skill, idx) => (
                            <span key={idx} className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 mt-3">
                      <button
                        onClick={() => approveJoinRequest(req.id, req.userId, req.teamId)}
                        className="btn-primary btn-sm"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => rejectJoinRequest(req.id)}
                        className="btn-danger btn-sm"
                      >
                        Reject
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
