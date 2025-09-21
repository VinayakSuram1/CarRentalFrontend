// src/Pages/Profile.jsx
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../Utils/axiosInstance";

export default function Profile() {
  const navigate = useNavigate();
  const jwt = localStorage.getItem("jwt");
  const storedUser = JSON.parse(localStorage.getItem("user") || "null");
  const userId = storedUser?.id || localStorage.getItem("userId");

  const [profile, setProfile] = useState(storedUser || null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  // UI theme state (presentation only)
  const [theme, setTheme] = useState(() => localStorage.getItem("uiTheme") || "light");

  useEffect(() => {
    if (!userId || !jwt) {
      navigate("/login");
      return;
    }
    let mounted = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const resB = await axiosInstance.get(`/booking/user/${userId}`);
        if (mounted) setBookings(Array.isArray(resB.data) ? resB.data : []);
      } catch (err) {
        console.error("Profile load failed:", err);
        setError("Failed to load profile or bookings.");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => (mounted = false);
  }, [jwt, userId, navigate]);

  // persist theme preference (presentation only)
  useEffect(() => {
    localStorage.setItem("uiTheme", theme);
  }, [theme]);

  const logout = () => {
    localStorage.removeItem("jwt");
    localStorage.removeItem("user");
    localStorage.removeItem("userId");
    navigate("/login");
  };

  const handleCancel = async (bookingId) => {
    if (!window.confirm("Cancel booking?")) return;
    setActionLoading(true);
    try {
      const res = await axiosInstance.put(`/booking/cancel/${userId}/${bookingId}`);
      const updated = res?.data;
      if (updated && updated.id) {
        setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      } else {
        const r = await axiosInstance.get(`/booking/user/${userId}`);
        setBookings(r.data || []);
      }
      alert("Booking cancelled");
    } catch (err) {
      console.error("Cancel failed:", err);
      alert(err?.response?.data?.message || "Cancel failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReturn = async (bookingId) => {
    if (!window.confirm("Return car now?")) return;
    setActionLoading(true);
    try {
      await axiosInstance.put(`/booking/return/${bookingId}`);
      const r = await axiosInstance.get(`/booking/user/${userId}`);
      setBookings(r.data || []);
      alert("Car returned");
    } catch (err) {
      console.error("Return failed:", err);
      alert(err?.response?.data?.message || "Return failed");
    } finally {
      setActionLoading(false);
    }
  };

  const activeCount = bookings.filter((b) => b.status === "ACTIVE").length;
  const pendingCount = bookings.filter((b) => b.status === "PENDING_APPROVAL").length;
  const cancelledCount = bookings.filter((b) => b.status === "CANCELLED").length;

  if (loading) return <div className="p-6 text-center">Loading profile...</div>;
  if (error) return <div className="p-6 text-center text-danger">{error}</div>;

  // presentational styles (no business logic changed)
  const styles = {
    avatar: { width: 96, height: 96, objectFit: "cover", transition: "transform .3s ease" },
    statCard: { flex: 1, borderRadius: 14, minHeight: 90 },
    statNumber: { fontSize: 22, fontWeight: 700 },
    bookingImg: { width: "100%", height: 120, objectFit: "cover", borderRadius: 10, background: "#f8f9fa" },
    profileCard: { borderRadius: 14 },
    badgeStyle: { borderRadius: 999, padding: ".35rem .65rem", fontWeight: 700 },
  };

  // color vars for theme
  const isDark = theme === "dark";
  const bg = isDark ? "#0f1724" : "#ffffff";
  const cardBg = isDark ? "#0b1220" : "#ffffff";
  const textColor = isDark ? "#e6eef8" : "#111827";
  const muted = isDark ? "#9aa8bd" : "#6c757d";
  const accent = isDark ? "#60a5fa" : "#0d6efd";
  const bookingBg = isDark ? "#071025" : "#f8f9fa";

  return (
    <div
      className={`container mt-5`}
      style={{
        color: textColor,
        background: bg,
        transition: "background-color 320ms ease, color 320ms ease",
        paddingBottom: 36,
      }}
    >
      {/* theme styles (presentation only) */}
      <style>{`
        :root {
          --bg: ${bg};
          --card-bg: ${cardBg};
          --text-color: ${textColor};
          --muted: ${muted};
          --accent: ${accent};
          --booking-bg: ${bookingBg};
        }

        .card-theme {
          background: var(--card-bg);
          color: var(--text-color);
          transition: background-color 320ms ease, color 320ms ease, box-shadow 220ms ease, transform 220ms ease;
        }

        .muted-theme { color: var(--muted); transition: color 320ms ease; }
        .accent-box { border-left: 6px solid var(--accent); transition: border-color 320ms ease; }
        .badge-accent { background: var(--accent); color: white; border-radius: 8px; padding: .25rem .5rem; font-weight:700; }

        .booking-img-bg { background: ${isDark ? "#082033" : "#f5f7fa"}; transition: background-color 320ms ease; }
        .avatar-hover { transition: transform .3s ease; }
        .avatar-hover:hover { transform: scale(1.05); }

        .stat-card { transition: transform .2s ease, box-shadow .2s ease; }
        .stat-card:hover { transform: translateY(-4px); box-shadow: 0 8px 20px rgba(0,0,0,0.06); }

        .booking-card { transition: transform .25s ease, box-shadow .25s ease; }
        .booking-card:hover { transform: translateY(-6px); box-shadow: 0 14px 30px rgba(0,0,0,0.08); }

        .btn-outline-theme { border-color: ${isDark ? "#334155" : "#ced4da"}; color: ${textColor}; transition: border-color 320ms ease, color 320ms ease; }
      `}</style>

      <div className="d-flex justify-content-end mb-3">
        <div className="d-flex align-items-center gap-2">
          <small className="muted-theme">Theme</small>
          <div className="btn-group" role="group" aria-label="Theme toggle">
            <button
              className={`btn btn-sm ${theme === "light" ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setTheme("light")}
            >
              Light
            </button>
            <button
              className={`btn btn-sm ${theme === "dark" ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setTheme("dark")}
            >
              Dark
            </button>
          </div>
        </div>
      </div>

      <div className="row g-4">
        {/* Left profile */}
        <div className="col-md-4">
          <div className="card p-4 shadow-sm card-theme" style={styles.profileCard}>
            <div className="d-flex flex-column align-items-center text-center">
              <img
                src={profile?.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.fullname || "User")}&background=E9ECEF&color=343A40`}
                alt="avatar"
                className="rounded-circle avatar-hover"
                style={styles.avatar}
              />
              <h5 className="mt-3" style={{ marginBottom: 0 }}>{profile?.fullname || "User"}</h5>
              <small className="d-block muted-theme">{profile?.email}</small>
              <small className="d-block muted-theme">Role: {profile?.role || "USER"}</small>
            </div>

            <hr style={{ borderColor: isDark ? "#1f2a37" : "#e9ecef" }} />

            <div>
              <p style={{ marginBottom: 8 }}>
                <span style={{ fontWeight: 700 }}>Driving License:</span>{" "}
                <span className="muted-theme">{profile?.drivingLicenseNumber || "N/A"}</span>
              </p>
              <p style={{ marginBottom: 8 }}>
                <span style={{ fontWeight: 700 }}>Phone:</span>{" "}
                <span className="muted-theme">{profile?.phone || "N/A"}</span>
              </p>
              <p style={{ marginBottom: 8 }}>
                <span style={{ fontWeight: 700 }}>Member since:</span>{" "}
                <span className="muted-theme">{profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : "N/A"}</span>
              </p>
            </div>

            <div className="d-grid gap-2 mt-3">
              {/* <button className="btn btn-outline-primary" onClick={() => navigate("/profile/edit")}>Edit Profile</button>
              <button className="btn btn-secondary" onClick={() => navigate("/change-password")}>Change Password</button> */}
              <button className="btn btn-danger" onClick={logout}>Logout</button>
            </div>
          </div>
        </div>

        {/* Right content */}
        <div className="col-md-8">
          {/* Stats row */}
          <div className="d-flex gap-3 mb-4">
            <div className="p-3 shadow-sm card-theme stat-card text-center" style={styles.statCard}>
              <div className="muted-theme small">Active</div>
              <div className="mt-2" style={styles.statNumber}>{activeCount}</div>
            </div>

            <div className="p-3 shadow-sm card-theme stat-card text-center" style={styles.statCard}>
              <div className="muted-theme small">Pending</div>
              <div className="mt-2" style={styles.statNumber}>{pendingCount}</div>
            </div>

            <div className="p-3 shadow-sm card-theme stat-card text-center" style={styles.statCard}>
              <div className="muted-theme small">Cancelled</div>
              <div className="mt-2" style={styles.statNumber}>{cancelledCount}</div>
            </div>
          </div>

          {/* Bookings card */}
          <div className="card p-3 shadow-sm card-theme accent-box">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0">My Bookings</h5>
              <small className="muted-theme">{bookings.length} bookings</small>
            </div>

            {bookings.length === 0 && <p className="muted-theme">You have no bookings yet.</p>}

            <div className="row g-3">
              {bookings.map((b) => {
                const start = new Date(b.startDate);
                const today = new Date(); today.setHours(0,0,0,0); start.setHours(0,0,0,0);
                const isCancellable = start > today && (b.status === "PENDING_APPROVAL" || b.status === "ACTIVE");

                // status classes (presentation only)
                const statusClass =
                  b.status === "ACTIVE" ? "bg-success text-white" :
                  b.status === "PENDING_APPROVAL" ? "bg-warning text-dark" :
                  "bg-secondary text-white";

                return (
                  <div key={b.id} className="col-12 col-md-6">
                    <div className="card p-3 shadow-sm h-100 booking-card card-theme" style={{ borderRadius: 12 }}>
                      <div className="booking-img-bg" style={{ borderRadius: 10, overflow: "hidden" }}>
                        <img
                          src={b.car?.imageUrl || b.car?.image || "https://via.placeholder.com/300x180"}
                          alt="car"
                          style={{ width: "100%", height: 160, objectFit: "cover", display: "block", transition: "opacity .25s ease" }}
                        />
                      </div>

                      <div className="mt-3 d-flex justify-content-between align-items-start">
                        <div>
                          <strong className="d-block" style={{ color: textColor }}>{b.car?.brand} {b.car?.model}</strong>
                          <div className="small muted-theme">From: {b.startDate} • To: {b.endDate}</div>
                        </div>

                        <div className="text-end">
                          <div className={`px-2 py-1 ${statusClass}`} style={{ borderRadius: 8, fontWeight: 700 }}>
                            {b.status}
                          </div>
                          <div className="small muted-theme mt-2">₹{b.totalPrice}</div>
                        </div>
                      </div>

                      <div className="mt-3 d-flex gap-2">
                        {isCancellable && (
                          <button
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => handleCancel(b.id)}
                            disabled={actionLoading}
                          >
                            Cancel
                          </button>
                        )}

                        {b.status === "ACTIVE" && (
                          <button
                            className="btn btn-outline-success btn-sm"
                            onClick={() => handleReturn(b.id)}
                            disabled={actionLoading}
                          >
                            Return Car
                          </button>
                        )}

                        <button
                          className="btn btn-outline-secondary btn-sm"
                          onClick={() => navigate(`/cars/${b.car?.id}`)}
                        >
                          View Car
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
