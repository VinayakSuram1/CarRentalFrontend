// src/Pages/BookCar.jsx
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "../Utils/axiosInstance"; // use centralized instance so jwt is auto-attached

const todayIso = (() => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
})();

function calcDaysInclusive(startIso, endIso) {
  const s = new Date(startIso);
  const e = new Date(endIso);
  // compute full days difference (end - start) / ms; treat partial days as whole days
  const diffMs = e.setHours(0, 0, 0, 0) - s.setHours(0, 0, 0, 0);
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return days;
}

export default function BookCar() {
  const { id } = useParams(); // car id
  const navigate = useNavigate();

  const [car, setCar] = useState(null);
  const [loading, setLoading] = useState(true);

  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [totalPrice, setTotalPrice] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // load car
  useEffect(() => {
    let mounted = true;
    (async function load() {
      try {
        const res = await axiosInstance.get(`/getcars/get/${id}`);
        if (mounted) setCar(res.data);
      } catch (err) {
        console.error("Failed to fetch car:", err);
        if (mounted) setError("Failed to load car details.");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => (mounted = false);
  }, [id]);

  // recompute total price when dates or car change
  useEffect(() => {
    if (!car || !startDate || !endDate) {
      setTotalPrice(0);
      return;
    }
    try {
      const days = calcDaysInclusive(startDate, endDate);
      const validDays = days > 0 ? days : 0;
      const price = validDays * (Number(car.rentPerDay ?? 0));
      setTotalPrice(price);
    } catch (e) {
      setTotalPrice(0);
    }
  }, [car, startDate, endDate]);

  // computed minimum end date (next day after start)
  const minEndDate =
    startDate &&
    new Date(new Date(startDate).getTime() + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

  // booking handler
  async function handleBooking() {
    setError("");
    if (!car) {
      setError("Car information is missing.");
      return;
    }
    if (car.available === false) {
      setError("This car is currently unavailable.");
      return;
    }

    const user = JSON.parse(localStorage.getItem("user") || "null");
    const jwt = localStorage.getItem("jwt");
    if (!user || !user.id || !jwt) {
      // redirect to login and come back here after login
      navigate(`/login?redirect=${encodeURIComponent(`/book/${id}`)}`);
      return;
    }

    // validations
    if (!startDate || !endDate) {
      setError("Please select both start and end dates.");
      return;
    }
    const s = new Date(startDate);
    const e = new Date(endDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    s.setHours(0, 0, 0, 0);

    if (s < today) {
      setError("Start date cannot be in the past.");
      return;
    }
    if (e <= s) {
      setError("End date must be after start date.");
      return;
    }

    setSubmitting(true);
    try {
      // POST /booking/rent/{userid}/{carid}?startDate=...&endDate=...
      const resp = await axiosInstance.post(
        `/booking/rent/${user.id}/${car.id}`,
        null,
        { params: { startDate, endDate } }
      );

      // backend should return booking object; prefer that
      const bookingFromServer = resp?.data;
      const booking = bookingFromServer && bookingFromServer.id
        ? bookingFromServer
        : {
            id: bookingFromServer?.id || null,
            car,
            startDate,
            endDate,
            totalPrice,
            status: bookingFromServer?.status || "PENDING_APPROVAL",
          };

      // Navigate to booking confirmation; pass booking in state
      navigate("/booking-confirmation", { state: { booking } });
    } catch (err) {
      console.error("Booking error:", err);
      const msg =
        err?.response?.data?.message ||
        (typeof err?.response?.data === "string" ? err.response.data : null) ||
        err.message ||
        "Failed to create booking. Please try again.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  if (!car) {
    return <div className="container py-5 text-center text-danger">Car not found.</div>;
  }

  return (
    <div className="container my-5">
      <div className="card shadow-sm overflow-hidden">
        <div className="row g-0">
          {/* Image column */}
          <div className="col-md-6">
            <div className="position-relative h-100" style={{ minHeight: 320 }}>
              <img
                src={car.imageUrl || car.image || "https://via.placeholder.com/800x450?text=No+Image"}
                alt={`${car.brand} ${car.model}`}
                className="img-fluid h-100 w-100 object-fit-cover"
                style={{ objectFit: "cover" }}
              />
              {/* subtle overlay label */}
              <div className="position-absolute top-0 start-0 m-3">
                <span className="badge bg-dark bg-opacity-75 text-white">
                  {car.carType || "N/A"}
                </span>
              </div>
              <div className="position-absolute bottom-0 start-0 m-3">
                <span className={`badge ${car.available ? "bg-success" : "bg-danger"} shadow-sm`}>
                  {car.available ? "Available" : "Unavailable"}
                </span>
              </div>
            </div>
          </div>

          {/* Info / booking column */}
          <div className="col-md-6">
            <div className="card-body d-flex flex-column h-100">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <h3 className="h5 fw-bold mb-1">{car.brand} {car.model}</h3>
                  <p className="text-muted mb-0 small">{car.carType} · {car.year}</p>
                </div>
                <div className="text-end">
                  <div className="h5 text-success fw-bold mb-1">₹{car.rentPerDay ?? 0}/day</div>
                  <small className="text-muted d-block">Location: {car.location || "N/A"}</small>
                </div>
              </div>

              <hr className="my-3" />

              <div className="mb-3">
                <div className="card p-3 bg-light border-0">
                  <div className="row g-2 align-items-center">
                    <div className="col-12 col-sm-6">
                      <label className="form-label small mb-1">Start date</label>
                      <div className="input-group">
                        <span className="input-group-text bg-white border-end-0">
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                            <path d="M3.5 0a.5.5 0 0 1 .5.5V1h8V.5a.5.5 0 0 1 1 0V1h.5A1.5 1.5 0 0 1 15 2.5V14a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V2.5A1.5 1.5 0 0 1 2.5 1H3V.5A.5.5 0 0 1 3.5 0z"/>
                            <path d="M1 5v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V5H1z"/>
                          </svg>
                        </span>
                        <input
                          type="date"
                          className="form-control"
                          value={startDate}
                          min={todayIso}
                          onChange={(e) => {
                            setStartDate(e.target.value);
                            // reset end date if it's now invalid
                            setEndDate("");
                          }}
                        />
                      </div>
                    </div>

                    <div className="col-12 col-sm-6">
                      <label className="form-label small mb-1">End date</label>
                      <div className="input-group">
                        <span className="input-group-text bg-white border-end-0">
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                            <path d="M8 0a2 2 0 0 1 2 2v1h.5A1.5 1.5 0 0 1 12 4.5V6h1v1h-8V6h1V4.5A1.5 1.5 0 0 1 6.5 3H7V2a2 2 0 0 1 1-2z"/>
                            <path d="M1 7h14v6.5A1.5 1.5 0 0 1 13.5 15H2.5A1.5 1.5 0 0 1 1 13.5V7z"/>
                          </svg>
                        </span>
                        <input
                          type="date"
                          className="form-control"
                          value={endDate}
                          min={minEndDate || todayIso}
                          onChange={(e) => setEndDate(e.target.value)}
                          disabled={!startDate}
                        />
                      </div>
                    </div>
                  </div>

                  {startDate && endDate && (
                    <div className="row mt-3">
                      <div className="col-6">
                        <small className="text-muted">Days</small>
                        <div className="fw-semibold">{calcDaysInclusive(startDate, endDate)}</div>
                      </div>
                      <div className="col-6 text-end">
                        <small className="text-muted">Total</small>
                        <div className="h6 text-primary fw-bold">₹{totalPrice}</div>
                      </div>
                    </div>
                  )}

                  {error && <div className="mt-3 text-danger small">{error}</div>}
                </div>
              </div>

              <div className="mt-auto d-flex gap-2">
                <button
                  className="btn btn-success flex-grow-1 d-flex align-items-center justify-content-center"
                  onClick={handleBooking}
                  disabled={submitting || !startDate || !endDate || car.available === false}
                >
                  {submitting ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                      Booking...
                    </>
                  ) : (
                    "Confirm Booking"
                  )}
                </button>

                <button
                  className="btn btn-outline-secondary"
                  onClick={() => navigate(-1)}
                  disabled={submitting}
                >
                  Cancel
                </button>
              </div>

              <div className="mt-3 small text-muted">
                <strong>Note:</strong> Booking will be submitted and is subject to availability and approval.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
