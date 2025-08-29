
import { Link } from 'react-router-dom';
import { FaUserFriends, FaChalkboardTeacher, FaUserShield, FaRocket } from 'react-icons/fa';
import Footer from '../components/Footer';

export default function Welcome() {
  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-br from-blue-200 via-purple-100 to-pink-100 relative overflow-hidden">
      {/* Animated background illustration */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <svg width="100%" height="100%" className="opacity-30 animate-pulse" style={{position:'absolute',top:0,left:0}}>
          <defs>
            <radialGradient id="bg-grad" cx="50%" cy="50%" r="80%">
              <stop offset="0%" stopColor="#a5b4fc"/>
              <stop offset="100%" stopColor="#fbcfe8"/>
            </radialGradient>
          </defs>
          <ellipse cx="60%" cy="40%" rx="600" ry="300" fill="url(#bg-grad)"/>
        </svg>
      </div>
      {/* Hero Section */}
      <div className="z-10 flex flex-col items-center justify-center py-16 px-4 w-full">
        <div className="w-full bg-white/90 rounded-3xl shadow-2xl p-10 text-center border border-blue-100 backdrop-blur-md mx-auto" style={{maxWidth:'900px'}}>
          <div className="flex justify-center mb-4">
            <FaRocket className="text-5xl text-blue-500 animate-bounce" />
          </div>
          <h1 className="text-5xl font-extrabold text-blue-700 mb-3 tracking-tight drop-shadow-lg">Welcome to Huddle!</h1>
          <p className="text-xl text-gray-700 mb-8 font-medium">
            Your all-in-one platform for discovering, organizing, and participating in events. <br className="hidden sm:inline"/> Seamless experience for students, organizers, and admins.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4 mb-8">
            <Link to="/feed" className="px-8 py-3 rounded-lg bg-pink-500 text-white font-bold text-lg shadow hover:bg-pink-600 transition transform hover:scale-105">Explore Events</Link>
          </div>
        </div>
      </div>
      {/* Features Section */}
  <div className="z-10 w-full grid grid-cols-1 md:grid-cols-3 gap-8 px-4 pb-16" style={{maxWidth:'1400px', margin:'0 auto'}}>
        <div className="bg-blue-50 rounded-2xl shadow-lg p-8 flex flex-col items-center hover:scale-105 hover:shadow-2xl transition">
          <FaUserFriends className="text-4xl text-blue-500 mb-3" />
          <h2 className="text-2xl font-semibold text-blue-700 mb-2">Participants</h2>
          <ul className="text-gray-600 text-left list-disc list-inside text-base">
            <li>Browse and search for upcoming events</li>
            <li>Register as an individual or as part of a team</li>
            <li>Check in to events easily</li>
            <li>Personal dashboard & event history</li>
          </ul>
        </div>
        <div className="bg-purple-50 rounded-2xl shadow-lg p-8 flex flex-col items-center hover:scale-105 hover:shadow-2xl transition">
          <FaChalkboardTeacher className="text-4xl text-purple-500 mb-3" />
          <h2 className="text-2xl font-semibold text-purple-700 mb-2">Organizers</h2>
          <ul className="text-gray-600 text-left list-disc list-inside text-base">
            <li>Create and manage events</li>
            <li>Track registrations and attendance</li>
            <li>Manage teams and participants</li>
            <li>Organizer dashboard</li>
          </ul>
        </div>
        <div className="bg-green-50 rounded-2xl shadow-lg p-8 flex flex-col items-center hover:scale-105 hover:shadow-2xl transition">
          <FaUserShield className="text-4xl text-green-500 mb-3" />
          <h2 className="text-2xl font-semibold text-green-700 mb-2">Admins</h2>
          <ul className="text-gray-600 text-left list-disc list-inside text-base">
            <li>Full control over all events and users</li>
            <li>Verify and approve events</li>
            <li>Admin dashboard & analytics</li>
            <li>Manage organizers and permissions</li>
          </ul>
        </div>
      </div>
  {/* Footer */}
  <Footer />
    </div>
  );
}
