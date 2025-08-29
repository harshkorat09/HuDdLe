import { useState } from "react";
import { db } from "../firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { toast } from "react-hot-toast";

export default function EventFeedbackForm({ eventId, userId, onSubmitted }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rating) {
      toast.error("Please select a rating");
      return;
    }
    setSubmitting(true);
    try {
      await addDoc(collection(db, "eventFeedback"), {
        eventId,
        userId,
        rating,
        comment,
        submittedAt: serverTimestamp(),
      });
      toast.success("Feedback submitted!");
      setRating(0);
      setComment("");
      if (onSubmitted) onSubmitted();
    } catch (err) {
      toast.error("Failed to submit feedback");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block font-medium mb-1">Rating:</label>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              type="button"
              key={star}
              className={`text-2xl ${star <= rating ? "text-yellow-400" : "text-gray-300"}`}
              onClick={() => setRating(star)}
              disabled={submitting}
            >
              ★
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="block font-medium mb-1">Comments (optional):</label>
        <textarea
          className="w-full border rounded p-2"
          rows={3}
          value={comment}
          onChange={e => setComment(e.target.value)}
          disabled={submitting}
        />
      </div>
      <button
        type="submit"
        className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
        disabled={submitting}
      >
        {submitting ? "Submitting..." : "Submit Feedback"}
      </button>
    </form>
  );
}
