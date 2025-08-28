import { useForm } from "react-hook-form";
import {
  createUserWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { auth, db } from "../firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { toast } from "react-hot-toast";

export default function RegisterUser() {
  const { register, handleSubmit, reset, watch } = useForm({
    defaultValues: {
      accountType: "user", // Default account type
    },
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  // Watch accountType to show/hide college fields
  const accountType = watch("accountType");

  async function onSubmit(data) {
    setLoading(true);
    setError(null);

    try {
      // 1️⃣ Create user in Firebase Auth
      const userCred = await createUserWithEmailAndPassword(
        auth,
        data.email,
        data.password
      );

      // 2️⃣ Add display name to Auth profile
      const fullName = `${data.firstName} ${data.lastName}`.trim();
      await updateProfile(userCred.user, { displayName: fullName });

      // 3️⃣ Save user info + role in Firestore
      const userData = {
        uid: userCred.user.uid,
        firstName: data.firstName,
        lastName: data.lastName,
        fullName: fullName,
        email: data.email,
        phone: data.phone || null,
        dateOfBirth: data.dateOfBirth || null,
        gender: data.gender || "preferNotToSay",
        role: "user", // Always 'user' on registration
        createdAt: serverTimestamp(),
        profileType: data.accountType,
        college:
          data.accountType === "organizer"
            ? {
                name: data.collegeName,
                position: data.position,
                department: data.department,
              }
            : null,
      };

      await setDoc(doc(db, "users", userCred.user.uid), userData);

      // 4️⃣ If organizer, create request
      if (data.accountType === "organizer") {
        await setDoc(doc(db, "organizerRequests", userCred.user.uid), {
          userId: userCred.user.uid,
          fullName: fullName,
          email: data.email,
          collegeName: data.collegeName,
          position: data.position,
          department: data.department,
          status: "pending",
          requestedAt: serverTimestamp(),
          reviewedAt: null,
          reviewedBy: null,
          comments: null,
        });

        toast.success(
          "Registration successful! Your organizer request has been submitted and is pending review."
        );
        navigate("/request-pending");
      } else {
        toast.success("Registration successful! Welcome to the platform.");
        navigate("/user-dashboard");
      }

      // 5️⃣ Reset form
      reset();
    } catch (err) {
      console.error(err);
      if (err.code === "auth/email-already-in-use") {
        setError("This email is already registered. Please log in.");
      } else if (err.code === "auth/weak-password") {
        setError("Password should be at least 6 characters.");
      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else {
        setError(err.message);
      }
    }

    setLoading(false);
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="card-p w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">Create Account</h1>
          <p className="text-gray-600 text-sm">
            Sign up to start discovering or managing events
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-100 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Account Type Selection */}
          <div className="space-y-2">
            <label className="label">I want to</label>
            <div className="grid grid-cols-2 gap-4">
              <label
                className={`flex items-center justify-center p-4 rounded-lg border cursor-pointer ${
                  accountType === "user"
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200"
                }`}
              >
                <input
                  type="radio"
                  className="hidden"
                  value="user"
                  {...register("accountType")}
                />
                <div className="text-center">
                  <div className="font-medium">Join Events</div>
                  <div className="text-sm text-gray-500">
                    Attend college events
                  </div>
                </div>
              </label>

              <label
                className={`flex items-center justify-center p-4 rounded-lg border cursor-pointer ${
                  accountType === "organizer"
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200"
                }`}
              >
                <input
                  type="radio"
                  className="hidden"
                  value="organizer"
                  {...register("accountType")}
                />
                <div className="text-center">
                  <div className="font-medium">Create Events</div>
                  <div className="text-sm text-gray-500">For my college</div>
                </div>
              </label>
            </div>
          </div>

          {/* Basic Information */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">First Name</label>
              <input
                className="input"
                {...register("firstName", {
                  required: "First name is required",
                })}
                placeholder="First name"
              />
            </div>
            <div>
              <label className="label">Last Name</label>
              <input
                className="input"
                {...register("lastName", {
                  required: "Last name is required",
                })}
                placeholder="Last name"
              />
            </div>
          </div>

          <div>
            <label className="label">Email</label>
            <input
              className="input"
              type="email"
              {...register("email", {
                required: "Email is required",
                pattern: {
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: "Invalid email address",
                },
              })}
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="label">Phone Number</label>
            <input
              className="input"
              type="tel"
              {...register("phone", {
                pattern: {
                  value: /^[0-9]{10}$/,
                  message: "Please enter a valid 10-digit phone number",
                },
              })}
              placeholder="Phone number (optional)"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Date of Birth</label>
              <input
                className="input"
                type="date"
                {...register("dateOfBirth")}
              />
            </div>
            <div>
              <label className="label">Gender</label>
              <select className="input" {...register("gender")}>
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="preferNotToSay">Prefer not to say</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label">Password</label>
            <input
              className="input"
              type="password"
              {...register("password", {
                required: "Password is required",
                minLength: {
                  value: 6,
                  message: "Password must be at least 6 characters",
                },
                pattern: {
                  value: /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{6,}$/,
                  message:
                    "Password must contain at least one letter and one number",
                },
              })}
              placeholder="••••••••"
            />
          </div>

          {/* Organizer Specific Fields */}
          {accountType === "organizer" && (
            <div className="space-y-4 border-t pt-4">
              <h3 className="font-medium">College Information</h3>

              <div>
                <label className="label">College Name</label>
                <input
                  className="input"
                  {...register("collegeName", {
                    required:
                      accountType === "organizer"
                        ? "College name is required"
                        : false,
                  })}
                  placeholder="Enter your college name"
                />
              </div>

              <div>
                <label className="label">Position</label>
                <input
                  className="input"
                  {...register("position", {
                    required:
                      accountType === "organizer"
                        ? "Position is required"
                        : false,
                  })}
                  placeholder="e.g., Professor, Student Council Member"
                />
              </div>

              <div>
                <label className="label">Department</label>
                <input
                  className="input"
                  {...register("department", {
                    required:
                      accountType === "organizer"
                        ? "Department is required"
                        : false,
                  })}
                  placeholder="e.g., Computer Science"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full"
          >
            {loading ? "Creating account…" : "Create Account"}
          </button>

          {accountType === "organizer" && (
            <p className="text-sm text-gray-600 text-center mt-4">
              Your organizer request will be reviewed by our admins. We'll
              notify you once it's approved.
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
