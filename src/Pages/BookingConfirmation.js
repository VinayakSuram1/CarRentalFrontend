// src/Pages/BookingConfirmation.jsx
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axiosInstance from "../Utils/axiosInstance";

export default function BookingConfirmation() {
  const location = useLocation();
  const navigate = useNavigate();

  // Expect booking object passed via location.state.booking
  const initialBooking = location.state?.booking || null;

  const [booking, setBooking] = useState(initialBooking);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!booking) {
      setMessage("Booking details not found. If you just booked, you should be redirected here with booking data. You can also visit My Bookings.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // helper to dynamically load Razorpay checkout script
  function loadRazorpayScript() {
    return new Promise((resolve, reject) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => reject(new Error("Failed to load Razorpay SDK"));
      document.body.appendChild(script);
    });
  }

  async function handleRazorpayPay() {
    setError("");
    setMessage("");

    if (!booking || !booking.id) {
      setError("Booking missing. Please go back to the booking page.");
      return;
    }

    setProcessing(true);
    try {
      // 1) Create order on server (returns order details + keyId)
      const resp = await axiosInstance.post(`/booking/payment/order/${booking.id}`);
      const data = resp.data;
      if (!data || !data.order) {
        throw new Error("Failed to create payment order");
      }

      const order = data.order;
      const keyId = data.keyId || (data.order && data.order.key) || null;
      // amount is returned in paise
      const amountPaise = order.amount;

      // 2) Load Razorpay script
      await loadRazorpayScript();

      // 3) Open checkout
      const options = {
        key: keyId,
        amount: amountPaise, // in paise
        currency: order.currency || "INR",
        name: booking.car?.brand + " " + booking.car?.model,
        description: `Booking #${booking.id}`,
        order_id: order.id,
        handler: async function (response) {
          // response: { razorpay_payment_id, razorpay_order_id, razorpay_signature }
          try {
            setProcessing(true);
            const payload = {
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature
            };

            const confirmResp = await axiosInstance.post(`/booking/payment/confirm/${booking.id}`, payload);
            const updated = confirmResp.data;
            setMessage("Payment successful — booking is awaiting admin approval.");
            if (updated && updated.id) setBooking(updated);

            // redirect to bookings after a short delay
            setTimeout(() => navigate("/bookings"), 1200);
          } catch (err) {
            console.error("Payment confirmation failed:", err);
            const msg = err?.response?.data?.message || err?.message || "Failed to confirm payment with server.";
            setError(msg);
          } finally {
            setProcessing(false);
          }
        },
        prefill: {
          name: booking.user?.fullname || booking.user?.name || "",
          email: booking.user?.email || "",
        },
        notes: {
          bookingId: String(booking.id)
        },
        theme: {
          color: "#0d6efd"
        }
      };

      const rzp = new window.Razorpay(options);

      rzp.on("payment.failed", function (response) {
        console.error("Razorpay payment failed:", response);
        const errMsg = response.error?.description || "Payment failed or was cancelled.";
        setError(errMsg);
        setProcessing(false);
      });

      // open checkout
      rzp.open();
    } catch (err) {
      console.error("Razorpay flow error:", err);
      const msg = err?.response?.data?.message || err?.message || "Failed to initiate payment.";
      setError(msg);
      setProcessing(false);
    }
  }

  const backToHome = () => navigate("/");

  return (
    <div className="container my-5">
      <div className="card shadow-sm mx-auto" style={{ maxWidth: 920 }}>
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-start mb-3">
            <div>
              <h4 className="mb-1">Booking Confirmation</h4>
              <small className="text-muted">Review your booking details and proceed to payment</small>
            </div>
            <div className="text-end">
              <div className="fw-semibold">Status:</div>
              <div>
                <span className={`badge ${booking?.status === "ACTIVE" ? "bg-success" : booking?.status === "PENDING_APPROVAL" ? "bg-warning text-dark" : "bg-secondary"}`}>
                  {booking?.status || "UNKNOWN"}
                </span>
              </div>
            </div>
          </div>

          {!booking ? (
            <div className="py-4 text-center">
              <p className="mb-3">{message}</p>
              <div className="d-flex justify-content-center gap-2">
                <button className="btn btn-primary" onClick={() => navigate("/bookings")}>My Bookings</button>
                <button className="btn btn-outline-secondary" onClick={backToHome}>Home</button>
              </div>
            </div>
          ) : (
            <>
              <div className="row g-3">
                <div className="col-md-5">
                  <div style={{ height: 200, overflow: "hidden", borderRadius: 8, background: "#f5f7fa" }}>
                    <img
                      src={booking.car?.imageUrl || booking.car?.image || "https://via.placeholder.com/800x450?text=No+Image"}
                      alt={`${booking.car?.brand || ""} ${booking.car?.model || ""}`}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  </div>
                </div>

                <div className="col-md-7">
                  <h5 className="mb-1">{booking.car?.brand} {booking.car?.model}</h5>
                  <div className="text-muted small mb-2">{booking.car?.carType || ""} · {booking.car?.location || ""}</div>

                  <dl className="row">
                    <dt className="col-4">From</dt>
                    <dd className="col-8">{booking.startDate}</dd>

                    <dt className="col-4">To</dt>
                    <dd className="col-8">{booking.endDate}</dd>

                    <dt className="col-4">Days</dt>
                    <dd className="col-8">{booking.startDate && booking.endDate ? (() => {
                      try {
                        const s = new Date(booking.startDate); const e = new Date(booking.endDate);
                        const diff = Math.ceil((e.setHours(0,0,0,0) - s.setHours(0,0,0,0)) / (1000*60*60*24));
                        return diff > 0 ? diff : 1;
                      } catch { return "-" }
                    })() : "-"}</dd>

                    <dt className="col-4">Total</dt>
                    <dd className="col-8">₹{booking.totalPrice}</dd>

                    <dt className="col-4">Payment</dt>
                    <dd className="col-8">{booking.paymentProvider ? `${booking.paymentProvider} (${booking.paymentId || "—"})` : "Not paid"}</dd>
                  </dl>

                  <div className="mt-3 d-flex gap-2">
                    <button
                      className="btn btn-primary"
                      onClick={handleRazorpayPay}
                      disabled={processing}
                    >
                      {processing ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                          Processing...
                        </>
                      ) : (
                        "Pay with Razorpay"
                      )}
                    </button>

                    <button className="btn btn-outline-secondary ms-auto" onClick={() => navigate("/bookings")}>
                      My Bookings
                    </button>
                  </div>

                  {message && <div className="alert alert-success mt-3">{message}</div>}
                  {error && <div className="alert alert-danger mt-3">{error}</div>}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
