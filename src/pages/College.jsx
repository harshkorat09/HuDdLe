import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { getDownloadURL, ref } from 'firebase/storage'
import { db, storage } from '../firebase'
import EventCard from '../components/EventCard'

export default function College() {
  const { id } = useParams() // college ID from URL
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const q = query(collection(db, 'events'), where('collegeId', '==', id))
      const snap = await getDocs(q)
      let items = snap.docs.map(d => ({ id: d.id, ...d.data() }))

      // ✅ Resolve event images from Firebase Storage if needed
      const withImages = await Promise.all(
        items.map(async ev => {
          if (ev.imagePath) {
            try {
              const url = await getDownloadURL(ref(storage, ev.imagePath))
              return { ...ev, imageUrl: url }
            } catch (err) {
              console.error('Image fetch error:', err)
              return ev
            }
          }
          return ev
        })
      )

      setEvents(withImages)
      setLoading(false)
    }
    load()
  }, [id])

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-8">
      {/* Hero Section */}
      <div className="card-p flex flex-col md:flex-row items-center gap-6 md:gap-10">
        <img
          src={`https://ui-avatars.com/api/?name=${encodeURIComponent(
            id
          )}&background=111827&color=fff&size=200`}
          alt="College logo"
          className="w-28 h-28 md:w-36 md:h-36 rounded-2xl object-cover shadow"
        />
        <div className="flex-1">
          <h1 className="text-2xl md:text-3xl font-bold">{id} College</h1>
          <p className="mt-2 text-gray-600 text-sm md:text-base">
            Explore events, hackathons, workshops, and cultural fests hosted by {id}.
            Join, register, and showcase your participation in your portfolio.
          </p>
        </div>
      </div>

      {/* Events List */}
      <section>
        <h2 className="text-lg font-semibold mb-3">Events by {id}</h2>
        {loading ? (
          <div className="text-gray-500">Loading events…</div>
        ) : events.length === 0 ? (
          <div className="text-gray-500">No events found for this college.</div>
        ) : (
          <div className="grid gap-4">
            {events.map(e => (
              <EventCard key={e.id} e={e} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
