import { useAuth } from '../contexts/AuthContext';
import { useEffect, useState } from 'react';
import { db, auth } from '../firebase';
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  updateDoc
} from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { EmailAuthProvider, reauthenticateWithCredential, verifyBeforeUpdateEmail } from 'firebase/auth';

export default function UserDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  // 🔧 State declarations
  const [profile, setProfile] = useState(null);
  const [events, setEvents] = useState([]);
  const [teams, setTeams] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editGender, setEditGender] = useState('');
  const [editDob, setEditDob] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [savingBasics, setSavingBasics] = useState(false);
  const [sendingEmailReq, setSendingEmailReq] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  // 📝 Save profile name change
  async function handleProfileSave() {
    if (!user) return;
    try {
      const [firstName, ...lastNameParts] = editName.trim().split(' ');
      const lastName = lastNameParts.join(' ');
      const fullName = editName.trim();

      await updateDoc(doc(db, 'users', user.uid), { 
        firstName, 
        lastName,
        fullName,
        phone: editPhone || null,
        gender: editGender || null,
        dateOfBirth: editDob || null
      });
      
      setProfile(prev => ({ 
        ...prev, 
        firstName,
        lastName,
        fullName,
        phone: editPhone || null,
        gender: editGender || null,
        dateOfBirth: editDob || null
      }));
      setEditMode(false);
    } catch (err) {
      alert('Failed to update profile.');
    }
  }

  // 📦 Fetch all dashboard data
  useEffect(() => {
    async function fetchAll() {
      if (!user) {
        navigate('/login');
        return;
      }
      try {
        // Profile
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const data = userSnap.data();
          setProfile(data);
          setEditName(((data.firstName || '') + ' ' + (data.lastName || '')).trim());
          setEditPhone(data.phone || '');
          setEditGender(data.gender || '');
          setEditDob(
            data.dateOfBirth
              ? (typeof data.dateOfBirth === 'string'
                  ? data.dateOfBirth
                  : new Date(data.dateOfBirth).toISOString().slice(0, 10))
              : ''
          );
          setNewEmail(data.email || '');
        } else {
          setError('User profile not found.');
        }

        // Registered Events with Registration Details
        const regQ = query(
          collection(db, 'registrations'),
          where('userId', '==', user.uid)
        );
        const regSnap = await getDocs(regQ);
        const registrations = regSnap.docs.map(d => ({
          regId: d.id,
          ...d.data()
        }));
        const eventIds = registrations.map(r => r.eventId);

        let eventList = [];
        if (eventIds.length) {
          const eventsQ = query(collection(db, 'events'));
          const eventsSnap = await getDocs(eventsQ);
          eventList = eventsSnap.docs
            .filter(d => eventIds.includes(d.id))
            .map(d => {
              const registration = registrations.find(r => r.eventId === d.id);
              return {
                id: d.id,
                ...d.data(),
                registrationId: registration.regId,
                checkedIn: registration.checkedIn || false,
                checkedInAt: registration.checkedInAt,
                checkedOut: registration.checkedOut || false,
                checkedOutAt: registration.checkedOutAt
              };
            });
        }
        setEvents(eventList);

        // Joined Teams
        const teamsQ = query(
          collection(db, 'teams'),
          where('members', 'array-contains', user.uid)
        );
        const teamsSnap = await getDocs(teamsQ);
        setTeams(teamsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

        // Pending Join Requests
        const reqQ = query(
          collection(db, 'teamJoinRequests'),
          where('userId', '==', user.uid),
          where('status', '==', 'pending')
        );
        const reqSnap = await getDocs(reqQ);
        setPendingRequests(reqSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) {
        setError('Failed to load dashboard info.');
      } finally {
        setLoading(false);
      }
    }

    fetchAll();
  }, [user, navigate]);

  // ⏳ Loading state
  if (loading) {
    return <div className="p-6 text-gray-500">Loading your dashboard...</div>;
  }

  // ❌ Error state
  if (error) {
    return <div className="p-6 text-red-600">{error}</div>;
  }

  // 🧑‍💻 No profile loaded
  if (!profile) {
    return null;
  }

  // ✅ Main dashboard UI
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-3xl font-bold mb-4">
        Welcome, {profile.firstName}!
      </h1>

      {/* Profile Info */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Profile Information</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div>
              <span className="text-gray-600 block text-sm">Full Name</span>
              <span className="font-medium">{profile.firstName} {profile.lastName}</span>
            </div>
            <div>
              <span className="text-gray-600 block text-sm">Email</span>
              <span className="font-medium">{profile.email}</span>
            </div>
            <div>
              <span className="text-gray-600 block text-sm">Phone</span>
              <span className="font-medium">{profile.phone || 'Not provided'}</span>
            </div>
            <div>
              <span className="text-gray-600 block text-sm">Role</span>
              <span className="font-medium capitalize">{profile.role || 'user'}</span>
            </div>
          </div>
          
          <div className="space-y-3">
            <div>
              <span className="text-gray-600 block text-sm">Date of Birth</span>
              <span className="font-medium">
                {profile.dateOfBirth ? new Date(profile.dateOfBirth).toLocaleDateString() : 'Not provided'}
              </span>
            </div>
            <div>
              <span className="text-gray-600 block text-sm">Gender</span>
              <span className="font-medium capitalize">{profile.gender || 'Not specified'}</span>
            </div>
            <div>
              <span className="text-gray-600 block text-sm">Joined</span>
              <span className="font-medium">
                {profile.createdAt
                  ? new Date(profile.createdAt.seconds * 1000).toLocaleDateString()
                  : 'N/A'}
              </span>
            </div>
            {profile.profileType === 'organizer' && (
              <div>
                <span className="text-gray-600 block text-sm">Account Type</span>
                <span className="font-medium capitalize">{profile.profileType}</span>
              </div>
            )}
          </div>
        </div>

        {editMode ? (
          <div className="flex flex-col gap-4 mt-6 border-t pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
              <input
                className="input"
                value={editName.split(' ')[0]}
                onChange={e => setEditName(e.target.value + ' ' + (editName.split(' ')[1] || ''))}
                placeholder="First Name"
              />
              <input
                className="input"
                value={editName.split(' ')[1] || ''}
                onChange={e => setEditName((editName.split(' ')[0] || '') + ' ' + e.target.value)}
                placeholder="Last Name"
              />
              <input
                className="input"
                value={editPhone}
                onChange={e => setEditPhone(e.target.value)}
                placeholder="Phone"
              />
              <select
                className="input"
                value={editGender}
                onChange={e => setEditGender(e.target.value)}
              >
                <option value="">Select Gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="preferNotToSay">Prefer not to say</option>
              </select>
              <input
                type="date"
                className="input"
                value={editDob}
                onChange={e => setEditDob(e.target.value)}
              />
            </div>
            <button className="btn-primary" onClick={handleProfileSave}>
              Save
            </button>
            <button
              className="btn-secondary"
              onClick={() => {
                setEditMode(false);
                setEditName(((profile.firstName || '') + ' ' + (profile.lastName || '')).trim());
                setEditPhone(profile.phone || '');
                setEditGender(profile.gender || '');
                setEditDob(
                  profile.dateOfBirth
                    ? (typeof profile.dateOfBirth === 'string' ? profile.dateOfBirth : new Date(profile.dateOfBirth).toISOString().slice(0, 10))
                    : ''
                );
              }}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            className="btn-primary mt-6"
            onClick={() => setEditMode(true)}
          >
            Edit Details
          </button>
        )}
        {/* Email change section */}
        <div className="mt-8 border-t pt-4">
          <h3 className="font-semibold mb-2">Change Email</h3>
          <p className="text-sm text-gray-600 mb-3">We'll send a confirmation link to the new email. Your account email updates after confirmation.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="email"
              className="input"
              placeholder="New email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
            {auth.currentUser?.providerData?.some(p => p.providerId === 'password') && (
              <input
                type="password"
                className="input"
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            )}
          </div>
          <div className="mt-3">
            <button
              className="btn-primary"
              onClick={async () => {
                if (!auth.currentUser) return;
                if (!newEmail || !newEmail.includes('@')) {
                  alert('Enter a valid new email.');
                  return;
                }
                try {
                  // re-auth if password provider
                  if (auth.currentUser.providerData.some(p => p.providerId === 'password')) {
                    if (!currentPassword) {
                      alert('Please enter your current password.');
                      return;
                    }
                    const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
                    await reauthenticateWithCredential(auth.currentUser, cred);
                  }
                  const actionCodeSettings = { url: window.location.origin, handleCodeInApp: true };
                  await verifyBeforeUpdateEmail(auth.currentUser, newEmail, actionCodeSettings);
                  alert('Verification email sent. Please confirm from your new inbox.');
                } catch (e) {
                  alert(e?.message || 'Failed to initiate email change');
                }
              }}
            >
              Send Email Change Request
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">Role cannot be edited.</p>
        </div>
      </div>

      {/* Registered Events */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h2 className="text-xl font-semibold mb-2">Your Registered Events</h2>
        {events.length === 0 ? (
          <div className="text-gray-500">
            You have not registered for any events yet.
          </div>
        ) : (
          <div className="space-y-4">
            {events.map(ev => (
              <div key={ev.id} 
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 cursor-pointer"
                onClick={() => navigate(`/event/${ev.id}`)}
              >
                <div className="space-y-1">
                  <h3 className="font-medium">{ev.title}</h3>
                  <div className="text-sm text-gray-500 flex items-center gap-4">
                    <span>
                      {ev.start
                        ? new Date(
                            ev.start.seconds ? ev.start.seconds * 1000 : ev.start
                          ).toLocaleDateString()
                        : ''}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${ev.checkedIn ? 'bg-green-500' : 'bg-gray-300'}`}></span>
                      {ev.checkedIn ? (
                        ev.checkedOut ? 'Attended' : 'Checked In'
                      ) : 'Not Checked In'}
                    </span>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/event/${ev.id}`);
                  }}
                  className="text-blue-600 hover:text-blue-700"
                >
                  View Details →
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Joined Teams */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h2 className="text-xl font-semibold mb-2">Teams You Have Joined</h2>
        {teams.length === 0 ? (
          <div className="text-gray-500">
            You have not joined any teams yet.
          </div>
        ) : (
          <ul className="list-disc pl-6 space-y-1">
            {teams.map(team => (
              <li key={team.id} className="flex items-center gap-2">
                <span className="font-medium">{team.name}</span>
                <span className="text-xs text-gray-500">
                  {team.description}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Pending Join Requests */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h2 className="text-xl font-semibold mb-2">
          Pending Team Join Requests
        </h2>
        {pendingRequests.length === 0 ? (
          <div className="text-gray-500">No pending requests.</div>
        ) : (
          <ul className="list-disc pl-6 space-y-1">
            {pendingRequests.map(req => (
              <li key={req.id} className="flex items-center gap-2">
                <span className="font-medium">Team ID: {req.teamId}</span>
                <span className="text-xs text-gray-500">
                  Status: {req.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-4">
        <button
          className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
          onClick={() => navigate('/request-organizer')}
        >
          Request Organizer Role
        </button>
      </div>
    </div>
  );
}