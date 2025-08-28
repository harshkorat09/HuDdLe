import { useForm } from "react-hook-form"
import { db, storage, auth } from "../firebase"
import { doc, updateDoc, getDoc, serverTimestamp, deleteDoc } from "firebase/firestore"
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage"
import { useState, useEffect } from "react"
import { useNavigate, useParams } from "react-router-dom"

export default function EditEvent() {
  const { id } = useParams()
  const { register, handleSubmit, reset } = useForm()
  const [loading, setLoading] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [posterPreview, setPosterPreview] = useState(null)
  const [role, setRole] = useState(null)
  const [event, setEvent] = useState(null)
  const [initializing, setInitializing] = useState(true)
  const navigate = useNavigate()

  // Format Firestore timestamp to input datetime-local format
  const formatEventDate = (timestamp) => {
    if (!timestamp) return ""
    const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp)
    return date.toISOString().slice(0, 16)
  }

  // Fetch event data and user role
  useEffect(() => {
    async function fetchEventAndRole() {
      if (!auth.currentUser) {
        navigate("/login")
        return
      }

      try {
        setLoading(true)

        // Get user role
        const userRef = doc(db, "users", auth.currentUser.uid)
        const userSnap = await getDoc(userRef)
        if (!userSnap.exists()) {
          setError("User not found")
          setInitializing(false)
          return
        }
        const userRole = userSnap.data().role
        setRole(userRole)

        // Get event data
        const eventRef = doc(db, "events", id)
        const eventSnap = await getDoc(eventRef)

        if (eventSnap.exists()) {
          const eventData = { id: eventSnap.id, ...eventSnap.data() }

          // Check permissions
          if (userRole !== "admin" && userRole !== "organizer") {
            setError("Only organizers and administrators can edit events")
            setInitializing(false)
            return
          }

          setEvent(eventData)

          // Set initial form values
          reset({
            title: eventData.title || "",
            category: eventData.category || "General",
            summary: eventData.summary || "",
            mode: eventData.mode || "Offline",
            location: eventData.location?.name || "",
            lat: eventData.location?.coordinates?.latitude || "",
            lng: eventData.location?.coordinates?.longitude || "",
            start: formatEventDate(eventData.start),
            end: formatEventDate(eventData.end),
            visibility: eventData.visibility || "Public",
            tags: eventData.tags?.join(", ") || "",
          })

          if (eventData.posterUrl) {
            setPosterPreview(eventData.posterUrl)
          }
        } else {
          setError("Event not found")
        }
      } catch (err) {
        console.error("Error fetching data:", err)
        setError("Failed to load event data")
      } finally {
        setInitializing(false)
        setLoading(false)
      }
    }

    fetchEventAndRole()
  }, [id, navigate, reset])

  // Handle update
  async function onSubmit(data) {
    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      if (!auth.currentUser) {
        throw new Error("You must be logged in to edit an event.")
      }

      // Validate location for offline/hybrid
      if (data.mode !== "Online") {
        if (!data.location || !data.lat || !data.lng) {
          setError("Location name, latitude, and longitude are required for offline/hybrid events")
          setLoading(false)
          return
        }
        const lat = parseFloat(data.lat)
        const lng = parseFloat(data.lng)
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
          setError("Invalid latitude/longitude values")
          setLoading(false)
          return
        }
      }

      let posterUrl = event.posterUrl || ""

      // Handle poster upload
      if (data.poster && data.poster[0]) {
        const file = data.poster[0]
        const fileRef = ref(storage, `posters/${Date.now()}-${file.name}`)
        const uploadTask = uploadBytesResumable(fileRef, file)

        await new Promise((resolve, reject) => {
          uploadTask.on(
            "state_changed",
            (snapshot) => {
              const progress =
                (snapshot.bytesTransferred / snapshot.totalBytes) * 100
              setUploadProgress(Math.round(progress))
            },
            reject,
            async () => {
              posterUrl = await getDownloadURL(uploadTask.snapshot.ref)
              resolve()
            }
          )
        })
      }

      // Update Firestore
      const eventRef = doc(db, "events", id)
      await updateDoc(eventRef, {
        title: data.title,
        category: data.category || "General",
        summary: data.summary || "",
        mode: data.mode || "Offline",
        location: {
          name: data.location,
          coordinates:
            data.mode === "Online"
              ? null
              : {
                  latitude: parseFloat(data.lat),
                  longitude: parseFloat(data.lng),
                },
        },
        start: data.start ? new Date(data.start) : null,
        end: data.end ? new Date(data.end) : null,
        posterUrl,
        visibility: data.visibility || "Public", // Use only visibility field
        tags: data.tags ? data.tags.split(",").map((t) => t.trim()) : [],
        updatedAt: serverTimestamp(),
        updatedBy: auth.currentUser.uid,
      })

      setSuccess("Event updated successfully!")
      setTimeout(() => navigate(`/event/${id}`), 1500)
    } catch (err) {
      console.error("Event update failed:", err)
      setError(err.message || "Failed to update event. Try again.")
    } finally {
      setLoading(false)
    }
  }

  // Handle delete
  async function handleDelete() {
    if (
      !window.confirm(
        "Are you sure you want to delete this event? This action cannot be undone."
      )
    ) {
      return
    }
    setDeleteLoading(true)
    try {
      await deleteDoc(doc(db, "events", id))
      setSuccess("Event deleted successfully")
      setTimeout(() => navigate("/"), 1500)
    } catch (err) {
      console.error("Error deleting event:", err)
      setError("Failed to delete event")
      setDeleteLoading(false)
    }
  }

  if (initializing || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading event details...</p>
        </div>
      </div>
    )
  }

  if (error && !event) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center max-w-md mx-auto">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <p className="text-xl font-semibold text-red-600 mb-4">{error}</p>
            <button
              onClick={() => navigate("/")}
              className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!event) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center max-w-md mx-auto">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
            <p className="text-xl font-semibold text-yellow-600 mb-4">
              Event not found
            </p>
            <button
              onClick={() => navigate("/")}
              className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl md:text-3xl font-bold">Edit Event</h1>
          <button
            onClick={() => navigate(`/event/${id}`)}
            className="px-4 py-2 text-gray-600 hover:text-gray-800 flex items-center gap-2"
          >
            <span>←</span> Back to Event
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {error && (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="p-4 rounded-lg bg-green-50 border border-green-200 text-green-700">
              {success}
            </div>
          )}

          {/* Title */}
          <div>
            <label className="label">Title *</label>
            <input
              className="input"
              {...register("title", { required: true })}
              placeholder="Ex: Hackathon 2025"
            />
          </div>

          {/* Category */}
          <div>
            <label className="label">Category</label>
            <select className="select" {...register("category")}>
              <option>Technical</option>
              <option>Cultural</option>
              <option>Environmental</option>
              <option>Financial</option>
              <option>General</option>
            </select>
          </div>

          {/* Summary */}
          <div>
            <label className="label">Summary</label>
            <textarea
              className="textarea"
              {...register("summary", { maxLength: 250 })}
              placeholder="Short description of the event"
            />
          </div>

          {/* Mode */}
          <div>
            <label className="label">Mode</label>
            <select className="select" {...register("mode")}>
              <option>Online</option>
              <option>Offline</option>
              <option>Hybrid</option>
            </select>
          </div>

          {/* Location */}
          <div className="space-y-4">
            <div>
              <label className="label">Location Name *</label>
              <input
                className="input"
                {...register("location")}
                placeholder="Ex: Delhi University"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Latitude *</label>
                <input
                  className="input"
                  type="number"
                  step="any"
                  {...register("lat")}
                  placeholder="Ex: 28.7041"
                />
              </div>
              <div>
                <label className="label">Longitude *</label>
                <input
                  className="input"
                  type="number"
                  step="any"
                  {...register("lng")}
                  placeholder="Ex: 77.1025"
                />
              </div>
            </div>
          </div>

          {/* Date & Time */}
          <div>
            <label className="label">Start Date & Time *</label>
            <input
              className="input"
              type="datetime-local"
              {...register("start", { required: true })}
            />
          </div>
          <div>
            <label className="label">End Date & Time</label>
            <input className="input" type="datetime-local" {...register("end")} />
          </div>

          {/* Tags */}
          <div>
            <label className="label">Tags (comma separated)</label>
            <input
              className="input"
              {...register("tags")}
              placeholder="AI, Blockchain, Hackathon"
            />
          </div>

          {/* Visibility */}
          <div>
            <label className="label">Visibility</label>
            <select className="select" {...register("visibility")}>
              <option>Public</option>
              <option>Private</option>
            </select>
          </div>

          {/* Poster */}
          <div>
            <label className="label">Poster</label>
            <input
              type="file"
              accept="image/*"
              {...register("poster")}
              onChange={(e) => {
                if (e.target.files[0]) {
                  setPosterPreview(URL.createObjectURL(e.target.files[0]))
                }
              }}
            />
            {posterPreview && (
              <img
                src={posterPreview}
                alt="Poster preview"
                className="mt-3 w-full rounded-lg shadow"
              />
            )}
            {uploadProgress > 0 && (
              <div className="mt-2 text-sm text-gray-600">
                Uploading: {uploadProgress}%
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-8">
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleteLoading}
              className="w-full sm:w-auto px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
            >
              {deleteLoading ? "Deleting..." : "Delete Event"}
            </button>

            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => navigate(`/event/${id}`)}
                className="w-full sm:w-auto px-6 py-2 border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                disabled={loading}
                className="w-full sm:w-auto px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
