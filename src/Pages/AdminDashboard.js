// src/Pages/AdminDashboard.jsx
import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import axiosInstance from "../Utils/axiosInstance";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [view, setView] = useState("dashboard"); // dashboard | users | cars | bookings

  return (
    <div className="container-fluid">
      <div className="row flex-nowrap">
        {/* Sidebar */}
        <div className="col-auto col-md-3 col-xl-2 px-sm-2 px-0 bg-dark min-vh-100 shadow">
          <div className="d-flex flex-column align-items-sm-start px-3 pt-3 text-white h-100">
            <Link
              to="/admin-dashboard"
              className="d-flex align-items-center mb-3 mb-md-0 me-md-auto text-white text-decoration-none"
            >
              <span className="fs-4 fw-bold">🚗 ITV Admin</span>
            </Link>
            <hr className="text-secondary w-100" />
            <ul className="nav nav-pills flex-column mb-sm-auto mb-0 w-100">
              {[
                { key: "dashboard", label: "📊 Overview" },
                { key: "bookings", label: "📑 Bookings" },
                { key: "cars", label: "🚘 Cars" },
                { key: "users", label: "👥 Users" },
              ].map((item) => (
                <li key={item.key} className="nav-item w-100">
                  <button
                    className={`nav-link text-start w-100 ${
                      view === item.key ? "active fw-bold" : "text-white"
                    }`}
                    onClick={() => setView(item.key)}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
            <hr className="text-secondary w-100 mt-auto" />
            <div className="pb-3 w-100">
              <button
                className="btn btn-danger w-100 fw-semibold"
                onClick={() => {
                  localStorage.removeItem("jwt");
                  localStorage.removeItem("user");
                  localStorage.removeItem("userId");
                  navigate("/login");
                }}
              >
                🔒 Logout
              </button>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="col py-4">
          {view === "dashboard" && <Overview />}
          {view === "bookings" && <BookingsPanel />}
          {view === "cars" && <CarsPanel />}
          {view === "users" && <UsersPanel />}
        </div>
      </div>
    </div>
  );
}

/* =================== OVERVIEW =================== */
function Overview() {
  const [stats, setStats] = useState({
    users: 0,
    cars: 0,
    pending: 0,
    active: 0,
    totalBookings: 0,
  });

  // small helper to extract a count from different response shapes
  const countFromData = (data) => {
    if (Array.isArray(data)) return data.length;
    if (!data) return 0;
    if (typeof data === "object") {
      if (typeof data.count === "number") return data.count;
      if (typeof data.total === "number") return data.total;
      if (Array.isArray(data.data)) return data.data.length;
    }
    return 0;
  };

  // derive active count by checking common status values
  const computeActiveFromBookings = (bookings) => {
    if (!Array.isArray(bookings)) return 0;
    return bookings.filter((b) => {
      const st = (b.status || "").toString().toLowerCase();
      return (
        st === "approved" ||
        st === "active" ||
        st === "ongoing" ||
        st === "in_progress" ||
        st === "running"
      );
    }).length;
  };

  // load function wrapped with useCallback so event listener can call it reliably
  const load = useCallback(async () => {
    try {
      // Primary calls: users, cars, pending bookings (keep your endpoints unchanged)
      const primaryResults = await Promise.allSettled([
        axiosInstance.get("/users"),
        axiosInstance.get("/getcars/getallcars"),
        axiosInstance.get("/booking/pending"),
      ]);

      const usersResp = primaryResults[0].status === "fulfilled" ? primaryResults[0].value : null;
      const carsResp = primaryResults[1].status === "fulfilled" ? primaryResults[1].value : null;
      const pendingResp = primaryResults[2].status === "fulfilled" ? primaryResults[2].value : null;

      const users = usersResp ? (Array.isArray(usersResp.data) ? usersResp.data.length : countFromData(usersResp.data)) : 0;
      const cars = carsResp ? (Array.isArray(carsResp.data) ? carsResp.data.length : countFromData(carsResp.data)) : 0;
      const pending = pendingResp ? (Array.isArray(pendingResp.data) ? pendingResp.data.length : countFromData(pendingResp.data)) : 0;

      // Try to fetch active bookings from dedicated endpoint first, but also request /booking for total
      const otherResults = await Promise.allSettled([
        // keep same endpoint names: /booking/active and /booking
        axiosInstance.get("/booking/active"),
        axiosInstance.get("/booking"),
      ]);

      let active = 0;
      let totalBookings = 0;

      if (otherResults[0] && otherResults[0].status === "fulfilled") {
        active = countFromData(otherResults[0].value.data);
      }

      if (otherResults[1] && otherResults[1].status === "fulfilled") {
        const allData = otherResults[1].value.data;
        totalBookings = countFromData(allData);
        // if active wasn't available from /booking/active, compute it from the full booking list
        if (!active) {
          active = computeActiveFromBookings(Array.isArray(allData) ? allData : allData?.data || []);
        }
      } else {
        // If /booking failed but /booking/active returned something, ensure totalBookings is at least active
        if (!totalBookings && active) totalBookings = active;
      }

      // final fallback: if totalBookings still 0, try fetching /booking one more time (best-effort)
      if (!totalBookings) {
        try {
          const allResp2 = await axiosInstance.get("/booking");
          totalBookings = Array.isArray(allResp2.data) ? allResp2.data.length : countFromData(allResp2.data);
          if (!active) {
            active = computeActiveFromBookings(Array.isArray(allResp2.data) ? allResp2.data : allResp2.data?.data || []);
          }
        } catch (e) {
          // ignore - we've attempted fallbacks
        }
      }

      setStats({ users, cars, pending, active, totalBookings });
    } catch (e) {
      console.error("Overview load failed", e);
    }
  }, []);

  useEffect(() => {
    load();

    // Listen for cross-component refresh events
    const handler = () => {
      load();
    };
    window.addEventListener("refresh-stats", handler);
    return () => window.removeEventListener("refresh-stats", handler);
  }, [load]);

  return (
    <div>
      <h2 className="fw-bold mb-4">📊 Admin Overview</h2>
      <div className="row g-4">
        <StatCard label="Total Users" value={stats.users} color="primary" />
        <StatCard label="Total Cars" value={stats.cars} color="success" />
        <StatCard label="Pending Approvals" value={stats.pending} color="warning" />
        <StatCard label="Active Bookings" value={stats.active} color="info" />
        <StatCard label="Total Bookings" value={stats.totalBookings} color="secondary" />
      </div>
    </div>
  );
}

function StatCard({ label, value, color }) {
  // color can be Bootstrap color names like primary, success, warning, info, secondary
  return (
    <div className="col-md-3 col-lg-2">
      <div className={`card border-0 shadow-sm text-center bg-${color} bg-opacity-10`}>
        <div className="card-body py-3">
          <h6 className="text-muted mb-2">{label}</h6>
          <h3 className={`fw-bold text-${color}`}>{value}</h3>
        </div>
      </div>
    </div>
  );
}

/* =================== USERS =================== */
function UsersPanel() {
  const [users, setUsers] = useState([]);
  useEffect(() => {
    axiosInstance.get("/users").then((r) => setUsers(r.data)).catch((e) => console.error(e));
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this user?")) return;
    try {
      await axiosInstance.delete(`/delete/${id}`);
      setUsers((s) => s.filter((u) => u.id !== id));
      // refresh overview stats
      window.dispatchEvent(new Event("refresh-stats"));
    } catch (err) {
      console.error(err);
      alert("Failed to delete user.");
    }
  };

  return (
    <div>
      <h3 className="fw-bold mb-3">👥 Manage Users</h3>
      <div className="table-responsive shadow-sm">
        <table className="table table-hover align-middle">
          <thead className="table-dark">
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>DL Number</th>
              <th>Member Since</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.fullname}</td>
                <td>{u.email}</td>
                <td>{u.drivingLicenseNumber}</td>
                <td>{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}</td>
                <td>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => handleDelete(u.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan="5" className="text-center text-muted">
                  No users found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* =================== CARS =================== */
function CarsPanel() {
  const [cars, setCars] = useState([]);
  const [newCar, setNewCar] = useState({
    brand: "",
    model: "",
    year: "",
    registrationNumber: "",
    rentPerDay: "",
    minPrice: "",
    maxPrice: "",
    location: "",
    available: true,
    imageUrl: "",
  });
  const [adding, setAdding] = useState(false);
  const [editingCar, setEditingCar] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    loadCars();
  }, []);

  const loadCars = async () => {
    try {
      const r = await axiosInstance.get("/getcars/getallcars");
      setCars(r.data);
    } catch (err) {
      console.error("Failed to load cars", err);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this car?")) return;
    try {
      await axiosInstance.delete(`/getcars/deletecar/${id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("jwt")}` },
      });
      setCars((s) => s.filter((c) => c.id !== id));
      window.dispatchEvent(new Event("refresh-stats"));
    } catch (err) {
      if (err?.response?.status === 409) {
        alert(err.response.data || "Cannot delete: related bookings exist.");
      } else {
        console.error(err);
        alert("Failed to delete car.");
      }
    }
  };

  const normalizeNumber = (v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isNaN(n) ? null : n;
  };

  const handleAddCar = async (e) => {
    e.preventDefault();
    setAdding(true);
    try {
      const payload = {
        ...newCar,
        year: normalizeNumber(newCar.year),
        rentPerDay: normalizeNumber(newCar.rentPerDay),
        minPrice: normalizeNumber(newCar.minPrice),
        maxPrice: normalizeNumber(newCar.maxPrice),
      };
      const res = await axiosInstance.post("/getcars/cars", payload, {
        headers: { Authorization: `Bearer ${localStorage.getItem("jwt")}` },
      });
      setCars((s) => [...s, res.data]);
      setNewCar({
        brand: "",
        model: "",
        year: "",
        registrationNumber: "",
        rentPerDay: "",
        minPrice: "",
        maxPrice: "",
        location: "",
        available: true,
        imageUrl: "",
      });
      alert("✅ Car added successfully");
      window.dispatchEvent(new Event("refresh-stats"));
    } catch (err) {
      console.error(err);
      alert("❌ Failed to add car");
    } finally {
      setAdding(false);
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editingCar) return;
    setSavingEdit(true);
    try {
      const payload = {
        ...editingCar,
        year: normalizeNumber(editingCar.year),
        rentPerDay: normalizeNumber(editingCar.rentPerDay),
        minPrice: normalizeNumber(editingCar.minPrice),
        maxPrice: normalizeNumber(editingCar.maxPrice),
      };
      const res = await axiosInstance.put(`/getcars/edit/${editingCar.id}`, payload, {
        headers: { Authorization: `Bearer ${localStorage.getItem("jwt")}` },
      });
      setCars((s) => s.map((c) => (c.id === res.data.id ? res.data : c)));
      setEditingCar(null);
      alert("✅ Car updated successfully");
      window.dispatchEvent(new Event("refresh-stats"));
    } catch (err) {
      console.error(err);
      alert("❌ Failed to update car");
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div>
      <h3 className="fw-bold mb-3">🚘 Manage Cars</h3>

      {/* Add Car Form */}
      <form onSubmit={handleAddCar} className="card p-3 mb-4 shadow-sm border-0">
        <h5 className="mb-3">➕ Add New Car</h5>
        <div className="row g-3">
          <div className="col-md-4">
            <input
              type="text"
              className="form-control"
              placeholder="Brand"
              value={newCar.brand}
              onChange={(e) => setNewCar({ ...newCar, brand: e.target.value })}
              required
            />
          </div>

          <div className="col-md-4">
            <input
              type="text"
              className="form-control"
              placeholder="Model"
              value={newCar.model}
              onChange={(e) => setNewCar({ ...newCar, model: e.target.value })}
              required
            />
          </div>

          <div className="col-md-4">
            <input
              type="number"
              className="form-control"
              placeholder="Year"
              value={newCar.year}
              onChange={(e) => setNewCar({ ...newCar, year: e.target.value })}
              required
            />
          </div>

          <div className="col-md-4">
            <input
              type="text"
              className="form-control"
              placeholder="Registration Number"
              value={newCar.registrationNumber}
              onChange={(e) =>
                setNewCar({ ...newCar, registrationNumber: e.target.value })
              }
              required
            />
          </div>

          <div className="col-md-4">
            <input
              type="number"
              className="form-control"
              placeholder="Rent Per Day"
              value={newCar.rentPerDay}
              onChange={(e) => setNewCar({ ...newCar, rentPerDay: e.target.value })}
              required
            />
          </div>

          <div className="col-md-4">
            <input
              type="number"
              className="form-control"
              placeholder="Min Price"
              value={newCar.minPrice}
              onChange={(e) => setNewCar({ ...newCar, minPrice: e.target.value })}
              required
            />
          </div>

          <div className="col-md-4">
            <input
              type="number"
              className="form-control"
              placeholder="Max Price"
              value={newCar.maxPrice}
              onChange={(e) => setNewCar({ ...newCar, maxPrice: e.target.value })}
              required
            />
          </div>

          {/* Location field added */}
          <div className="col-md-4">
            <input
              type="text"
              className="form-control"
              placeholder="Location"
              value={newCar.location}
              onChange={(e) => setNewCar({ ...newCar, location: e.target.value })}
              required
            />
          </div>

          <div className="col-md-4">
            <input
              type="text"
              className="form-control"
              placeholder="Image URL (optional)"
              value={newCar.imageUrl}
              onChange={(e) => setNewCar({ ...newCar, imageUrl: e.target.value })}
            />
          </div>
        </div>

        <div className="form-check mt-3">
          <input
            className="form-check-input"
            type="checkbox"
            checked={newCar.available}
            onChange={(e) => setNewCar({ ...newCar, available: e.target.checked })}
            id="availableCheck"
          />
          <label className="form-check-label" htmlFor="availableCheck">
            Available
          </label>
        </div>
        <button className="btn btn-success mt-3" type="submit" disabled={adding}>
          {adding ? "Adding..." : "Add Car"}
        </button>
      </form>

      {/* Edit Car Form */}
      {editingCar && (
        <form onSubmit={handleEditSave} className="card p-3 mb-4 shadow-sm bg-light">
          <h5>Edit Car</h5>
          <div className="row g-3">
            <div className="col-md-4">
              <input
                type="text"
                className="form-control"
                value={editingCar.brand || ""}
                onChange={(e) => setEditingCar({ ...editingCar, brand: e.target.value })}
              />
            </div>

            <div className="col-md-4">
              <input
                type="text"
                className="form-control"
                value={editingCar.model || ""}
                onChange={(e) => setEditingCar({ ...editingCar, model: e.target.value })}
              />
            </div>

            <div className="col-md-4">
              <input
                type="number"
                className="form-control"
                value={editingCar.year || ""}
                onChange={(e) => setEditingCar({ ...editingCar, year: e.target.value })}
              />
            </div>

            <div className="col-md-4">
              <input
                type="text"
                className="form-control"
                value={editingCar.registrationNumber || ""}
                onChange={(e) =>
                  setEditingCar({ ...editingCar, registrationNumber: e.target.value })
                }
              />
            </div>

            <div className="col-md-4">
              <input
                type="number"
                className="form-control"
                value={editingCar.rentPerDay || ""}
                onChange={(e) =>
                  setEditingCar({ ...editingCar, rentPerDay: e.target.value })
                }
              />
            </div>

            <div className="col-md-4">
              <input
                type="number"
                className="form-control"
                value={editingCar.minPrice || ""}
                onChange={(e) =>
                  setEditingCar({ ...editingCar, minPrice: e.target.value })
                }
              />
            </div>

            <div className="col-md-4">
              <input
                type="number"
                className="form-control"
                value={editingCar.maxPrice || ""}
                onChange={(e) =>
                  setEditingCar({ ...editingCar, maxPrice: e.target.value })
                }
              />
            </div>

            {/* Location in edit form */}
            <div className="col-md-4">
              <input
                type="text"
                className="form-control"
                value={editingCar.location || ""}
                onChange={(e) =>
                  setEditingCar({ ...editingCar, location: e.target.value })
                }
              />
            </div>

            <div className="col-md-4">
              <input
                type="text"
                className="form-control"
                value={editingCar.imageUrl || ""}
                onChange={(e) =>
                  setEditingCar({ ...editingCar, imageUrl: e.target.value })
                }
              />
            </div>
          </div>

          <div className="form-check mt-3">
            <input
              className="form-check-input"
              type="checkbox"
              checked={!!editingCar.available}
              onChange={(e) =>
                setEditingCar({ ...editingCar, available: e.target.checked })
              }
              id="editAvailableCheck"
            />
            <label className="form-check-label" htmlFor="editAvailableCheck">
              Available
            </label>
          </div>

          <div className="mt-3">
            <button className="btn btn-primary me-2" type="submit" disabled={savingEdit}>
              {savingEdit ? "Saving..." : "Save Changes"}
            </button>
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => setEditingCar(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Cars list */}
      <div className="row g-4">
        {cars.map((car) => (
          <div key={car.id} className="col-md-4">
            <div className="card shadow-sm h-100">
              <img
                src={car.imageUrl || "https://via.placeholder.com/300"}
                className="card-img-top"
                alt={car.brand}
                style={{ height: "200px", objectFit: "cover" }}
              />
              <div className="card-body d-flex flex-column">
                <h5 className="card-title fw-bold">{car.brand + " " + car.model}</h5>
                <p className="card-text text-muted">
                  {car.year} • ₹{car.rentPerDay}/day
                </p>
                <p className="mb-2 small text-muted">
                  Min: {car.minPrice ?? "—"} • Max: {car.maxPrice ?? "—"}
                </p>
                <p className="small text-muted">📍 {car.location ?? "—"}</p>
                <div className="d-flex gap-2 mt-auto">
                  <button
                    className="btn btn-sm btn-outline-warning"
                    onClick={() => setEditingCar(car)}
                  >
                    Edit
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => handleDelete(car.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
        {cars.length === 0 && <p className="text-muted">No cars found</p>}
      </div>
    </div>
  );
}

/* =================== BOOKINGS =================== */
function BookingsPanel() {
  const [bookings, setBookings] = useState([]);
  useEffect(() => {
    axiosInstance.get("/booking/pending").then((r) => setBookings(r.data)).catch((e) => {
      console.error("Failed to load pending bookings", e);
      setBookings([]);
    });
  }, []);

  const handleApprove = async (id) => {
    try {
      await axiosInstance.put(`/booking/approve/${id}`);
      setBookings((b) => b.filter((x) => x.id !== id));
      // refresh overview stats (so Active/Total counts update)
      window.dispatchEvent(new Event("refresh-stats"));
    } catch (err) {
      console.error(err);
      alert("Failed to approve booking");
    }
  };

  const handleReject = async (id) => {
    try {
      await axiosInstance.put(`/booking/reject/${id}`);
      setBookings((b) => b.filter((x) => x.id !== id));
      // refresh overview stats too
      window.dispatchEvent(new Event("refresh-stats"));
    } catch (err) {
      console.error(err);
      alert("Failed to reject booking");
    }
  };

  return (
    <div>
      <h3 className="fw-bold mb-3">📑 Pending Bookings</h3>
      <div className="row g-3">
        {bookings.map((b) => (
          <div key={b.id} className="col-md-6">
            <div className="card p-3 shadow-sm h-100">
              <h5 className="fw-bold">{b.car?.brand} {b.car?.model}</h5>
              <p className="mb-1">
                From <b>{b.startDate}</b> to <b>{b.endDate}</b> • ₹{b.totalPrice}
              </p>
              <p className="mb-2 text-muted">User: {b.user?.fullname}</p>
              <div>
                <button
                  className="btn btn-success btn-sm me-2"
                  onClick={() => handleApprove(b.id)}
                >
                  Approve
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => handleReject(b.id)}
                >
                  Reject
                </button>
              </div>
            </div>
          </div>
        ))}
        {bookings.length === 0 && (
          <p className="text-muted">No pending bookings</p>
        )}
      </div>
    </div>
  );
}
