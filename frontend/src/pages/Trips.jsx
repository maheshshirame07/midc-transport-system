
import { apiFetch } from "../utils/api";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Search,
  RefreshCw,
  Plus,
  X,
  Save,
  Pencil,
  Play,
  CheckCircle,
  Ban,
  Route,
  Clock,
  Truck,
  Users,
  MapPin,
  Package,
  CalendarDays,
  List,
  Trash2
} from "lucide-react";

import "./Trips.css";

const API = `${import.meta.env.VITE_API_BASE_URL}/api`;

const emptyForm = {
  vehicle_id: "",
  driver_id: "",
  source_location_id: "",
  destination_location_id: "",
  start_date: "",
  expected_end_date: "",
  cargo_description: ""
};

const emptyStopForm = {
  location_id: "",
  stop_sequence: "",
  stop_type: "waypoint",
  arrival_time: "",
  departure_time: ""
};

const statusLabels = {
  scheduled: "Scheduled",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled"
};


// Correct common UTF-8 text that was previously displayed using the wrong encoding.
function displayText(value) {
  if (value === null || value === undefined || value === "") return value ?? "";
  const text = String(value);
  const replacements = [
    ["â€“", "–"], ["â€”", "—"], ["â€™", "’"], ["â€œ", "“"],
    ["â€", "”"], ["â€¢", "•"], ["â†“", "↓"], ["â‚¹", "₹"],
    ["Â·", "·"], ["Â ", " "]
  ];
  return replacements.reduce(
    (result, [incorrect, correct]) => result.split(incorrect).join(correct),
    text
  );
}

function toInputDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const local = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  return local.toISOString().slice(0, 16);
}

function displayDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function dateForApi(value) {
  return value ? value.replace("T", " ") + ":00" : null;
}

