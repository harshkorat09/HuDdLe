import { useForm } from "react-hook-form"
import { db, storage, auth } from "../firebase"
import { addDoc, collection, serverTimestamp, doc, getDoc, setDoc } from "firebase/firestore"
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage"
import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"

export default function CreateEvent() {
  const { register, handleSubmit, reset } = useForm()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [posterPreview, setPosterPreview] = useState(null)
  const [role, setRole] = useState(null) // 🔹 store user role
  const navigate = useNavigate()

  // 🔹 Check user role from Firestore and initialize if needed
  useEffect(() => {
    async function fetchAndInitRole() {
      if (!auth.currentUser) {
        navigate('/login')
        return
      }
      try {
        const userRef = doc(db, "users", auth.currentUser.uid)
        const snap = await getDoc(userRef)
        
        if (snap.exists()) {
          const userRole = snap.data().role || "user"
          setRole(userRole)
          
          // If not authorized to create events, redirect
          if (userRole !== 'admin' && userRole !== 'organizer') {
            navigate('/')
          }
        } else {
          // Initialize user document if it doesn't exist
          await setDoc(userRef, {
            uid: auth.currentUser.uid,
            email: auth.currentUser.email,
            role: "user",
            createdAt: serverTimestamp()
          })
          setRole("user")
          navigate('/')
        }
      } catch (err) {
        console.error("Error fetching role:", err)
        setError("Failed to verify permissions. Please try again.")
        setRole("user")
      }
    }
    fetchAndInitRole()
  }, [navigate])

  async function onSubmit(data) {
  setLoading(true)
  setError(null)
  setSuccess(null)
  console.log('Submitting event data:', data)

  // Validate location data for offline/hybrid events
  if (data.mode !== 'Online') {
    if (!data.location) {
      setError('Location name is required for offline/hybrid events')
      setLoading(false)
      return
    }
    if (!data.lat || !data.lng) {
      setError('Latitude and longitude are required for offline/hybrid events')
      setLoading(false)
      return
    }
    const lat = parseFloat(data.lat)
    const lng = parseFloat(data.lng)
    if (lat < -90 || lat > 90) {
      setError('Latitude must be between -90 and 90 degrees')
      setLoading(false)
      return
    }
    if (lng < -180 || lng > 180) {
      setError('Longitude must be between -180 and 180 degrees')
      setLoading(false)
      return
    }
  }

    try {
      if (!auth.currentUser) {
        throw new Error("You must be logged in to create an event.")
      }
      if (role !== "admin" && role !== "organizer") {
        throw new Error("Only admins and organizers can create events.")
      }

      // Validate and set visibility
      if (!data.visibility) {
        data.visibility = 'Private' // Default to private
      }

      // ✅ Upload poster if exists
      let posterUrl = ""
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

      // ✅ Save event in Firestore
      let docRef = null;
      try {
        docRef = await addDoc(collection(db, "events"), {
          title: data.title,
          category: data.category || "General",
          summary: data.summary || "",
          mode: data.mode || "Offline",
          location: {
            name: data.location,
            coordinates: (data.mode === 'Online') ? null : {
              latitude: parseFloat(data.lat),
              longitude: parseFloat(data.lng)
            }
          },
          start: data.start ? new Date(data.start) : null,
          end: data.end ? new Date(data.end) : null,
          posterUrl,
          visibility: data.visibility || "Public",
          tags: data.tags ? data.tags.split(",").map((t) => t.trim()) : [],
          attendees: [],
          maxTeamSize: parseInt(data.maxTeamSize) || 0, // 0 means no team size limit
          createdBy: auth.currentUser.uid,
          createdByRole: role,
          createdAt: serverTimestamp(),
          verified: false,
        });
        console.log('Event created with ID:', docRef.id);
      } catch (firestoreError) {
        console.error('Firestore addDoc error:', firestoreError);
        setError('Failed to create event in Firestore: ' + (firestoreError.message || firestoreError.code));
        setLoading(false);
        return;
      }

  reset()
  setPosterPreview(null)
  setUploadProgress(0)
  setSuccess("Event created successfully!")
  setTimeout(() => navigate(`/event/${docRef.id}`), 1500)
    } catch (err) {
      console.error("Event creation failed:", err)
      setError(err.message || "Failed to create event. Try again.")
    } finally {
      setLoading(false)
    }
  }

  // 🔹 Role gating
  if (role === null) {
    return <div className="text-gray-500 p-6">Checking permissions…</div>
  }
  if (role !== "admin" && role !== "organizer") {
    return (
      <div className="text-center py-10 text-red-600 font-medium">
        ❌ You don’t have permission to create events.
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl md:text-3xl font-bold mb-6">Create a New Event</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="card-p space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-red-100 text-red-700 text-sm">
            {error}
          </div>
        )}
        {success && (
          <div className="p-3 rounded-lg bg-green-100 text-green-700 text-sm">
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

          {/* Team Size Limit */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Maximum Team Size
            </label>
            <input
              type="number"
              min="1"
              {...register("maxTeamSize", { required: true, min: 1 })}
              className="input w-full"
              placeholder="Enter maximum number of members allowed per team"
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
              {...register("location", { 
                required: "Location name is required for offline/hybrid events" 
              })}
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
                {...register("lat", { 
                  required: "Latitude is required for offline/hybrid events",
                  min: { value: -90, message: "Latitude must be between -90 and 90" },
                  max: { value: 90, message: "Latitude must be between -90 and 90" }
                })}
                placeholder="Ex: 28.7041"
              />
              <p className="text-xs text-gray-500 mt-1">Enter a value between -90 and 90</p>
            </div>
            <div>
              <label className="label">Longitude *</label>
              <input
                className="input"
                type="number"
                step="any"
                {...register("lng", { 
                  required: "Longitude is required for offline/hybrid events",
                  min: { value: -180, message: "Longitude must be between -180 and 180" },
                  max: { value: 180, message: "Longitude must be between -180 and 180" }
                })}
                placeholder="Ex: 77.1025"
              />
              <p className="text-xs text-gray-500 mt-1">Enter a value between -180 and 180</p>
            </div>
          </div>

          {/* Help text for finding coordinates */}
          <div className="bg-blue-50 p-3 rounded-lg text-sm text-blue-700">
            <p>💡 Tip: To find coordinates for a location:</p>
            <ol className="list-decimal ml-4 mt-1 space-y-1">
              <li>Go to Google Maps</li>
              <li>Right-click on your location</li>
              <li>The coordinates will appear at the top of the menu</li>
            </ol>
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
          <label className="label">Poster (optional)</label>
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

        {/* Submit */}
        <div className="flex justify-end">
          <button disabled={loading} className="btn-primary">
            {loading ? "Creating…" : "Create Event"}
          </button>
        </div>
      </form>
    </div>
  )
}
