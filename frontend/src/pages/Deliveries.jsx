
import { apiFetch } from "../utils/api";
import { useEffect, useMemo, useState } from "react";
import {
  Package,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  X,
  Save,
  Truck,
  User,
  CalendarDays,
  Clock,
  CheckCircle,
  AlertCircle,
  XCircle
} from "lucide-react";
import "./Deliveries.css";

const API_URL = `${import.meta.env.VITE_API_BASE_URL}/api`;

const initialForm = {
  trip_id: "",
  goods_description: "",
  quantity: "",
  quantity_unit: "",
  receiver_name: "",
  receiver_phone: ""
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

function formatDate(value) {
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

function statusLabel(status) {
  return status
    ? status.replace("_", " ").replace(/\b\w/g, letter => letter.toUpperCase())
    : "Unknown";
}

function Deliveries() {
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

  const canManageDeliveries =
    userRole === "admin" || userRole === "manager";

  // Data
  const [deliveries, setDeliveries] = useState([]);
  const [trips, setTrips] = useState([]);

  // Loading states
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  // Search and filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal and form
  const [showModal, setShowModal] = useState(false);
  const [editingDelivery, setEditingDelivery] = useState(null);
  const [form, setForm] = useState({ ...initialForm });

  // Messages
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Fetch deliveries and trips
  const fetchData = async () => {
    setLoading(true);
    setError("");

    try {
      const [deliveryResponse, tripResponse] = await Promise.all([
        apiFetch(`${API_URL}/deliveries`),
        apiFetch(`${API_URL}/trips`)
      ]);

      const deliveryResult = await deliveryResponse.json();
      const tripResult = await tripResponse.json();

      if (!deliveryResponse.ok || !deliveryResult.success) {
        throw new Error(
          deliveryResult.message || "Failed to load deliveries."
        );
      }

      if (!tripResponse.ok || !tripResult.success) {
        throw new Error(
          tripResult.message || "Failed to load trips."
        );
      }

      setDeliveries(deliveryResult.data || []);
      setTrips(tripResult.data || []);
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Statistics
  const stats = useMemo(() => ({
    total: deliveries.length,
    pending: deliveries.filter(
      item => item.delivery_status === "pending"
    ).length,
    inTransit: deliveries.filter(
      item => item.delivery_status === "in_transit"
    ).length,
    delivered: deliveries.filter(
      item => item.delivery_status === "delivered"
    ).length,
    failed: deliveries.filter(
      item => item.delivery_status === "failed"
    ).length
  }), [deliveries]);

  // Search and filter
  const filteredDeliveries = useMemo(() => {
    const term = search.trim().toLowerCase();

    return deliveries.filter(item => {
      const matchesStatus =
        statusFilter === "all" ||
        item.delivery_status === statusFilter;

      const searchable = [
        item.delivery_id,
        item.trip_id,
        item.goods_description,
        item.receiver_name,
        item.receiver_phone,
        item.registration_number,
        item.driver_name,
        item.source_location,
        item.destination_location
      ].join(" ").toLowerCase();

      return matchesStatus && searchable.includes(term);
    });
  }, [deliveries, search, statusFilter]);

  // Open Add Delivery modal
  const openAddModal = () => {
    if (!canManageDeliveries) return;

    setEditingDelivery(null);
    setForm({ ...initialForm });
    setError("");
    setShowModal(true);
  };

  // Open Edit Delivery modal
  const openEditModal = delivery => {
    if (!canManageDeliveries) return;

    setEditingDelivery(delivery);

    setForm({
      trip_id: String(delivery.trip_id),
      goods_description: delivery.goods_description || "",
      quantity: delivery.quantity ?? "",
      quantity_unit: delivery.quantity_unit || "",
      receiver_name: delivery.receiver_name || "",
      receiver_phone: delivery.receiver_phone || ""
    });

    setError("");
    setShowModal(true);
  };

  // Close modal
  const closeModal = () => {
    if (saving) return;

    setShowModal(false);
    setEditingDelivery(null);
    setForm({ ...initialForm });
    setError("");
  };

  // Handle form changes
  const handleChange = event => {
    const { name, value } = event.target;

    setForm(previous => ({
      ...previous,
      [name]: value
    }));
  };

  // Add or update delivery
  const handleSubmit = async event => {
    event.preventDefault();

    if (!canManageDeliveries) {
      setError("You do not have permission to manage deliveries.");
      return;
    }

    setError("");

    if (!form.trip_id || !form.goods_description.trim()) {
      setError("Please select a trip and enter the goods description.");
      return;
    }

    if (form.quantity !== "" && Number(form.quantity) <= 0) {
      setError("Quantity must be greater than zero.");
      return;
    }

    if (
      form.receiver_phone &&
      !/^[0-9+\-\s()]{7,15}$/.test(form.receiver_phone)
    ) {
      setError("Please enter a valid receiver phone number.");
      return;
    }

    const payload = {
      ...form,
      trip_id: Number(form.trip_id),
      quantity: form.quantity === "" ? null : Number(form.quantity),
      quantity_unit: form.quantity_unit.trim() || null,
      receiver_name: form.receiver_name.trim() || null,
      receiver_phone: form.receiver_phone.trim() || null
    };

    setSaving(true);

    try {
      const url = editingDelivery
        ? `${API_URL}/deliveries/${editingDelivery.delivery_id}`
        : `${API_URL}/deliveries`;

      const response = await apiFetch(url, {
        method: editingDelivery ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save delivery."
        );
      }

      setShowModal(false);
      setEditingDelivery(null);
      setForm({ ...initialForm });
      setError("");
      setNotice(result.message || "Delivery saved successfully.");

      await fetchData();
    } catch (err) {
      setError(err.message || "Unable to save delivery.");
    } finally {
      setSaving(false);
    }
  };

  // Update delivery status
  const updateStatus = async (delivery, nextStatus) => {
    const actionText = nextStatus === "in_transit"
      ? "mark this delivery as in transit"
      : nextStatus === "delivered"
        ? "mark this delivery as delivered"
        : "mark this delivery as failed";

    if (!window.confirm(`Are you sure you want to ${actionText}?`)) {
      return;
    }

    setUpdatingId(delivery.delivery_id);
    setError("");
    setNotice("");

    try {
      const response = await apiFetch(
        `${API_URL}/deliveries/${delivery.delivery_id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            delivery_status: nextStatus
          })
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to update delivery status."
        );
      }

      setNotice(result.message || "Delivery status updated.");
      await fetchData();
    } catch (err) {
      setError(err.message || "Unable to update delivery status.");
    } finally {
      setUpdatingId(null);
    }
  };

  // Available status actions
  const getNextActions = delivery => {
    if (delivery.delivery_status === "pending") {
      return (
        <>
          <button
            className="delivery-action-btn transit"
            onClick={() => updateStatus(delivery, "in_transit")}
            disabled={updatingId === delivery.delivery_id}
            title="Mark in transit"
          >
            <Truck size={15} /> In Transit
          </button>

          <button
            className="delivery-action-btn failed"
            onClick={() => updateStatus(delivery, "failed")}
            disabled={updatingId === delivery.delivery_id}
            title="Mark failed"
          >
            <XCircle size={15} /> Failed
          </button>
        </>
      );
    }

    if (delivery.delivery_status === "in_transit") {
      return (
        <>
          <button
            className="delivery-action-btn delivered"
            onClick={() => updateStatus(delivery, "delivered")}
            disabled={updatingId === delivery.delivery_id}
            title="Mark delivered"
          >
            <CheckCircle size={15} /> Delivered
          </button>

          <button
            className="delivery-action-btn failed"
            onClick={() => updateStatus(delivery, "failed")}
            disabled={updatingId === delivery.delivery_id}
            title="Mark failed"
          >
            <XCircle size={15} /> Failed
          </button>
        </>
      );
    }

    return (
      <span className="delivery-complete-text">
        No further actions
      </span>
    );
  };

  const availableTrips = trips.filter(trip =>
    ["scheduled", "in_progress"].includes(trip.trip_status)
  );

  return (
    <div className="deliveries-page">

      {/* PAGE HEADER */}
      <div className="deliveries-header">
        <div>
          <h1>Deliveries Management</h1>
          <p>Manage goods, receivers and delivery progress.</p>
        </div>

        <div className="deliveries-header-actions">
          <button
            className="delivery-refresh-btn"
            onClick={fetchData}
            disabled={loading}
          >
            <RefreshCw size={17} /> Refresh
          </button>

          {canManageDeliveries && (
            <button
              className="delivery-add-btn"
              onClick={openAddModal}
            >
              <Plus size={18} /> Add Delivery
            </button>
          )}
        </div>
      </div>

      {!canManageDeliveries && (
        <div className="delivery-alert delivery-alert-info" role="note">
          <AlertCircle size={18} />
          <span>
            Staff access: You can view deliveries and update their status.
            Adding or editing deliveries is restricted to Admin and Manager.
          </span>
        </div>
      )}

      {/* ALERTS */}
      {error && !showModal && (
        <div className="delivery-alert delivery-alert-error" role="alert" aria-live="assertive">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="delivery-alert delivery-alert-success" role="status" aria-live="polite">
          <CheckCircle size={18} />
          <span>{notice}</span>
          <button
            onClick={() => setNotice("")}
            aria-label="Dismiss message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* STATISTICS */}
      <div className="delivery-stats">

        <div className="delivery-stat-card">
          <div className="delivery-stat-icon total">
            <Package />
          </div>
          <div>
            <span>Total Deliveries</span>
            <strong>{stats.total}</strong>
          </div>
        </div>

        <div className="delivery-stat-card">
          <div className="delivery-stat-icon pending">
            <Clock />
          </div>
          <div>
            <span>Pending</span>
            <strong>{stats.pending}</strong>
          </div>
        </div>

        <div className="delivery-stat-card">
          <div className="delivery-stat-icon transit">
            <Truck />
          </div>
          <div>
            <span>In Transit</span>
            <strong>{stats.inTransit}</strong>
          </div>
        </div>

        <div className="delivery-stat-card">
          <div className="delivery-stat-icon delivered">
            <CheckCircle />
          </div>
          <div>
            <span>Delivered</span>
            <strong>{stats.delivered}</strong>
          </div>
        </div>

        <div className="delivery-stat-card">
          <div className="delivery-stat-icon failed">
            <XCircle />
          </div>
          <div>
            <span>Failed</span>
            <strong>{stats.failed}</strong>
          </div>
        </div>

      </div>

      {/* DELIVERIES TABLE */}
      <div className="deliveries-content">

        <div className="deliveries-toolbar">

          <div className="delivery-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search goods, trip, receiver, vehicle..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
            aria-label="Filter by delivery status"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="in_transit">In Transit</option>
            <option value="delivered">Delivered</option>
            <option value="failed">Failed</option>
          </select>

        </div>

        {loading ? (
          <div className="delivery-empty">
            <RefreshCw
              className="delivery-loading-icon"
              size={25}
            />
            <p>Loading deliveries...</p>
          </div>
        ) : filteredDeliveries.length === 0 ? (
          <div className="delivery-empty">
            <Package size={42} />

            <h3>
              {deliveries.length === 0
                ? "No Deliveries Yet"
                : "No Matching Deliveries"}
            </h3>

            <p>
              {deliveries.length === 0
                ? "No delivery records are available."
                : "Try changing your search or status filter."}
            </p>

            {deliveries.length === 0 && canManageDeliveries && (
              <button
                className="delivery-add-btn"
                onClick={openAddModal}
              >
                <Plus size={17} /> Add First Delivery
              </button>
            )}
          </div>
        ) : (
          <div className="deliveries-table-wrap">
            <table className="deliveries-table">

              <thead>
                <tr>
                  <th>Delivery</th>
                  <th>Trip & Vehicle</th>
                  <th>Goods</th>
                  <th>Receiver</th>
                  <th>Route</th>
                  <th>Status</th>
                  <th>Delivery Time</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredDeliveries.map(delivery => (
                  <tr key={delivery.delivery_id}>

                    <td>
                      <strong>
                        DEL-{String(delivery.delivery_id).padStart(4, "0")}
                      </strong>
                      <small>Trip #{delivery.trip_id}</small>
                    </td>

                    <td>
                      <div className="delivery-info-line">
                        <Truck size={15} />
                        {displayText(delivery.registration_number || "—")}
                      </div>
                      <small>
                        {delivery.driver_name || "Driver unavailable"}
                      </small>
                    </td>

                    <td>
                      <strong className="delivery-goods">
                        {displayText(delivery.goods_description)}
                      </strong>
                      <small>
                        {delivery.quantity ?? "—"}{" "}
                        {delivery.quantity_unit || ""}
                      </small>
                    </td>

                    <td>
                      <div className="delivery-info-line">
                        <User size={15} />
                        {displayText(delivery.receiver_name || "Not provided")}
                      </div>
                      <small>
                        {displayText(delivery.receiver_phone || "No phone")}
                      </small>
                    </td>

                    <td>
                      <div className="delivery-route">
                        <span>
                          {displayText(delivery.source_location || "—")}
                        </span>
                        <span className="delivery-route-arrow">↓</span>
                        <span>
                          {displayText(delivery.destination_location || "—")}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`delivery-status ${delivery.delivery_status}`}
                      >
                        {statusLabel(delivery.delivery_status)}
                      </span>
                    </td>

                    <td>
                      <div className="delivery-info-line">
                        <CalendarDays size={15} />
                        {formatDate(delivery.delivery_time)}
                      </div>
                    </td>

                    <td>
                      <div className="delivery-row-actions">

                        {canManageDeliveries &&
                          delivery.delivery_status === "pending" && (
                            <button
                              className="delivery-icon-btn edit"
                              onClick={() => openEditModal(delivery)}
                              title="Edit delivery"
                            >
                              <Pencil size={16} />
                            </button>
                          )}

                        {getNextActions(delivery)}

                      </div>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        )}

        <div className="deliveries-footer">
          Showing {filteredDeliveries.length} of {deliveries.length} deliveries
        </div>

      </div>

      {/* ADD / EDIT DELIVERY MODAL */}
      {showModal && canManageDeliveries && (
        <div
          className="delivery-modal-overlay"
          onMouseDown={event => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <div className="delivery-modal">

            <div className="delivery-modal-header">
              <div>
                <h2>
                  {editingDelivery ? "Edit Delivery" : "Add New Delivery"}
                </h2>
                <p>Enter the goods and receiver information.</p>
              </div>

              <button
                className="delivery-modal-close"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>

              {error && (
                <div className="delivery-alert delivery-alert-error modal-alert" role="alert" aria-live="assertive">
                  <AlertCircle size={17} />
                  <span>{error}</span>
                </div>
              )}

              <div className="delivery-form-group">
                <label htmlFor="trip_id">Assign Trip *</label>

                <select
                  id="trip_id"
                  name="trip_id"
                  value={form.trip_id}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select a trip</option>

                  {availableTrips.map(trip => (
                    <option
                      key={trip.trip_id}
                      value={trip.trip_id}
                    >
                      Trip #{trip.trip_id} —{" "}
                      {displayText(trip.registration_number || "Vehicle")} —{" "}
                      {displayText(trip.source_location || "Source")} to{" "}
                      {displayText(trip.destination_location || "Destination")}
                    </option>
                  ))}
                </select>

                {availableTrips.length === 0 && (
                  <small className="delivery-field-note">
                    No scheduled or in-progress trips are available.
                    Create a trip first.
                  </small>
                )}
              </div>

              <div className="delivery-form-group">
                <label htmlFor="goods_description">
                  Goods Description *
                </label>

                <textarea
                  id="goods_description"
                  name="goods_description"
                  value={form.goods_description}
                  onChange={handleChange}
                  placeholder="Describe the goods being transported"
                  rows="3"
                  maxLength="5000"
                  required
                />
              </div>

              <div className="delivery-form-row">

                <div className="delivery-form-group">
                  <label htmlFor="quantity">Quantity</label>

                  <input
                    id="quantity"
                    name="quantity"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.quantity}
                    onChange={handleChange}
                    placeholder="e.g. 10"
                  />
                </div>

                <div className="delivery-form-group">
                  <label htmlFor="quantity_unit">Unit</label>

                  <input
                    id="quantity_unit"
                    name="quantity_unit"
                    value={form.quantity_unit}
                    onChange={handleChange}
                    placeholder="e.g. TON, BOX, KG"
                    maxLength="30"
                  />
                </div>

              </div>

              <div className="delivery-form-group">
                <label htmlFor="receiver_name">Receiver Name</label>

                <input
                  id="receiver_name"
                  name="receiver_name"
                  value={form.receiver_name}
                  onChange={handleChange}
                  placeholder="Enter receiver name"
                  maxLength="100"
                />
              </div>

              <div className="delivery-form-group">
                <label htmlFor="receiver_phone">Receiver Phone</label>

                <input
                  id="receiver_phone"
                  name="receiver_phone"
                  value={form.receiver_phone}
                  onChange={handleChange}
                  placeholder="Enter receiver phone number"
                  maxLength="15"
                />
              </div>

              <div className="delivery-modal-actions">

                <button
                  type="button"
                  className="delivery-cancel-btn"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="delivery-add-btn"
                  disabled={saving || availableTrips.length === 0}
                >
                  <Save size={17} />

                  {saving
                    ? "Saving..."
                    : editingDelivery
                      ? "Save Changes"
                      : "Create Delivery"}
                </button>

              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default Deliveries;