function Trips() {
  // Role-based permissions
  const currentUser = useMemo(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("midc_tms_user") || "null"
      );
    } catch {
      return null;
    }
  }, []);

  const userRole = currentUser?.role || "staff";
  const canManageTrips =
    userRole === "admin" || userRole === "manager";

  // Main trip data
  const [trips, setTrips] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [locations, setLocations] = useState([]);

  // Main page states
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Search and filter
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Add/Edit Trip modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState(null);
  const [form, setForm] = useState(emptyForm);

  // Trip Stops modal
  const [stopsModalOpen, setStopsModalOpen] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [tripStops, setTripStops] = useState([]);
  const [stopsLoading, setStopsLoading] = useState(false);
  const [stopSaving, setStopSaving] = useState(false);
  const [stopDeleting, setStopDeleting] = useState(false);
  const [editingStop, setEditingStop] = useState(null);
  const [stopForm, setStopForm] = useState(emptyStopForm);
  const [stopError, setStopError] = useState("");
  const [stopNotice, setStopNotice] = useState("");

  // Load trips, vehicles, drivers and locations
  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const endpoints = [
        `${API}/trips`,
        `${API}/vehicles`,
        `${API}/drivers`,
        `${API}/locations`
      ];

      const responses = await Promise.all(
        endpoints.map(url => apiFetch(url))
      );

      const results = await Promise.all(
        responses.map(async response => {
          const data = await response.json();

          if (!response.ok) {
            throw new Error(
              data.message || "Unable to load project data."
            );
          }

          return data;
        })
      );

      setTrips(results[0].data || []);
      setVehicles(results[1].data || []);
      setDrivers(results[2].data || []);
      setLocations(results[3].data || []);
    } catch (err) {
      setError(err.message || "Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Trip statistics
  const stats = useMemo(() => ({
    total: trips.length,
    scheduled: trips.filter(
      trip => trip.trip_status === "scheduled"
    ).length,
    active: trips.filter(
      trip => trip.trip_status === "in_progress"
    ).length,
    completed: trips.filter(
      trip => trip.trip_status === "completed"
    ).length,
    cancelled: trips.filter(
      trip => trip.trip_status === "cancelled"
    ).length
  }), [trips]);

  // Search and filter
  const filteredTrips = useMemo(() => {
    const term = search.toLowerCase().trim();

    return trips.filter(trip => {
      const matchesStatus =
        statusFilter === "all" ||
        trip.trip_status === statusFilter;

      const searchable = [
        trip.trip_id,
        trip.registration_number,
        trip.driver_name,
        trip.source_name,
        trip.destination_name,
        trip.cargo_description
      ].join(" ").toLowerCase();

      return matchesStatus && searchable.includes(term);
    });
  }, [trips, search, statusFilter]);

  // Available vehicle and driver options
  const availableVehicles = vehicles.filter(vehicle =>
    vehicle.status === "available" ||
    (
      editingTrip &&
      Number(vehicle.vehicle_id) === Number(editingTrip.vehicle_id)
    )
  );

  const availableDrivers = drivers.filter(driver =>
    driver.status === "available" ||
    (
      editingTrip &&
      Number(driver.driver_id) === Number(editingTrip.driver_id)
    )
  );

  // Open Add Trip modal
  const openAddModal = () => {
    if (!canManageTrips) return;

    setEditingTrip(null);
    setForm({ ...emptyForm });
    setError("");
    setNotice("");
    setModalOpen(true);
  };

  // Open Edit Trip modal
  const openEditModal = trip => {
    if (!canManageTrips) return;

    setEditingTrip(trip);

    setForm({
      vehicle_id: String(trip.vehicle_id),
      driver_id: String(trip.driver_id),
      source_location_id: String(trip.source_location_id),
      destination_location_id: String(trip.destination_location_id),
      start_date: toInputDate(trip.start_date),
      expected_end_date: toInputDate(trip.expected_end_date),
      cargo_description: trip.cargo_description || ""
    });

    setError("");
    setNotice("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingTrip(null);
    setForm({ ...emptyForm });
    setError("");
  };

  const updateField = event => {
    const { name, value } = event.target;

    setForm(previous => ({
      ...previous,
      [name]: value
    }));
  };

  // Create or update trip
  const saveTrip = async event => {
    event.preventDefault();

    if (!canManageTrips) {
      setError("You do not have permission to manage trips.");
      return;
    }

    setError("");

    if (
      !form.vehicle_id ||
      !form.driver_id ||
      !form.source_location_id ||
      !form.destination_location_id
    ) {
      setError(
        "Please select a vehicle, driver, source and destination."
      );
      return;
    }

    if (form.source_location_id === form.destination_location_id) {
      setError("Source and destination must be different.");
      return;
    }

    if (
      form.start_date &&
      form.expected_end_date &&
      new Date(form.expected_end_date) <= new Date(form.start_date)
    ) {
      setError("Expected end date must be after the start date.");
      return;
    }

    const payload = {
      vehicle_id: Number(form.vehicle_id),
      driver_id: Number(form.driver_id),
      source_location_id: Number(form.source_location_id),
      destination_location_id: Number(form.destination_location_id),
      start_date: dateForApi(form.start_date),
      expected_end_date: dateForApi(form.expected_end_date),
      cargo_description: form.cargo_description.trim() || null
    };

    setSaving(true);

    try {
      const url = editingTrip
        ? `${API}/trips/${editingTrip.trip_id}`
        : `${API}/trips`;

      const response = await apiFetch(url, {
        method: editingTrip ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to save trip.");
      }

      setModalOpen(false);
      setEditingTrip(null);
      setForm({ ...emptyForm });
      setNotice(result.message || "Trip saved successfully.");

      await loadData();
    } catch (err) {
      setError(err.message || "Unable to save trip.");
    } finally {
      setSaving(false);
    }
  };

  // Change trip status
  const changeStatus = async (trip, nextStatus) => {
    if (!canManageTrips) return;

    const actionLabels = {
      in_progress: "start",
      completed: "complete",
      cancelled: "cancel"
    };

    const action = actionLabels[nextStatus];

    if (!action) return;

    if (
      !window.confirm(
        `Are you sure you want to ${action} Trip #${trip.trip_id}?`
      )
    ) {
      return;
    }

    setError("");
    setNotice("");

    try {
      const response = await apiFetch(
        `${API}/trips/${trip.trip_id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            trip_status: nextStatus
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to update trip status."
        );
      }

      setNotice(result.message || "Trip status updated.");
      await loadData();
    } catch (err) {
      setError(err.message || "Unable to update trip status.");
    }
  };

  // Load stops of selected trip
  const loadStops = async tripId => {
    setStopsLoading(true);
    setStopError("");

    try {
      const response = await apiFetch(
        `${API}/trips/${tripId}/stops`
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to load trip stops."
        );
      }

      setTripStops(result.data || []);
    } catch (err) {
      setStopError(err.message || "Unable to load stops.");
    } finally {
      setStopsLoading(false);
    }
  };

  // Open stops modal for viewing or managing
  const openStopsModal = async trip => {
    setSelectedTrip(trip);
    setTripStops([]);
    setEditingStop(null);
    setStopForm({ ...emptyStopForm });
    setStopError("");
    setStopNotice("");
    setStopsModalOpen(true);

    await loadStops(trip.trip_id);
  };

  // Close stops modal
  const closeStopsModal = () => {
    if (stopSaving || stopDeleting) return;

    setStopsModalOpen(false);
    setSelectedTrip(null);
    setTripStops([]);
    setEditingStop(null);
    setStopForm({ ...emptyStopForm });
    setStopError("");
    setStopNotice("");
  };

  // Update stop form
  const updateStopField = event => {
    const { name, value } = event.target;

    setStopForm(previous => ({
      ...previous,
      [name]: value
    }));
  };

  // Edit existing stop
  const editStop = stop => {
    if (!canManageTrips) return;

    setEditingStop(stop);

    setStopForm({
      location_id: String(stop.location_id),
      stop_sequence: String(stop.stop_sequence),
      stop_type: stop.stop_type || "waypoint",
      arrival_time: toInputDate(stop.arrival_time),
      departure_time: toInputDate(stop.departure_time)
    });

    setStopError("");
  };

  // Reset stop form
  const resetStopForm = () => {
    if (!canManageTrips) return;

    setEditingStop(null);
    setStopForm({ ...emptyStopForm });
    setStopError("");
  };

  // Add or update stop
  const saveStop = async event => {
    event.preventDefault();

    if (!canManageTrips) {
      setStopError("You do not have permission to manage trip stops.");
      return;
    }

    setStopError("");
    setStopNotice("");

    if (!selectedTrip) return;

    if (
      !stopForm.location_id ||
      !stopForm.stop_sequence ||
      Number(stopForm.stop_sequence) < 1
    ) {
      setStopError(
        "Select a location and enter a valid stop sequence."
      );
      return;
    }

    if (
      stopForm.arrival_time &&
      stopForm.departure_time &&
      new Date(stopForm.departure_time) <
        new Date(stopForm.arrival_time)
    ) {
      setStopError(
        "Departure time cannot be before arrival time."
      );
      return;
    }

    const payload = {
      location_id: Number(stopForm.location_id),
      stop_sequence: Number(stopForm.stop_sequence),
      stop_type: stopForm.stop_type,
      arrival_time: dateForApi(stopForm.arrival_time),
      departure_time: dateForApi(stopForm.departure_time)
    };

    setStopSaving(true);

    try {
      const url = editingStop
        ? `${API}/trips/${selectedTrip.trip_id}/stops/${editingStop.stop_id}`
        : `${API}/trips/${selectedTrip.trip_id}/stops`;

      const response = await apiFetch(url, {
        method: editingStop ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to save trip stop."
        );
      }

      setStopForm({ ...emptyStopForm });
      setEditingStop(null);

      await loadStops(selectedTrip.trip_id);
      setStopNotice(result.message || "Trip stop saved successfully.");
    } catch (err) {
      setStopError(err.message || "Unable to save trip stop.");
    } finally {
      setStopSaving(false);
    }
  };

  // Delete stop
  const deleteStop = async stop => {
    if (!canManageTrips || !selectedTrip) return;

    if (
      !window.confirm(
        `Are you sure you want to delete stop ${stop.stop_sequence}?`
      )
    ) {
      return;
    }

    setStopError("");
    setStopNotice("");
    setStopDeleting(true);

    try {
      const response = await apiFetch(
        `${API}/trips/${selectedTrip.trip_id}/stops/${stop.stop_id}`,
        {
          method: "DELETE"
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to delete stop."
        );
      }

      if (
        editingStop &&
        editingStop.stop_id === stop.stop_id
      ) {
        setEditingStop(null);
        setStopForm({ ...emptyStopForm });
      }

      await loadStops(selectedTrip.trip_id);
      setStopNotice("Trip stop deleted successfully.");
    } catch (err) {
      setStopError(err.message || "Unable to delete stop.");
    } finally {
      setStopDeleting(false);
    }
  };

  return (
    <div className="trips-page">

      {/* PAGE HEADER */}
      <div className="trips-header">
        <div>
          <span className="trips-eyebrow">
            TRANSPORT OPERATIONS
          </span>

          <h1>Trips Management</h1>

          <p>
            Plan, monitor and manage your transport trips.
          </p>
        </div>

        <div className="trips-header-actions">
          <button
            className="trip-btn trip-btn-light"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          {canManageTrips && (
            <button
              className="trip-btn trip-btn-primary"
              onClick={openAddModal}
            >
              <Plus size={18} />
              Create Trip
            </button>
          )}
        </div>
      </div>

      {!canManageTrips && (
        <div className="trip-alert">
          You are logged in as Staff. You can view trips and route stops,
          but only Admin and Manager can create or modify trips.
        </div>
      )}

      {/* ALERTS */}
      {error && !modalOpen && (
        <div
          className="trip-alert trip-alert-error"
          role="alert"
          aria-live="assertive"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          className="trip-alert trip-alert-success"
          role="status"
          aria-live="polite"
        >
          {notice}
        </div>
      )}

      {/* STATISTICS */}
      <div className="trip-stats">

        <div className="trip-stat-card">
          <div className="trip-stat-icon purple">
            <Route size={21} />
          </div>
          <div>
            <span>Total Trips</span>
            <strong>{stats.total}</strong>
          </div>
        </div>

        <div className="trip-stat-card">
          <div className="trip-stat-icon orange">
            <Clock size={21} />
          </div>
          <div>
            <span>Scheduled</span>
            <strong>{stats.scheduled}</strong>
          </div>
        </div>

        <div className="trip-stat-card">
          <div className="trip-stat-icon blue">
            <Truck size={21} />
          </div>
          <div>
            <span>In Progress</span>
            <strong>{stats.active}</strong>
          </div>
        </div>

        <div className="trip-stat-card">
          <div className="trip-stat-icon green">
            <CheckCircle size={21} />
          </div>
          <div>
            <span>Completed</span>
            <strong>{stats.completed}</strong>
          </div>
        </div>

        <div className="trip-stat-card">
          <div className="trip-stat-icon red">
            <Ban size={21} />
          </div>
          <div>
            <span>Cancelled</span>
            <strong>{stats.cancelled}</strong>
          </div>
        </div>

      </div>

      {/* TRIPS TABLE */}
      <div className="trips-content">

        <div className="trips-toolbar">

          <div className="trip-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search trip, vehicle, driver or location..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>

          <select
            className="trip-filter"
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

        </div>

        <div className="trips-table-wrap">
          <table className="trips-table">

            <thead>
              <tr>
                <th>TRIP</th>
                <th>VEHICLE</th>
                <th>DRIVER</th>
                <th>ROUTE</th>
                <th>START DATE</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>

              {loading ? (
                <tr>
                  <td colSpan="7" className="trip-empty">
                    Loading trips...
                  </td>
                </tr>
              ) : filteredTrips.length === 0 ? (
                <tr>
                  <td colSpan="7" className="trip-empty">
                    <Route size={30} />
                    <strong>No trips found</strong>
                    <span>
                      Change your search or status filter.
                    </span>
                  </td>
                </tr>
              ) : (
                filteredTrips.map(trip => (

                  <tr key={trip.trip_id}>

                    <td>
                      <strong className="trip-id">
                        TRP-{String(trip.trip_id).padStart(4, "0")}
                      </strong>
                      <small>Trip #{trip.trip_id}</small>
                    </td>

                    <td>
                      <div className="trip-cell-main">
                        <Truck size={16} />
                        <div>
                          <strong>
                            {displayText(trip.registration_number)}
                          </strong>
                          <small>{displayText(trip.vehicle_type)}</small>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="trip-cell-main">
                        <Users size={16} />
                        <div>
                          <strong>{displayText(trip.driver_name)}</strong>
                          <small>
                            {trip.driver_phone || "Driver"}
                          </small>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="trip-route">
                        <span>
                          <MapPin size={14} />
                          {displayText(trip.source_name)}
                        </span>

                        <span className="trip-route-line">↓</span>

                        <span>
                          <MapPin size={14} />
                          {displayText(trip.destination_name)}
                        </span>
                      </div>
                    </td>

                    <td>{displayDate(trip.start_date)}</td>

                    <td>
                      <span
                        className={`trip-status status-${trip.trip_status}`}
                      >
                        {statusLabels[trip.trip_status] ||
                          trip.trip_status}
                      </span>
                    </td>

                    <td>
                      <div className="trip-actions">

                        {["scheduled", "in_progress"].includes(
                          trip.trip_status
                        ) && (
                          <button
                            title="View trip stops"
                            className="trip-icon-btn stops"
                            onClick={() => openStopsModal(trip)}
                          >
                            <List size={16} />
                          </button>
                        )}

                        {canManageTrips &&
                          trip.trip_status === "scheduled" && (
                            <>
                              <button
                                title="Edit trip"
                                className="trip-icon-btn edit"
                                onClick={() => openEditModal(trip)}
                              >
                                <Pencil size={16} />
                              </button>

                              <button
                                title="Start trip"
                                className="trip-icon-btn start"
                                onClick={() =>
                                  changeStatus(trip, "in_progress")
                                }
                              >
                                <Play size={16} />
                              </button>

                              <button
                                title="Cancel trip"
                                className="trip-icon-btn cancel"
                                onClick={() =>
                                  changeStatus(trip, "cancelled")
                                }
                              >
                                <Ban size={16} />
                              </button>
                            </>
                          )}

                        {canManageTrips &&
                          trip.trip_status === "in_progress" && (
                            <button
                              title="Complete trip"
                              className="trip-icon-btn complete"
                              onClick={() =>
                                changeStatus(trip, "completed")
                              }
                            >
                              <CheckCircle size={17} />
                            </button>
                          )}

                        {(
                          trip.trip_status === "completed" ||
                          trip.trip_status === "cancelled"
                        ) && (
                          <span className="trip-closed-label">
                            Closed
                          </span>
                        )}

                        {!canManageTrips &&
                          !["completed", "cancelled"].includes(
                            trip.trip_status
                          ) && (
                            <span className="trip-closed-label">
                              View only
                            </span>
                          )}

                      </div>
                    </td>

                  </tr>

                ))
              )}

            </tbody>
          </table>
        </div>

        <div className="trips-table-footer">
          Showing {filteredTrips.length} of {trips.length} trips
        </div>

      </div>

      {/* ADD / EDIT TRIP MODAL */}
      {modalOpen && canManageTrips && (
        <div
          className="trip-modal-overlay"
          onMouseDown={event => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <div className="trip-modal">

            <div className="trip-modal-header">
              <div>
                <span className="trips-eyebrow">
                  {editingTrip
                    ? "UPDATE TRANSPORT PLAN"
                    : "NEW TRANSPORT PLAN"}
                </span>

                <h2>
                  {editingTrip ? "Edit Trip" : "Create New Trip"}
                </h2>
              </div>

              <button
                className="trip-close-btn"
                onClick={closeModal}
                disabled={saving}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveTrip}>

              {error && (
                <div
                  className="trip-alert trip-alert-error"
                  role="alert"
                  aria-live="assertive"
                >
                  {error}
                </div>
              )}

              <div className="trip-form-grid">

                <label>
                  <span>
                    <Truck size={15} />
                    Vehicle *
                  </span>

                  <select
                    name="vehicle_id"
                    value={form.vehicle_id}
                    onChange={updateField}
                    required
                  >
                    <option value="">Select vehicle</option>

                    {availableVehicles.map(vehicle => (
                      <option
                        key={vehicle.vehicle_id}
                        value={vehicle.vehicle_id}
                      >
                        {vehicle.registration_number} — {vehicle.vehicle_type}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>
                    <Users size={15} />
                    Driver *
                  </span>

                  <select
                    name="driver_id"
                    value={form.driver_id}
                    onChange={updateField}
                    required
                  >
                    <option value="">Select driver</option>

                    {availableDrivers.map(driver => (
                      <option
                        key={driver.driver_id}
                        value={driver.driver_id}
                      >
                        {driver.driver_name} — {driver.phone}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>
                    <MapPin size={15} />
                    Source Location *
                  </span>

                  <select
                    name="source_location_id"
                    value={form.source_location_id}
                    onChange={updateField}
                    required
                  >
                    <option value="">Select source</option>

                    {locations.map(location => (
                      <option
                        key={location.location_id}
                        value={location.location_id}
                      >
                        {location.location_name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>
                    <MapPin size={15} />
                    Destination Location *
                  </span>

                  <select
                    name="destination_location_id"
                    value={form.destination_location_id}
                    onChange={updateField}
                    required
                  >
                    <option value="">Select destination</option>

                    {locations.map(location => (
                      <option
                        key={location.location_id}
                        value={location.location_id}
                      >
                        {location.location_name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>
                    <CalendarDays size={15} />
                    Start Date & Time
                  </span>

                  <input
                    type="datetime-local"
                    name="start_date"
                    value={form.start_date}
                    onChange={updateField}
                  />
                </label>

                <label>
                  <span>
                    <Clock size={15} />
                    Expected End Date & Time
                  </span>

                  <input
                    type="datetime-local"
                    name="expected_end_date"
                    value={form.expected_end_date}
                    onChange={updateField}
                  />
                </label>

                <label className="trip-form-full">
                  <span>
                    <Package size={15} />
                    Cargo Description
                  </span>

                  <textarea
                    name="cargo_description"
                    rows="3"
                    placeholder="Enter cargo details, quantity or other instructions..."
                    value={form.cargo_description}
                    onChange={updateField}
                  />
                </label>

              </div>

              <div className="trip-modal-footer">
                <button
                  type="button"
                  className="trip-btn trip-btn-light"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="trip-btn trip-btn-primary"
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving
                    ? "Saving..."
                    : editingTrip
                      ? "Update Trip"
                      : "Create Trip"}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* TRIP STOPS MODAL */}
      {stopsModalOpen && selectedTrip && (
        <div className="trip-modal-overlay">
          <div className="trip-modal stops-modal">

            <div className="trip-modal-header">
              <div>
                <span className="trips-eyebrow">
                  TRIP ROUTE PLANNING
                </span>

                <h2>Trip Stops</h2>

                <p className="stops-trip-subtitle">
                  Trip #{selectedTrip.trip_id} ·{" "}
                  {displayText(selectedTrip.registration_number)}
                </p>
              </div>

              <button
                className="trip-close-btn"
                onClick={closeStopsModal}
                disabled={stopSaving || stopDeleting}
              >
                <X size={20} />
              </button>
            </div>

            <div className="stops-modal-content">

              {stopError && (
                <div
                  className="trip-alert trip-alert-error"
                  role="alert"
                  aria-live="assertive"
                >
                  {stopError}
                </div>
              )}

              {stopNotice && (
                <div
                  className="trip-alert trip-alert-success"
                  role="status"
                  aria-live="polite"
                >
                  {stopNotice}
                </div>
              )}

              <div className="stops-section-title">
                <div>
                  <h3>Route Stops</h3>
                  <p>
                    Pickup, drop-off and intermediate locations.
                  </p>
                </div>

                <span className="stops-count">
                  {tripStops.length} Stops
                </span>
              </div>

              {stopsLoading ? (
                <div className="stops-empty">
                  Loading stops...
                </div>
              ) : tripStops.length === 0 ? (
                <div className="stops-empty">
                  <MapPin size={28} />
                  <strong>No stops added yet</strong>
                  {canManageTrips && (
                    <span>
                      Use the form below to add the first stop.
                    </span>
                  )}
                </div>
              ) : (
                <div className="stops-list">

                  {tripStops.map(stop => (
                    <div
                      className="stop-item"
                      key={stop.stop_id}
                    >
                      <div className="stop-sequence">
                        {stop.stop_sequence}
                      </div>

                      <div className="stop-details">
                        <strong>{displayText(stop.location_name)}</strong>

                        <span
                          className={`stop-type stop-type-${stop.stop_type}`}
                        >
                          {stop.stop_type}
                        </span>

                        <small>
                          {stop.city || stop.state || "Location"}
                        </small>

                        <small>
                          Arrival: {displayDate(stop.arrival_time)}
                        </small>

                        <small>
                          Departure: {displayDate(stop.departure_time)}
                        </small>
                      </div>

                      {canManageTrips && (
                        <div className="stop-actions">
                          <button
                            className="trip-icon-btn edit"
                            title="Edit stop"
                            onClick={() => editStop(stop)}
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            className="trip-icon-btn cancel"
                            title="Delete stop"
                            onClick={() => deleteStop(stop)}
                            disabled={stopDeleting}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}

                </div>
              )}

              {canManageTrips ? (
                <>
                  <div className="stop-form-heading">
                    <h3>
                      {editingStop ? "Edit Stop" : "Add New Stop"}
                    </h3>

                    {editingStop && (
                      <button
                        className="stop-reset-btn"
                        type="button"
                        onClick={resetStopForm}
                      >
                        Cancel editing
                      </button>
                    )}
                  </div>

                  <form className="stop-form" onSubmit={saveStop}>

                    <label>
                      <span>Location *</span>

                      <select
                        name="location_id"
                        value={stopForm.location_id}
                        onChange={updateStopField}
                        required
                      >
                        <option value="">Select location</option>

                        {locations.map(location => (
                          <option
                            key={location.location_id}
                            value={location.location_id}
                          >
                            {location.location_name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      <span>Stop Sequence *</span>

                      <input
                        type="number"
                        name="stop_sequence"
                        min="1"
                        step="1"
                        value={stopForm.stop_sequence}
                        onChange={updateStopField}
                        placeholder="Example: 1"
                        required
                      />
                    </label>

                    <label>
                      <span>Stop Type *</span>

                      <select
                        name="stop_type"
                        value={stopForm.stop_type}
                        onChange={updateStopField}
                      >
                        <option value="pickup">Pickup</option>
                        <option value="waypoint">Waypoint</option>
                        <option value="dropoff">Drop-off</option>
                      </select>
                    </label>

                    <label>
                      <span>Arrival Time</span>

                      <input
                        type="datetime-local"
                        name="arrival_time"
                        value={stopForm.arrival_time}
                        onChange={updateStopField}
                      />
                    </label>

                    <label>
                      <span>Departure Time</span>

                      <input
                        type="datetime-local"
                        name="departure_time"
                        value={stopForm.departure_time}
                        onChange={updateStopField}
                      />
                    </label>

                    <div className="stop-form-actions">
                      <button
                        type="submit"
                        className="trip-btn trip-btn-primary"
                        disabled={stopSaving || stopsLoading}
                      >
                        <Save size={16} />

                        {stopSaving
                          ? "Saving..."
                          : editingStop
                            ? "Update Stop"
                            : "Add Stop"}
                      </button>
                    </div>

                  </form>
                </>
              ) : (
                <div className="trip-alert">
                  Staff access: You can view route stops but cannot add,
                  edit or delete them.
                </div>
              )}

            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default Trips;

