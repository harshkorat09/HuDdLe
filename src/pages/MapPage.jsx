
import { useState, useEffect } from 'react';
import { collection, getDocs, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import MapView from '../components/MapView';
import { useRef } from 'react';
import { FaSearch, FaListUl, FaMapMarkedAlt, FaDirections, FaMapMarkerAlt, FaCalendarAlt, FaUserTie, FaFilter } from 'react-icons/fa';


export default function MapPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [showList, setShowList] = useState(false);
  const [activeEventId, setActiveEventId] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [filter, setFilter] = useState({ date: '', organizer: '', type: '' });
  const sidebarRef = useRef();

  useEffect(() => {
    // Real-time updates
    const unsub = onSnapshot(collection(db, 'events'), (eventsSnap) => {
      const eventsData = eventsSnap.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate(),
          start: data.start?.toDate(),
          end: data.end?.toDate()
        };
      });
      const eventsWithLocation = eventsData.filter(event => {
        const hasLocation = event.location && 
          event.location.coordinates &&
          event.location.coordinates.latitude &&
          event.location.coordinates.longitude;
        return hasLocation;
      });
      setEvents(eventsWithLocation);
      setLoading(false);
    }, (err) => {
      setError('Failed to load events');
      setLoading(false);
    });
    return () => unsub();
  }, []);
  // Get user location
  function handleFindMe() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        err => alert('Could not get location')
      );
    } else {
      alert('Geolocation not supported');
    }
  }

  if (loading) {
    return (
      <div className="h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="text-gray-500">Loading map...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="text-red-500">{error}</div>
      </div>
    );
  }

  // Filtered events by search and advanced filters
  const filteredEvents = events.filter(e => {
    const matchesSearch = (e.title || e.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (e.location?.name || '').toLowerCase().includes(search.toLowerCase());
    const matchesDate = filter.date ? (e.start && new Date(e.start).toISOString().slice(0,10) === filter.date) : true;
    const matchesOrganizer = filter.organizer ? (e.organizer?.toLowerCase().includes(filter.organizer.toLowerCase())) : true;
    const matchesType = filter.type ? (e.category?.toLowerCase().includes(filter.type.toLowerCase())) : true;
    return matchesSearch && matchesDate && matchesOrganizer && matchesType;
  });

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col md:flex-row gap-4 p-4">
      {/* Sidebar: Event List & Search */}
      <aside ref={sidebarRef} className={`bg-white/80 backdrop-blur-lg rounded-2xl shadow-2xl p-4 w-full md:w-80 z-10 transition-all duration-300 ${showList ? '' : 'md:block hidden'}`} style={{maxHeight:'100%'}}>
        <div className="flex items-center gap-2 mb-4">
          <FaSearch className="text-gray-400" />
          <input
            type="text"
            placeholder="Search events or location..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring focus:ring-blue-200"
          />
        </div>
        {/* Advanced Filters */}
        <div className="flex flex-wrap gap-2 mb-4">
          <div className="flex items-center gap-1">
            <FaCalendarAlt className="text-blue-400" />
            <input type="date" value={filter.date} onChange={e => setFilter(f => ({...f, date: e.target.value}))} className="px-2 py-1 rounded border border-gray-200 text-xs" />
          </div>
          <div className="flex items-center gap-1">
            <FaUserTie className="text-blue-400" />
            <input type="text" placeholder="Organizer" value={filter.organizer} onChange={e => setFilter(f => ({...f, organizer: e.target.value}))} className="px-2 py-1 rounded border border-gray-200 text-xs" />
          </div>
          <div className="flex items-center gap-1">
            <FaFilter className="text-blue-400" />
            <input type="text" placeholder="Type" value={filter.type} onChange={e => setFilter(f => ({...f, type: e.target.value}))} className="px-2 py-1 rounded border border-gray-200 text-xs" />
          </div>
        </div>
        {/* Quick filter buttons */}
        <button onClick={handleFindMe} className="w-full mb-4 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-indigo-100 text-indigo-700 font-semibold shadow hover:bg-indigo-200 transition">
          <FaMapMarkerAlt /> Find Events Near Me
        </button>
        <div className="overflow-y-auto" style={{maxHeight:'calc(100vh - 16rem)'}}>
          {filteredEvents.length === 0 ? (
            <div className="text-gray-500 text-center py-8">No events found</div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {filteredEvents.map(event => (
                <li
                  key={event.id}
                  className={`py-3 px-2 rounded-lg cursor-pointer transition relative ${activeEventId===event.id ? 'bg-blue-50 border border-blue-200 shadow-lg' : 'hover:bg-gray-50'}`}
                  onMouseEnter={() => setActiveEventId(event.id)}
                  onMouseLeave={() => setActiveEventId(null)}
                  onClick={() => setActiveEventId(event.id)}
                >
                  <div className="flex items-center gap-3">
                    {event.imageUrl && <img src={event.imageUrl} alt="event" className="w-12 h-12 object-cover rounded-xl border" />}
                    <div>
                      <div className="font-semibold text-blue-700 text-base">{event.title || event.name}</div>
                      <div className="text-xs text-gray-500">{event.location?.name || 'No location name'}</div>
                      <div className="text-xs text-gray-400">{event.category || '—'} • {event.mode || '—'}</div>
                      {event.start && (
                        <div className="text-xs text-gray-400">{new Date(event.start).toLocaleString()}</div>
                      )}
                    </div>
                  </div>
                  {/* Popover card for active event */}
                  {activeEventId===event.id && (
                    <div className="absolute left-full ml-2 top-0 bg-white/90 backdrop-blur-lg border rounded-xl shadow-2xl p-4 w-72 z-50 animate-fade-in">
                      <div className="font-bold text-lg mb-1">{event.title || event.name}</div>
                      <div className="text-xs text-gray-500 mb-1">{event.location?.name}</div>
                      <div className="text-xs text-gray-400 mb-1">{event.category} • {event.mode}</div>
                      {event.start && <div className="text-xs text-gray-400 mb-1">{new Date(event.start).toLocaleString()}</div>}
                      {event.description && <div className="text-xs text-gray-600 mt-2 line-clamp-3">{event.description}</div>}
                      <a href={`https://www.google.com/maps/dir/?api=1&destination=${event.location?.coordinates?.latitude},${event.location?.coordinates?.longitude}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded bg-indigo-100 text-indigo-700 text-xs font-semibold hover:bg-indigo-200 transition"><FaDirections /> Get Directions</a>
                      <button className="mt-2 w-full btn-primary">Register</button>
                      <button className="mt-2 w-full btn-secondary">View Details</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
      {/* Main Map Area */}
      <main className="flex-1 h-full relative">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><FaMapMarkedAlt className="text-blue-500" /> Event Map</h1>
            <p className="text-gray-600">
              {filteredEvents.length} event{filteredEvents.length !== 1 ? 's' : ''} on the map
            </p>
          </div>
          <button
            className="md:hidden flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-600 text-white font-semibold shadow hover:bg-blue-700 transition"
            onClick={() => setShowList(!showList)}
          >
            <FaListUl /> {showList ? 'Hide List' : 'Show List'}
          </button>
        </div>
        <div className="h-[calc(100vh-8rem)] rounded-xl overflow-hidden shadow-2xl">
          <MapView 
            events={filteredEvents} 
            className="w-full h-full"
            defaultZoom={userLocation ? 14 : 12}
            showInfoOnHover={true}
            activeEventId={activeEventId}
            userLocation={userLocation}
          />
        </div>
      </main>
    </div>
  );
}
