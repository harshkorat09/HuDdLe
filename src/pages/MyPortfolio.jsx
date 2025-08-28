import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';

export default function MyPortfolio() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchPortfolio() {
      setLoading(true);
      setError(null);
      try {
        if (!auth.currentUser) {
          setError('You must be logged in.');
          setLoading(false);
          return;
        }
        // Get all registrations for this user
        const regQ = query(collection(db, 'registrations'), where('userId', '==', auth.currentUser.uid));
        const regSnap = await getDocs(regQ);
        const eventIds = regSnap.docs.map(doc => doc.data().eventId);
        // Fetch event details
        const eventPromises = eventIds.map(async (eventId) => {
          const eventSnap = await getDoc(doc(db, 'events', eventId));
          return eventSnap.exists() ? { id: eventId, ...eventSnap.data() } : null;
        });
        const eventList = (await Promise.all(eventPromises)).filter(Boolean);
        setEvents(eventList);
      } catch (err) {
        setError('Failed to load portfolio.');
      }
      setLoading(false);
    }
    fetchPortfolio();
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">My Portfolio</h1>
      {loading ? (
        <div className="text-gray-500">Loading…</div>
      ) : error ? (
        <div className="text-red-600">{error}</div>
      ) : events.length === 0 ? (
        <div className="text-gray-500">No events found.</div>
      ) : (
        <ul className="space-y-4">
          {events.map(event => (
            <li key={event.id} className="border rounded-lg p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
              <div>
                <div className="font-semibold text-lg">{event.title}</div>
                <div className="text-sm text-gray-500">{event.category} | {event.mode}</div>
                <div className="text-xs text-gray-500">{event.date ? new Date(event.date.seconds ? event.date.seconds * 1000 : event.date).toLocaleString() : ''}</div>
              </div>
              <div>
                <a
                  href="#"
                  className="btn-secondary btn-xs"
                  onClick={e => { e.preventDefault(); alert('Certificate download coming soon!'); }}
                >
                  Download Certificate
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
