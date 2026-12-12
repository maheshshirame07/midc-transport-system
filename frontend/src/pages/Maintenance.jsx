
import { apiFetch } from "../utils/api";
import { useEffect, useMemo, useState } from "react";
import {
  Wrench,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  X,
  Save,
  Truck,
  CalendarDays,
  IndianRupee,
  CheckCircle,
  AlertCircle,
  ClipboardList
} from "lucide-react";
import "./Maintenance.css";

const API_URL = `${import.meta.env.VITE_API_BASE_URL}/api`;

const initialForm = {
  vehicle_id: "",
  service_date: "",
  description: "",
  cost: "0"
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

  const datePart = String(value).slice(0, 10);
  const [year, month, day] = datePart.split("-");

  if (!year || !month || !day) return "—";

  return `${day}-${month}-${year}`;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(value || 0));
}

function statusLabel(status) {
  if (!status) return "Unknown";

  return status
    .replace("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function Maintenance() {
  const [records, setRecords] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Read the logged-in user's role.
  const currentUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("midc_tms_user") || "{}");
    } catch {
      return {};
    }
  })();

  const canManageMaintenance =
    currentUser.role === "admin" || currentUser.role === "manager";

  const fetchData = async () => {
    setLoading(true);
    setError("");

    try {
      const [maintenanceResponse, vehicleResponse] = await Promise.all([
        apiFetch(`${API_URL}/maintenance`),
        apiFetch(`${API_URL}/vehicles`)
      ]);

      const maintenanceResult = await maintenanceResponse.json();
      const vehicleResult = await vehicleResponse.json();

      if (!maintenanceResponse.ok || !maintenanceResult.success) {
        throw new Error(
          maintenanceResult.message || "Failed to load maintenance records."
        );
      }

      if (!vehicleResponse.ok || !vehicleResult.success) {
        throw new Error(
          vehicleResult.message || "Failed to load vehicles."
        );
      }

      setRecords(maintenanceResult.data || []);
      setVehicles(vehicleResult.data || []);
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const stats = useMemo(() => {
    const totalCost = records.reduce(
      (sum, record) => sum + Number(record.cost || 0),
      0
    );

    return {
      total: records.length,
      scheduled: records.filter(
        (record) => record.maintenance_status === "scheduled"
      ).length,
      inProgress: records.filter(
        (record) => record.maintenance_status === "in_progress"
      ).length,
      completed: records.filter(
        (record) => record.maintenance_status === "completed"
      ).length,
      totalCost
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase();

    return records.filter((record) => {
      const matchesStatus =
        statusFilter === "all" ||
        record.maintenance_status === statusFilter;

      const searchable = [
        record.maintenance_id,
        record.vehicle_id,
        record.registration_number,
        record.vehicle_type,
        record.model,
        record.description,
        record.service_date
      ]
        .join(" ")
        .toLowerCase();

      return matchesStatus && searchable.includes(term);
    });
  }, [records, search, statusFilter]);

  const openAddModal = () => {
    if (!canManageMaintenance) return;

    setEditingRecord(null);
    setForm(initialForm);
    setError("");
    setNotice("");
    setShowModal(true);
  };

  const openEditModal = (record) => {
    if (!canManageMaintenance) return;

    setEditingRecord(record);

    setForm({
      vehicle_id: String(record.vehicle_id),
      service_date: String(record.service_date).slice(0, 10),
      description: record.description || "",
      cost: String(record.cost ?? 0)
    });

    setError("");
    setNotice("");
    setShowModal(true);
  };

  const closeModal = () => {
    if (saving) return;

    setShowModal(false);
    setEditingRecord(null);
    setForm(initialForm);
    setError("");
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!canManageMaintenance) return;

    setError("");

    if (!form.vehicle_id || !form.service_date) {
      setError("Please select a vehicle and service date.");
      return;
    }

    if (
      form.cost === "" ||
      !Number.isFinite(Number(form.cost)) ||
      Number(form.cost) < 0
    ) {
      setError("Please enter a valid maintenance cost.");
      return;
    }

    const payload = {
      vehicle_id: Number(form.vehicle_id),
      service_date: form.service_date,
      description: form.description.trim() || null,
      cost: Number(form.cost)
    };

    setSaving(true);

    try {
      const url = editingRecord
        ? `${API_URL}/maintenance/${editingRecord.maintenance_id}`
        : `${API_URL}/maintenance`;

      const response = await apiFetch(url, {
        method: editingRecord ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save maintenance record."
        );
      }

      const successMessage = editingRecord
        ? "Maintenance record updated successfully."
        : "Maintenance record added successfully.";

      setShowModal(false);
      setEditingRecord(null);
      setForm(initialForm);
      setError("");

      await fetchData();
      setNotice(successMessage);
    } catch (err) {
      setError(err.message || "Unable to save maintenance record.");
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (record, nextStatus) => {
    if (!canManageMaintenance) return;

    const nextLabel = statusLabel(nextStatus);

    if (
      !window.confirm(
        `Are you sure you want to change this maintenance record to ${nextLabel}?`
      )
    ) {
      return;
    }

    setUpdatingId(record.maintenance_id);
    setError("");
    setNotice("");

    try {
      const response = await apiFetch(
        `${API_URL}/maintenance/${record.maintenance_id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            maintenance_status: nextStatus
          })
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to update maintenance status."
        );
      }

      await fetchData();
      setNotice(`Maintenance status changed to ${nextLabel} successfully.`);
    } catch (err) {
      setError(err.message || "Unable to update maintenance status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusActions = (record) => {
    if (!canManageMaintenance) {
      return <span className="maintenance-complete-text">View Only</span>;
    }

    if (record.maintenance_status === "scheduled") {
      return (
        <button
          className="maintenance-action-btn start"
          onClick={() => updateStatus(record, "in_progress")}
          disabled={updatingId === record.maintenance_id}
        >
          <Wrench size={15} />
          Start
        </button>
      );
    }

    if (record.maintenance_status === "in_progress") {
      return (
        <button
          className="maintenance-action-btn complete"
          onClick={() => updateStatus(record, "completed")}
          disabled={updatingId === record.maintenance_id}
        >
          <CheckCircle size={15} />
          Complete
        </button>
      );
    }

    return (
      <span className="maintenance-complete-text">
        Completed
      </span>
    );
  };

  return (
    <div className="maintenance-page">
      <div className="maintenance-header">
        <div>
          <h1>Maintenance Management</h1>
          <p>Schedule and monitor vehicle servicing and maintenance.</p>
        </div>

        <div className="maintenance-header-actions">
          <button
            className="maintenance-refresh-btn"
            onClick={fetchData}
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          {canManageMaintenance && (
            <button
              className="maintenance-add-btn"
              onClick={openAddModal}
            >
              <Plus size={18} />
              Schedule Maintenance
            </button>
          )}
        </div>
      </div>

      {!canManageMaintenance && (
        <div className="maintenance-alert maintenance-alert-info" role="note">
          <AlertCircle size={18} />
          <span>
            Staff access: You can view maintenance records but cannot add,
            edit or update them.
          </span>
        </div>
      )}

      {error && !showModal && (
        <div className="maintenance-alert maintenance-alert-error" role="alert" aria-live="assertive">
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

      {notice && !showModal && (
        <div className="maintenance-alert maintenance-alert-success" role="status" aria-live="polite">
          <CheckCircle size={18} />
          <span>{notice}</span>
          <button
            onClick={() => setNotice("")}
            aria-label="Dismiss success message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="maintenance-stats">
        <div className="maintenance-stat-card">
          <div className="maintenance-stat-icon total">
            <ClipboardList />
          </div>
          <div>
            <span>Total Records</span>
            <strong>{stats.total}</strong>
          </div>
        </div>

        <div className="maintenance-stat-card">
          <div className="maintenance-stat-icon scheduled">
            <CalendarDays />
          </div>
          <div>
            <span>Scheduled</span>
            <strong>{stats.scheduled}</strong>
          </div>
        </div>

        <div className="maintenance-stat-card">
          <div className="maintenance-stat-icon progress">
            <Wrench />
          </div>
          <div>
            <span>In Progress</span>
            <strong>{stats.inProgress}</strong>
          </div>
        </div>

        <div className="maintenance-stat-card">
          <div className="maintenance-stat-icon completed">
            <CheckCircle />
          </div>
          <div>
            <span>Completed</span>
            <strong>{stats.completed}</strong>
          </div>
        </div>

        <div className="maintenance-stat-card">
          <div className="maintenance-stat-icon cost">
            <IndianRupee />
          </div>
          <div>
            <span>Total Cost</span>
            <strong className="maintenance-cost-value">
              {formatCurrency(stats.totalCost)}
            </strong>
          </div>
        </div>
      </div>

      <div className="maintenance-content">
        <div className="maintenance-toolbar">
          <div className="maintenance-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search vehicle, description or record ID..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter maintenance status"
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        {loading ? (
          <div className="maintenance-empty">
            <RefreshCw
              className="maintenance-loading-icon"
              size={26}
            />
            <p>Loading maintenance records...</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="maintenance-empty">
            <Wrench size={42} />
            <h3>
              {records.length === 0
                ? "No Maintenance Records Yet"
                : "No Matching Records"}
            </h3>
            <p>
              {records.length === 0
                ? "Schedule maintenance to start tracking vehicle servicing."
                : "Try changing your search or status filter."}
            </p>

            {records.length === 0 && canManageMaintenance && (
              <button
                className="maintenance-add-btn"
                onClick={openAddModal}
              >
                <Plus size={17} />
                Schedule First Maintenance
              </button>
            )}
          </div>
        ) : (
          <div className="maintenance-table-wrap">
            <table className="maintenance-table">
              <thead>
                <tr>
                  <th>Record</th>
                  <th>Vehicle</th>
                  <th>Service Date</th>
                  <th>Description</th>
                  <th>Cost</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredRecords.map((record) => (
                  <tr key={record.maintenance_id}>
                    <td>
                      <strong>
                        MNT-{String(record.maintenance_id).padStart(4, "0")}
                      </strong>
                    </td>

                    <td>
                      <div className="maintenance-info-line">
                        <Truck size={15} />
                        {displayText(record.registration_number || "—")}
                      </div>
                      <small>
                        {displayText(record.vehicle_type || "Vehicle")}
                        {record.model ? ` • ${displayText(record.model)}` : ""}
                      </small>
                    </td>

                    <td>
                      <div className="maintenance-info-line">
                        <CalendarDays size={15} />
                        {formatDate(record.service_date)}
                      </div>
                    </td>

                    <td>
                      <span className="maintenance-description">
                        {record.description || "No description provided"}
                      </span>
                    </td>

                    <td>
                      <strong className="maintenance-cost">
                        {formatCurrency(record.cost)}
                      </strong>
                    </td>

                    <td>
                      <span
                        className={`maintenance-status ${record.maintenance_status}`}
                      >
                        {statusLabel(record.maintenance_status)}
                      </span>
                    </td>

                    <td>
                      <div className="maintenance-row-actions">
                        {canManageMaintenance &&
                          record.maintenance_status !== "completed" && (
                            <button
                              className="maintenance-icon-btn"
                              onClick={() => openEditModal(record)}
                              title="Edit maintenance"
                            >
                              <Pencil size={16} />
                            </button>
                          )}

                        {getStatusActions(record)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="maintenance-footer">
          Showing {filteredRecords.length} of {records.length} records
        </div>
      </div>

      {showModal && canManageMaintenance && (
        <div
          className="maintenance-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="maintenance-modal">
            <div className="maintenance-modal-header">
              <div>
                <h2>
                  {editingRecord
                    ? "Edit Maintenance"
                    : "Schedule Maintenance"}
                </h2>
                <p>Enter vehicle servicing details below.</p>
              </div>

              <button
                className="maintenance-modal-close"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {error && (
                <div className="maintenance-alert maintenance-alert-error modal-alert" role="alert" aria-live="assertive">
                  <AlertCircle size={17} />
                  <span>{error}</span>
                </div>
              )}

              <div className="maintenance-form-group">
                <label htmlFor="vehicle_id">Select Vehicle *</label>
                <select
                  id="vehicle_id"
                  name="vehicle_id"
                  value={form.vehicle_id}
                  onChange={handleChange}
                  required
                >
                  <option value="">Choose a vehicle</option>

                  {vehicles.map((vehicle) => (
                    <option
                      key={vehicle.vehicle_id}
                      value={vehicle.vehicle_id}
                    >
                      {vehicle.registration_number} — {vehicle.vehicle_type}
                      {vehicle.model ? ` (${vehicle.model})` : ""}
                    </option>
                  ))}
                </select>

                {vehicles.length === 0 && (
                  <small className="maintenance-field-note">
                    No vehicles found. Add a vehicle before scheduling maintenance.
                  </small>
                )}
              </div>

              <div className="maintenance-form-group">
                <label htmlFor="service_date">Service Date *</label>
                <input
                  id="service_date"
                  name="service_date"
                  type="date"
                  value={form.service_date}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="maintenance-form-group">
                <label htmlFor="description">Maintenance Description</label>
                <textarea
                  id="description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Describe the service or repair required..."
                  rows="4"
                />
              </div>

              <div className="maintenance-form-group">
                <label htmlFor="cost">Estimated / Actual Cost (₹)</label>
                <input
                  id="cost"
                  name="cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.cost}
                  onChange={handleChange}
                  placeholder="Enter maintenance cost"
                  required
                />
              </div>

              <div className="maintenance-modal-actions">
                <button
                  type="button"
                  className="maintenance-cancel-btn"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="maintenance-add-btn"
                  disabled={saving || vehicles.length === 0}
                >
                  <Save size={17} />
                  {saving
                    ? "Saving..."
                    : editingRecord
                      ? "Save Changes"
                      : "Schedule Maintenance"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Maintenance;

