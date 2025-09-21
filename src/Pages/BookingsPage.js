// src/Pages/BookingsPage.jsx
import React, { useEffect, useState } from "react";
import axiosInstance from "../Utils/axiosInstance"; // unchanged logic
import { useNavigate } from "react-router-dom";

const BookingsPage = () => {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);
  const [previewBooking, setPreviewBooking] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const jwt = localStorage.getItem("jwt");
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const userId = user?.id;

  // Theme (presentation only) — read the same uiTheme key used elsewhere
  const [theme, setTheme] = useState(() => localStorage.getItem("uiTheme") || "light");

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "uiTheme") {
        setTheme(e.newValue || "light");
      }
    };
    window.addEventListener("storage", onStorage);

    const poll = setInterval(() => {
      const t = localStorage.getItem("uiTheme") || "light";
      if (t !== theme) setTheme(t);
    }, 400);

    return () => {
      window.removeEventListener("storage", onStorage);
      clearInterval(poll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ensure body background follows theme so full viewport is consistent
  useEffect(() => {
    const dark = "#071225"; // page background in dark mode
    const light = "#ffffff";
    const prev = document.body.style.background;
    const prevColor = document.body.style.color;
    document.body.style.background = theme === "dark" ? dark : light;
    document.body.style.color = theme === "dark" ? "#e6eef8" : "#111827";
    document.body.style.transition = "background-color 220ms ease, color 220ms ease";
    return () => {
      // restore previous if necessary (keeps behavior predictable on unmount)
      document.body.style.background = prev || "";
      document.body.style.color = prevColor || "";
    };
  }, [theme]);

  // Helper for display
  const fmt = (iso) => {
    try {
      return new Date(iso).toLocaleDateString("en-IN");
    } catch {
      return iso;
    }
  };

  // Fetch bookings (logic unchanged)
  const fetchBookings = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axiosInstance.get(`/booking/user/${userId}`, {
        headers: {
          Authorization: `Bearer ${jwt}`,
        },
      });
      setBookings(res.data || []);
    } catch (err) {
      console.error("Failed to fetch bookings:", err?.response ?? err);
      if (err?.response?.status === 401) {
        navigate("/login");
        return;
      }
      setError("Failed to fetch bookings.");
    } finally {
      setLoading(false);
    }
  };

  // Cancel booking (logic kept exactly)
  const handleCancel = async (booking) => {
    if (!booking) return;
    if (!window.confirm("Are you sure you want to cancel this booking?")) return;

    setCancellingId(booking.id);
    try {
      const resp = await axiosInstance.put(
        `/booking/cancel/${userId}/${booking.id}`,
        {},
        { headers: { Authorization: `Bearer ${jwt}` } }
      );

      const updatedBooking = resp?.data;
      if (updatedBooking && updatedBooking.id) {
        setBookings((prev) => prev.map((b) => (b.id === updatedBooking.id ? updatedBooking : b)));
      } else {
        await fetchBookings();
      }

      const carId = (updatedBooking?.car?.id ?? booking.car?.id);
      if (carId) {
        try {
          await axiosInstance.get(`/getcars/get/${carId}`);
        } catch (carErr) {
          console.warn("Failed to refresh car:", carErr);
        }
      }

      alert("Booking cancelled successfully!");
    } catch (err) {
      console.error("Cancel failed response:", err?.response ?? err);
      if (err?.response) {
        alert(`Failed to cancel booking: ${err.response.data?.message || err.message}`);
        if (err.response.status === 401) navigate("/login");
      } else {
        alert("Failed to cancel booking. Please try again.");
      }
    } finally {
      setCancellingId(null);
    }
  };

  useEffect(() => {
    if (!userId || !jwt) {
      navigate("/login");
      return;
    }
    fetchBookings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, jwt]);

  // Preview modal
  const openPreview = (booking) => {
    setPreviewBooking(booking);
    setPreviewOpen(true);
  };
  const closePreview = () => {
    setPreviewOpen(false);
    setPreviewBooking(null);
  };

  // Theme variables for inline style usage
  const isDark = theme === "dark";
  const vars = {
    pageBg: isDark ? "#071225" : "#ffffff",
    cardBg: isDark ? "#0b1220" : "#ffffff",
    muted: isDark ? "#93a4b6" : "#6c757d",
    text: isDark ? "#e6eef8" : "#111827",
    accent: isDark ? "#60a5fa" : "#0d6efd",
    surface: isDark ? "#07182a" : "#f8fafc",
  };

  if (loading)
    return (
      <div className="container my-5" style={{ color: vars.text }}>
        <div className="d-flex flex-column align-items-center">
          <div className="spinner-border text-primary" role="status" aria-hidden="true"></div>
          <div className="mt-3 text-muted">Loading bookings...</div>
        </div>
      </div>
    );

  if (error)
    return (
      <div className="container my-5" style={{ color: vars.text }}>
        <div className="alert alert-danger text-center mb-0">{error}</div>
      </div>
    );

  return (
   <div style={{ minHeight: "80vh", paddingBottom: 48, background: vars.pageBg }}>
  {/* Theme CSS for page */}
  <style>{`
    .page-card {
      background: ${vars.cardBg};
      color: ${vars.text};
      border-radius: 12px;
      transition: transform 0.3s ease, box-shadow 0.3s ease;
      overflow: hidden;
    }
    .page-card:hover {
      transform: translateY(-5px);
      box-shadow: 0 20px 40px rgba(0,0,0,0.3);
    }
    .muted {
      color: ${vars.muted};
    }
    .booking-badge {
      border-radius: 50px;
      font-weight: 700;
      padding: 0.4rem 0.85rem;
      text-transform: uppercase;
      font-size: 0.8rem;
    }
    .card-img-box {
      background: ${vars.surface};
      border-radius: 12px;
      overflow: hidden;
      transition: transform 0.3s ease;
    }
    .card-img-box img:hover {
      transform: scale(1.05);
    }
    .modal-backdrop-custom {
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.6);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1200;
      animation: fadeIn 0.25s ease;
    }
    .modal-panel {
      width: 92%;
      max-width: 920px;
      max-height: 84vh;
      overflow: auto;
      border-radius: 15px;
      padding: 24px;
      background: ${vars.cardBg};
      box-shadow: 0 20px 50px rgba(0,0,0,0.5);
      color: ${vars.text};
      animation: slideIn 0.3s ease;
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes slideIn {
      from { transform: translateY(-20px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
    .btn-light:hover {
      background: ${vars.accent};
      color: #fff;
    }
  `}</style>

  <div className="container my-5">
    <div className="d-flex justify-content-between align-items-center mb-4">
      <h2 className="m-0" style={{ color: vars.text }}>My Bookings</h2>
      <small className="text-muted" style={{ color: vars.muted }}>
        {bookings.length} booking{bookings.length !== 1 ? "s" : ""}
      </small>
    </div>

    {bookings.length > 0 ? (
      <div className="row gy-4">
        {bookings.map((booking) => (
          <div key={booking.id} className="col-12 col-md-6 col-lg-4">
            <div className="page-card shadow-sm">
              <div className="card-body d-flex flex-column h-100">
                <div className="card-img-box mb-3">
                  <img
                    src={booking.car?.imageUrl || booking.car?.image || "https://via.placeholder.com/320x180?text=No+Image"}
                    alt={`${booking.car?.brand} ${booking.car?.model}`}
                    style={{ width: "100%", height: 180, objectFit: "cover" }}
                  />
                </div>
                <h5 style={{ color: vars.text }}>{booking.car?.brand} {booking.car?.model}</h5>
                <div className="text-muted small mb-2 muted">
                  {booking.car?.carType && <span className="me-2">{booking.car.carType}</span>}
                  {booking.car?.location && <span className="me-2">{booking.car.location}</span>}
                  {booking.car?.year && <span>{booking.car.year}</span>}
                </div>

                <div className="mt-auto d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <span
                    className="booking-badge"
                    style={{
                      background: booking.status === "ACTIVE" ? "#38b000" : booking.status === "PENDING_APPROVAL" ? "#ffb703" : "#6c757d",
                      color: booking.status === "PENDING_APPROVAL" ? "#111" : "#fff",
                    }}
                  >
                    {booking.status}
                  </span>
                  <div className="d-flex gap-2 flex-wrap">
                    <button
                      className="btn btn-light btn-sm"
                      onClick={() => openPreview(booking)}
                    >
                      Preview
                    </button>
                    {booking.status === "PENDING_APPROVAL" && (
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleCancel(booking)}
                        disabled={cancellingId === booking.id}
                      >
                        {cancellingId === booking.id ? "Cancelling..." : "Cancel"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    ) : (
      <div className="text-center py-5" style={{ color: vars.muted }}>
        <h5>You have no bookings yet.</h5>
        <p className="small">Browse cars and create your first booking.</p>
      </div>
    )}
  </div>

  {/* Preview modal */}
  {previewOpen && previewBooking && (
    <div className="modal-backdrop-custom" onClick={(e) => e.target.classList.contains("modal-backdrop-custom") && closePreview()}>
      <div className="modal-panel">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5>Booking Preview</h5>
          <button className="btn btn-sm btn-outline-secondary" onClick={closePreview}>Close</button>
        </div>
        <div className="row g-3">
          <div className="col-12 col-md-5">
            <img
              src={previewBooking.car?.imageUrl || previewBooking.car?.image}
              alt={`${previewBooking.car?.brand} ${previewBooking.car?.model}`}
              className="img-fluid rounded"
            />
          </div>
          <div className="col-12 col-md-7">
            <h5>{previewBooking.car?.brand} {previewBooking.car?.model}</h5>
            <p className="small text-muted">{previewBooking.car?.carType} · {previewBooking.car?.location || "N/A"} · {previewBooking.car?.year || ""}</p>
            <dl className="row">
              <dt className="col-4">From</dt><dd className="col-8">{fmt(previewBooking.startDate)}</dd>
              <dt className="col-4">To</dt><dd className="col-8">{fmt(previewBooking.endDate)}</dd>
              <dt className="col-4">Total</dt><dd className="col-8">₹{previewBooking.totalPrice}</dd>
              <dt className="col-4">Status</dt><dd className="col-8">{previewBooking.status}</dd>
            </dl>
            <div className="d-flex gap-2 flex-wrap">
              {/* <button className="btn btn-primary btn-sm" onClick={() => {closePreview(); navigate(`/booking/${previewBooking.id}`)}}>Open Details</button> */}
              {previewBooking.status === "PENDING_APPROVAL" && (
                <button className="btn btn-danger btn-sm" onClick={() => {closePreview(); handleCancel(previewBooking)}}>Cancel</button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )}
</div>

  );
};

export default BookingsPage;
