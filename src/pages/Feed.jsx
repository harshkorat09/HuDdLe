import { useEffect, useState } from "react";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  where,
  getDocs,
} from "firebase/firestore";
import { db } from "../firebase";
import EventCard from "../components/EventCard";
import Filters from "../components/Filters";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";

export default function Feed() {
  const [events, setEvents] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [recommended, setRecommended] = useState([]);

  const { currentUser, userRole } = useAuth();
  const navigate = useNavigate();

  // 🔹 Fetch events
  useEffect(() => {
    let unsubscribe = null;
    setLoading(true);
    setError(null);

    try {
      const eventsRef = collection(db, "events");

      // Base query depending on role
      let eventsQuery;
      if (userRole === "admin" || userRole === "organizer") {
        eventsQuery = query(eventsRef, orderBy("createdAt", "desc"));
      } else {
        eventsQuery = query(
          eventsRef,
          where("visibility", "==", "Public"),
          orderBy("createdAt", "desc")
        );
      }

      unsubscribe = onSnapshot(
        eventsQuery,
        (snapshot) => {
          let fetched = snapshot.docs.map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              ...data,
              createdAt: data.createdAt?.toDate(),
              start: data.start?.toDate(),
              end: data.end?.toDate(),
            };
          });

          // Add user’s own private events (if not admin/organizer)
          if (currentUser && userRole !== "admin" && userRole !== "organizer") {
            fetched = [
              ...fetched,
              ...fetched.filter((e) => e.createdBy === currentUser.uid),
            ];
          }

          // Remove duplicates
          const uniqueEvents = Array.from(
            new Map(fetched.map((e) => [e.id, e])).values()
          ).sort(
            (a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)
          );

          setEvents(uniqueEvents);
          setFiltered(uniqueEvents);
          setLoading(false);
        },
        (err) => {
          console.error("Error fetching events:", err);
          setError("Failed to load events");
          setLoading(false);
        }
      );
    } catch (err) {
      console.error("Error setting up event listener:", err);
      setError("Failed to load events");
      setLoading(false);
    }

    return () => unsubscribe && unsubscribe();
  }, [userRole, currentUser]);

  // 🔹 Handle filters
  function handleFilter(filters) {
    let results = [...events];
    if (filters.category) results = results.filter((e) => e.category === filters.category);
    if (filters.mode) results = results.filter((e) => e.mode === filters.mode);
    if (filters.date) {
      results = results.filter((e) => {
        if (!e.start) return false;
        const eventDate = new Date(e.start);
        const filterDate = new Date(filters.date);
        return (
          eventDate.getFullYear() === filterDate.getFullYear() &&
          eventDate.getMonth() === filterDate.getMonth() &&
          eventDate.getDate() === filterDate.getDate()
        );
      });
    }
    setFiltered(results);
  }

  // 🔹 Fetch recommended events for user
  useEffect(() => {
    async function fetchRecommended() {
      if (!currentUser) {
        setRecommended([]);
        return;
      }

      const regSnap = await getDocs(
        query(collection(db, "registrations"), where("userId", "==", currentUser.uid))
      );

      const joinedEventIds = regSnap.docs.map((d) => d.data().eventId);
      const joinedEvents = events.filter((e) => joinedEventIds.includes(e.id));
      const favCategories = [...new Set(joinedEvents.map((e) => e.category))];

      const recs = events.filter(
        (e) => favCategories.includes(e.category) && !joinedEventIds.includes(e.id)
      );

      setRecommended(recs.slice(0, 5));
    }
    fetchRecommended();
  }, [currentUser, events]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4 mx-auto"></div>
          <p className="text-gray-600">Loading events...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          <p>{error}</p>
          <p className="text-sm mt-2">Please try refreshing the page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Discover Events</h1>
          <p className="text-gray-600 text-sm">
            Explore college events happening near you.
          </p>
        </div>

        {/* 🔹 Create button for Admin/Organizer */}
        {(userRole === "admin" || userRole === "organizer") && (
          <button
            onClick={() => navigate("/create-event")}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Create
          </button>
        )}
      </div>

      {/* Recommended Section */}
      {recommended.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <h2 className="text-lg font-semibold mb-2 text-blue-800">
            Recommended for you
          </h2>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {recommended.map((e) => (
              <EventCard key={e.id} e={e} />
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <Filters onChange={handleFilter} />

      {/* Event List */}
      <section>
        <h2 className="text-lg font-semibold mb-3">All Events</h2>
        {filtered.length === 0 ? (
          <div className="text-gray-500">No events found. Try adjusting filters.</div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((e) => (
              <EventCard key={e.id} e={e} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
