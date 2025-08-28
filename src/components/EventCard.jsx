import { Link } from 'react-router-dom'

export default function EventCard({ e }) {
  const now = new Date();
  const start = e.start instanceof Date ? e.start : (e.start?.toDate ? e.start.toDate() : (e.start ? new Date(e.start) : null));
  const end = e.end instanceof Date ? e.end : (e.end?.toDate ? e.end.toDate() : (e.end ? new Date(e.end) : null));

  // Determine event status
  let status = 'Upcoming';
  if (start && end) {
    if (now < start) status = 'Upcoming';
    else if (now >= start && now <= end) status = 'Ongoing';
    else if (now > end) status = 'Ended';
  }

  // Format date nicely
  const formattedDate = start
    ? start.toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'Date TBA';

  return (
    <Link
      to={`/event/${e.id}`}
      className={`group card p-4 md:p-5 flex gap-4 hover:shadow-md hover:-translate-y-0.5 transition ${status === 'Ended' ? 'opacity-60 grayscale pointer-events-none' : ''}`}
    >
      {/* Poster / thumbnail */}
      {e.posterUrl ? (
        <img
          src={e.posterUrl}
          alt={e.title || 'Event Poster'}
          className="h-28 w-28 rounded-xl object-cover ring-1 ring-gray-200"
        />
      ) : (
        <div className="h-28 w-28 rounded-xl bg-gradient-to-br from-gray-200 to-gray-100 flex items-center justify-center text-gray-500 text-sm font-medium">
          No Image
        </div>
      )}

      {/* Event info */}
      <div className="flex-1 min-w-0">
        {/* Tags */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="badge">{e.category || 'General'}</span>
          <span className={`badge ${status === 'Ended' ? 'bg-gray-200 text-gray-600 border-gray-300' : status === 'Ongoing' ? 'bg-blue-100 text-blue-700 border-blue-200' : 'bg-green-100 text-green-700 border-green-200'}`}>{status}</span>
          {e.verified && (
            <span className="badge bg-emerald-100 text-emerald-700 border border-emerald-200">
              Verified
            </span>
          )}
        </div>

        {/* Title */}
        <h3
          className="mt-1 line-clamp-1 font-semibold text-lg group-hover:underline"
          title={e.title}
        >
          {e.title || 'Untitled Event'}
        </h3>

        {/* Meta info */}
        <p className="mt-1 text-sm text-gray-600">
          {formattedDate} • {e.mode || 'Mode TBA'} • {e.location?.name || 'Location TBA'}
        </p>

        {/* Summary */}
        {e.summary && (
          <p className="mt-2 text-sm text-gray-700 line-clamp-2">{e.summary}</p>
        )}
      </div>
    </Link>
  )
}
