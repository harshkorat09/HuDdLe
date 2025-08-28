import { useState, useEffect } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import MapView from '../components/MapView';

export default function MapPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchEvents() {
      try {
        const eventsSnap = await getDocs(collection(db, 'events'));
        const eventsData = eventsSnap.docs.map(doc => {
          const data = doc.data();
          console.log('Event data:', data); // Debug log
          
          // Convert Firestore Timestamp to Date
          const processedEvent = {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate(),
            start: data.start?.toDate(),
            end: data.end?.toDate()
          };
          
          // Debug log for location data
          if (data.location) {
            console.log('Event location data:', data.location);
          }
          
          return processedEvent;
        });

        // Filter events that have valid location data
        const eventsWithLocation = eventsData.filter(event => {
          const hasLocation = event.location && 
            event.location.coordinates &&
            event.location.coordinates.latitude &&
            event.location.coordinates.longitude;
            
          if (!hasLocation) {
            console.log('Event without valid location:', event.title || event.name);
          }
          
          return hasLocation;
        });

        console.log('Events with location:', eventsWithLocation.length);
        setEvents(eventsWithLocation);
      } catch (err) {
        console.error('Error fetching events:', err);
        setError('Failed to load events');
      } finally {
        setLoading(false);
      }
    }

    fetchEvents();
  }, []);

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

  return (
    <div className="h-[calc(100vh-4rem)] p-4">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Event Locations</h1>
        <p className="text-gray-600">
          {events.length} event{events.length !== 1 ? 's' : ''} on the map
        </p>
      </div>
      <div className="h-[calc(100%-4rem)] rounded-xl overflow-hidden shadow-lg">
        <MapView 
          events={events} 
          className="w-full h-full"
          defaultZoom={12}
          showInfoOnHover={true}
        />
      </div>
    </div>
  );
}
