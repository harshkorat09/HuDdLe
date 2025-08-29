import { useParams } from "react-router-dom";
import EventFeedbackForm from "../components/EventFeedbackForm";

export default function EventFeedbackPage() {
  const { id } = useParams();
  return (
    <div className="max-w-xl mx-auto py-10">
      <h1 className="text-2xl font-bold mb-4">Event Feedback</h1>
      <EventFeedbackForm eventId={id} />
    </div>
  );
}
