import { sendPasswordResetEmail } from "firebase/auth";
import { useState } from "react";
import { auth } from "../firebase";

export default function ForgotPassword({ onBack }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleReset(e) {
    e.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setMessage("Password reset email sent! Check your inbox.");
    } catch (err) {
      setError(err.message || "Failed to send reset email.");
    }
    setLoading(false);
  }

  return (
    <div className="min-h-[40vh] flex flex-col items-center justify-center px-4">
      <div className="card-p w-full max-w-md space-y-6">
        <h1 className="text-2xl font-bold text-center">Forgot Password?</h1>
        <form onSubmit={handleReset} className="space-y-4">
          <input
            className="input w-full"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Enter your email"
            required
          />
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? "Sending..." : "Send Reset Email"}
          </button>
        </form>
        {message && <div className="p-2 bg-green-100 text-green-700 rounded">{message}</div>}
        {error && <div className="p-2 bg-red-100 text-red-700 rounded">{error}</div>}
        <button onClick={onBack} className="text-blue-500 hover:underline text-sm mt-2">Back to Login</button>
      </div>
    </div>
  );
}
