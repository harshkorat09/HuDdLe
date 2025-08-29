import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useEffect } from 'react'

// Custom marker icons by event type
const iconBlue = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
const iconRed = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
const iconGreen = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

// Helper component to auto-fit map to event markers
function FitBounds({ events }) {
  const map = useMap()

  useEffect(() => {
    if (events.length > 0) {
      const bounds = events
        .filter(e => e.location?.coordinates?.latitude && e.location?.coordinates?.longitude)
        .map(e => [e.location.coordinates.latitude, e.location.coordinates.longitude])
      
      console.log('Map bounds:', bounds); // Debug log
      
      if (bounds.length > 0) {
        try {
          map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 })
        } catch (err) {
          console.error('Error fitting bounds:', err);
          // Fallback to first event location if bounds fail
          const firstEvent = bounds[0];
          map.setView(firstEvent, 13);
        }
      } else {
        // Fallback to default center of India
        map.setView([20.5937, 78.9629], 5);
      }
    }
  }, [events, map])

  return null
}

export default function MapView({ 
  events = [], 
  defaultZoom = 5,
  showInfoOnHover = false
}) {
  // Default center = India
  const defaultCenter = { lat: 20.5937, lng: 78.9629 }

  return (
    <div className="card overflow-hidden w-full h-full">
      <MapContainer
        center={[defaultCenter.lat, defaultCenter.lng]}
        zoom={defaultZoom}
        style={{ width: '100%', height: '100%' }}
        className="rounded-2xl w-full h-full"
      >
        {/* Base map tiles */}
        <TileLayer
          attribution='&copy; OpenStreetMap contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Auto adjust map */}
        <FitBounds events={events} />

        {/* Markers with color by event type */}
        {events.map(e => {
          if (!e.location?.coordinates) return null;
          let markerIcon = iconGreen;
          if ((e.mode || '').toLowerCase() === 'offline') markerIcon = iconBlue;
          else if ((e.mode || '').toLowerCase() === 'online') markerIcon = iconRed;
          return (
            <Marker
              key={e.id}
              position={[e.location.coordinates.latitude, e.location.coordinates.longitude]}
              icon={markerIcon}
            >
              <Popup>
                <div className="font-semibold">{e.title || e.name}</div>
                <div className="text-sm text-gray-600">
                  {e.location?.name || 'No location name'}
                </div>
                <div className="mt-1 text-xs text-gray-500">
                  {e.mode || '—'} • {e.category || '—'}
                </div>
                {e.start && (
                  <div className="mt-1 text-xs text-gray-500">
                    {new Date(e.start).toLocaleDateString()}
                  </div>
                )}
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  )
}
