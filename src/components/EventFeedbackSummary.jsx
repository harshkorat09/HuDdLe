import { useEffect, useState } from "react";
import { db } from "../firebase";
import { collection, query, where, getDocs } from "firebase/firestore";

export default function EventFeedbackSummary({ eventId }) {
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchFeedback() {
      setLoading(true);
      try {
        const q = query(collection(db, "eventFeedback"), where("eventId", "==", eventId));
        const snap = await getDocs(q);
        const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setFeedbacks(data);
      } catch (err) {
        setFeedbacks([]);
      } finally {
        setLoading(false);
      }
    }
    if (eventId) fetchFeedback();
  }, [eventId]);

  if (loading) return <div className="text-gray-500">Loading feedback...</div>;
  if (!feedbacks.length) return <div className="text-gray-500">No feedback yet.</div>;

  const avgRating = (feedbacks.reduce((sum, f) => sum + (f.rating || 0), 0) / feedbacks.length).toFixed(2);

  return (
    <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 mt-4">
      <h4 className="font-semibold mb-2">Event Feedback</h4>
      <div className="mb-2">Average Rating: <span className="font-bold">{avgRating}</span> / 5</div>
      <div className="mb-2">Total Feedback: <span className="font-bold">{feedbacks.length}</span></div>
      <ul className="divide-y">
        {feedbacks.map(f => (
          <li key={f.id} className="py-2">
            <div className="flex items-center gap-2">
              <span className="text-yellow-500 font-bold">{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</span>
              <span className="text-xs text-gray-500">{f.submittedAt?.toDate ? f.submittedAt.toDate().toLocaleString() : ''}</span>
            </div>
            {f.comment && <div className="text-gray-700 mt-1">{f.comment}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
