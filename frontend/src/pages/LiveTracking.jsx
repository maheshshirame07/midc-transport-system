
import { apiFetch } from "../utils/api";
import { useCallback, useEffect, useState } from "react";
import {
  MapPin,
  RefreshCw,
  Search,
  Truck,
  User,
  Clock,
  Route,
  History,
  X,
  ExternalLink,
  Navigation,
  AlertCircle,
  Radio,
  CalendarDays,
  Send
} from "lucide-react";
import "./LiveTracking.css";

const API_URL = `${import.meta.env.VITE_API_BASE_URL}/api`;

function formatDate(value) {
  if (!value) return "No location recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Invalid date";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function formatCoordinate(value) {
  if (value === null || value === undefined) return "Not available";
  return Number(value).toFixed(6);
}

function LiveTracking() {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [historyOpen, setHistoryOpen] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const [trackingTripId, setTrackingTripId] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const currentUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("midc_tms_user") || "{}");
    } catch {
      return {};
    }
  })();

  const canSubmitTracking = ["admin", "manager", "staff"].includes(
    currentUser.role
  );

  const fetchTracking = useCallback(async (showLoader = false) => {
    if (showLoader) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    setError("");

    try {
      const response = await apiFetch(`${API_URL}/tracking/latest`);
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to fetch tracking information."
        );
      }

      setTrips(result.data || []);
    } catch (err) {
      setError(err.message || "Unable to connect to the tracking server.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchTracking(true);

    const interval = setInterval(() => {
      fetchTracking(false);
    }, 15000);

    return () => clearInterval(interval);
  }, [fetchTracking]);

  const totalTrips = trips.length;
  const activeTrips = trips.filter(
    (trip) => trip.trip_status === "in_progress"
  ).length;
  const scheduledTrips = trips.filter(
    (trip) => trip.trip_status === "scheduled"
  ).length;
  const locatedTrips = trips.filter(
    (trip) =>
      trip.latitude !== null &&
      trip.latitude !== undefined &&
      trip.longitude !== null &&
      trip.longitude !== undefined
  ).length;
  const waitingTrips = totalTrips - locatedTrips;

  const filteredTrips = trips.filter((trip) => {
    const term = search.trim().toLowerCase();

    const matchesStatus =
      statusFilter === "all" || trip.trip_status === statusFilter;

    const searchable = [
      trip.trip_id,
      trip.registration_number,
      trip.vehicle_type,
      trip.driver_name,
      trip.phone,
      trip.source_location,
      trip.destination_location
    ]
      .join(" ")
      .toLowerCase();

    return matchesStatus && searchable.includes(term);
  });

  const submitCoordinates = async (event) => {
    event.preventDefault();

    if (!canSubmitTracking) return;

    setError("");
    setSuccess("");

    if (!trackingTripId) {
      setError("Please select a trip.");
      return;
    }

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (
      latitude.trim() === "" ||
      longitude.trim() === "" ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      setError("Enter valid latitude (-90 to 90) and longitude (-180 to 180).");
      return;
    }

    setSubmitting(true);

    try {
      const response = await apiFetch(`${API_URL}/tracking`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          trip_id: Number(trackingTripId),
          latitude: lat,
          longitude: lng
        })
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to submit coordinates.");
      }

      setSuccess("Tracking coordinates submitted successfully.");
      setTrackingTripId("");
      setLatitude("");
      setLongitude("");

      await fetchTracking(false);
    } catch (err) {
      setError(err.message || "Unable to submit tracking coordinates.");
    } finally {
      setSubmitting(false);
    }
  };

  const openHistory = async (trip) => {
    setSelectedTrip(trip);
    setHistory([]);
    setHistoryError("");
    setHistoryOpen(true);
    setHistoryLoading(true);

    try {
      const response = await apiFetch(
        `${API_URL}/tracking/trip/${trip.trip_id}`
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to fetch tracking history."
        );
      }

      setHistory(result.data || []);
    } catch (err) {
      setHistoryError(err.message || "Unable to load tracking history.");
    } finally {
      setHistoryLoading(false);
    }
  };

  const closeHistory = () => {
    setHistoryOpen(false);
    setSelectedTrip(null);
    setHistory([]);
    setHistoryError("");
  };

  const openMap = (latitude, longitude) => {
    if (
      latitude === null ||
      latitude === undefined ||
      longitude === null ||
      longitude === undefined
    ) {
      return;
    }

    const url = `https://www.google.com/maps?q=${encodeURIComponent(
      `${latitude},${longitude}`
    )}`;

    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="live-tracking-page">
      <div className="live-tracking-header">
        <div>
          <h1>Live Vehicle Tracking</h1>
          <p>
            Monitor trip activity and view the latest recorded vehicle locations.
          </p>
        </div>

        <button
          className="tracking-refresh-btn"
          onClick={() => fetchTracking(false)}
          disabled={refreshing}
        >
          <RefreshCw
            size={17}
            className={refreshing ? "tracking-spin" : ""}
          />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="tracking-alert tracking-alert-error" role="alert" aria-live="assertive">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="tracking-alert tracking-alert-success" role="status" aria-live="polite">
          <Radio size={18} />
          <span>{success}</span>
          <button onClick={() => setSuccess("")} aria-label="Dismiss message">
            <X size={16} />
          </button>
        </div>
      )}

      {canSubmitTracking && (
        <div className="tracking-content tracking-submit-section">
          <div className="tracking-content-header">
            <div>
              <h2>
                <Navigation size={19} />
                Submit Vehicle Coordinates
              </h2>
              <p>Manually record the current location of a vehicle on a trip.</p>
            </div>
          </div>

          <form className="tracking-toolbar" onSubmit={submitCoordinates}>
            <select
              value={trackingTripId}
              onChange={(event) => setTrackingTripId(event.target.value)}
              required
              aria-label="Select trip"
            >
              <option value="">Select an in-progress trip</option>
              {trips
                .filter((trip) => trip.trip_status === "in_progress")
                .map((trip) => (
                  <option key={trip.trip_id} value={trip.trip_id}>
                    Trip #{trip.trip_id} - {trip.registration_number || "Vehicle"}
                  </option>
                ))}
            </select>

            <input
              type="number"
              step="any"
              min="-90"
              max="90"
              placeholder="Latitude"
              value={latitude}
              onChange={(event) => setLatitude(event.target.value)}
              required
            />

            <input
              type="number"
              step="any"
              min="-180"
              max="180"
              placeholder="Longitude"
              value={longitude}
              onChange={(event) => setLongitude(event.target.value)}
              required
            />

            <button
              type="submit"
              className="tracking-refresh-btn"
              disabled={submitting}
            >
              <Send size={16} />
              {submitting ? "Submitting..." : "Submit Location"}
            </button>
          </form>

          <p className="tracking-auto-refresh">
            Enter coordinates obtained from a trusted GPS or map source.
            This form does not automatically read your device GPS.
          </p>
        </div>
      )}

      <div className="tracking-stats">
        <div className="tracking-stat-card">
          <div className="tracking-stat-icon total">
            <Truck />
          </div>
          <div>
            <span>Open Trips</span>
            <strong>{totalTrips}</strong>
          </div>
        </div>

        <div className="tracking-stat-card">
          <div className="tracking-stat-icon active">
            <Navigation />
          </div>
          <div>
            <span>In Progress</span>
            <strong>{activeTrips}</strong>
          </div>
        </div>

        <div className="tracking-stat-card">
          <div className="tracking-stat-icon scheduled">
            <CalendarDays />
          </div>
          <div>
            <span>Scheduled</span>
            <strong>{scheduledTrips}</strong>
          </div>
        </div>

        <div className="tracking-stat-card">
          <div className="tracking-stat-icon located">
            <MapPin />
          </div>
          <div>
            <span>Location Available</span>
            <strong>{locatedTrips}</strong>
          </div>
        </div>

        <div className="tracking-stat-card">
          <div className="tracking-stat-icon waiting">
            <Clock />
          </div>
          <div>
            <span>Awaiting Location</span>
            <strong>{waitingTrips}</strong>
          </div>
        </div>
      </div>

      <div className="tracking-content">
        <div className="tracking-content-header">
          <div>
            <h2>
              <Radio size={19} />
              Vehicle Tracking Records
            </h2>
            <p>Latest recorded location for each open trip.</p>
          </div>

          <span className="tracking-auto-refresh">
            <span className="tracking-live-dot" />
            Refreshes every 15 seconds
          </span>
        </div>

        <div className="tracking-toolbar">
          <div className="tracking-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search vehicle, driver or trip..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by trip status"
          >
            <option value="all">All Open Trips</option>
            <option value="in_progress">In Progress</option>
            <option value="scheduled">Scheduled</option>
          </select>
        </div>

        {loading ? (
          <div className="tracking-empty">
            <RefreshCw className="tracking-spin" size={27} />
            <p>Loading tracking information...</p>
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="tracking-empty">
            <MapPin size={43} />
            <h3>
              {trips.length === 0
                ? "No Open Trips Available"
                : "No Matching Trips"}
            </h3>
            <p>
              {trips.length === 0
                ? "Create a trip in Trips Management to see it here."
                : "Try changing your search or status filter."}
            </p>
          </div>
        ) : (
          <div className="tracking-card-list">
            {filteredTrips.map((trip) => {
              const hasLocation =
                trip.latitude !== null &&
                trip.latitude !== undefined &&
                trip.longitude !== null &&
                trip.longitude !== undefined;

              return (
                <div className="tracking-trip-card" key={trip.trip_id}>
                  <div className="tracking-trip-top">
                    <div className="tracking-trip-title">
                      <div className="tracking-vehicle-icon">
                        <Truck size={22} />
                      </div>

                      <div>
                        <h3>{trip.registration_number || "Vehicle"}</h3>
                        <span>Trip #{trip.trip_id}</span>
                      </div>
                    </div>

                    <span className={`tracking-trip-status ${trip.trip_status}`}>
                      {trip.trip_status === "in_progress"
                        ? "In Progress"
                        : "Scheduled"}
                    </span>
                  </div>

                  <div className="tracking-trip-details">
                    <div className="tracking-detail-item">
                      <User size={16} />
                      <div>
                        <span>Driver</span>
                        <strong>{trip.driver_name || "Not assigned"}</strong>
                        <small>{trip.phone || "No phone number"}</small>
                      </div>
                    </div>

                    <div className="tracking-detail-item">
                      <Route size={16} />
                      <div>
                        <span>Route</span>
                        <strong>{trip.source_location || "-"}</strong>
                        <small>To: {trip.destination_location || "-"}</small>
                      </div>
                    </div>

                    <div className="tracking-detail-item">
                      <Clock size={16} />
                      <div>
                        <span>Last Location Update</span>
                        <strong>
                          {hasLocation
                            ? formatDate(trip.recorded_at)
                            : "No location recorded"}
                        </strong>
                        <small>
                          {trip.trip_status === "scheduled"
                            ? "Trip not started"
                            : hasLocation
                              ? "Latest saved GPS record"
                              : "Waiting for GPS data"}
                        </small>
                      </div>
                    </div>
                  </div>

                  <div className="tracking-location-panel">
                    <div className="tracking-location-heading">
                      <MapPin size={17} />
                      <strong>Recorded Coordinates</strong>
                    </div>

                    {hasLocation ? (
                      <div className="tracking-coordinates">
                        <div>
                          <span>Latitude</span>
                          <strong>{formatCoordinate(trip.latitude)}</strong>
                        </div>
                        <div>
                          <span>Longitude</span>
                          <strong>{formatCoordinate(trip.longitude)}</strong>
                        </div>

                        <button
                          className="tracking-map-btn"
                          onClick={() => openMap(trip.latitude, trip.longitude)}
                        >
                          <ExternalLink size={15} />
                          Open Map
                        </button>
                      </div>
                    ) : (
                      <p className="tracking-no-location">
                        No GPS coordinates have been recorded for this trip yet.
                      </p>
                    )}
                  </div>

                  <div className="tracking-trip-footer">
                    <span>
                      <CalendarDays size={15} />
                      Start: {formatDate(trip.start_date)}
                    </span>

                    <button
                      className="tracking-history-btn"
                      onClick={() => openHistory(trip)}
                    >
                      <History size={16} />
                      Tracking History
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="tracking-footer">
          Showing {filteredTrips.length} of {trips.length} open trips
        </div>
      </div>

      {historyOpen && selectedTrip && (
        <div
          className="tracking-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeHistory();
          }}
        >
          <div className="tracking-history-modal">
            <div className="tracking-modal-header">
              <div>
                <h2>Tracking History</h2>
                <p>
                  Trip #{selectedTrip.trip_id} -{" "}
                  {selectedTrip.registration_number || "Vehicle"}
                </p>
              </div>

              <button
                className="tracking-modal-close"
                onClick={closeHistory}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="tracking-history-body">
              {historyLoading ? (
                <div className="tracking-empty">
                  <RefreshCw className="tracking-spin" size={24} />
                  <p>Loading tracking history...</p>
                </div>
              ) : historyError ? (
                <div className="tracking-alert tracking-alert-error" role="alert" aria-live="assertive">
                  <AlertCircle size={17} />
                  {historyError}
                </div>
              ) : history.length === 0 ? (
                <div className="tracking-empty">
                  <History size={35} />
                  <h3>No Tracking History</h3>
                  <p>No GPS records have been saved for this trip.</p>
                </div>
              ) : (
                <div className="tracking-history-list">
                  {history.map((item) => (
                    <div className="tracking-history-item" key={item.tracking_id}>
                      <div className="tracking-history-marker">
                        <MapPin size={16} />
                      </div>

                      <div className="tracking-history-info">
                        <strong>{formatDate(item.recorded_at)}</strong>
                        <span>
                          Latitude: {formatCoordinate(item.latitude)}
                        </span>
                        <span>
                          Longitude: {formatCoordinate(item.longitude)}
                        </span>
                      </div>

                      <button
                        className="tracking-history-map-btn"
                        onClick={() => openMap(item.latitude, item.longitude)}
                        title="Open this location on map"
                      >
                        <ExternalLink size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="tracking-modal-footer">
              <button className="tracking-close-btn" onClick={closeHistory}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LiveTracking;

