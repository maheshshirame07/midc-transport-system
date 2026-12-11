
import { apiFetch } from "../utils/api";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Search,
  RefreshCw,
  CheckCircle,
  Activity,
  Ban,
  Plus,
  X,
  Save,
  Pencil,
  Power,
  Phone,
  CalendarDays
} from "lucide-react";
import "./Drivers.css";

const API_URL = `${import.meta.env.VITE_API_BASE_URL}/api/drivers`;

const initialForm = {
  driver_name: "",
  phone: "",
  license_number: "",
  license_expiry: "",
  status: "available"
};

function formatDateForInput(value) {
  if (!value) return "";

  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  return new Date(value).toISOString().slice(0, 10);
}

function formatDate(value) {
  if (!value) return "Not provided";

  const date = formatDateForInput(value);
  const parts = date.split("-");

  if (parts.length !== 3) return date;

  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

function getLicenseStatus(value) {
  if (!value) {
    return { label: "Not provided", className: "unknown" };
  }

  const expiry = new Date(`${formatDateForInput(value)}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (expiry < today) {
    return { label: "Expired", className: "expired" };
  }

  const daysLeft = Math.ceil(
    (expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (daysLeft <= 30) {
    return {
      label: `Expires in ${daysLeft} days`,
      className: "expiring"
    };
  }

  return { label: "Valid", className: "valid" };
}

function Drivers() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);

  const [formData, setFormData] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Read logged-in user's role.
  const currentUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("midc_tms_user") || "{}");
    } catch {
      return {};
    }
  })();

  const canManageDrivers =
    currentUser.role === "admin" || currentUser.role === "manager";

  // Fetch drivers.
  const fetchDrivers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await apiFetch(API_URL);
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to fetch drivers");
      }

      setDrivers(result.data || []);
    } catch (err) {
      console.error("Driver API error:", err);
      setError(err.message || "Backend connection failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDrivers();
  }, [fetchDrivers]);

  // Handle form input.
  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  // Open add form.
  const openAddForm = () => {
    if (!canManageDrivers) return;

    setEditingDriver(null);
    setFormData({ ...initialForm });
    setFormError("");
    setShowForm(true);
  };

  // Open edit form.
  const openEditForm = (driver) => {
    if (!canManageDrivers) return;

    setEditingDriver(driver);

    setFormData({
      driver_name: driver.driver_name || "",
      phone: driver.phone || "",
      license_number: driver.license_number || "",
      license_expiry: formatDateForInput(driver.license_expiry),
      status: driver.status || "available"
    });

    setFormError("");
    setShowForm(true);
  };

  // Close form.
  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingDriver(null);
    setFormData({ ...initialForm });
    setFormError("");
  };

  // Add or update driver.
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!canManageDrivers) return;

    setFormError("");

    if (
      !formData.driver_name.trim() ||
      !formData.phone.trim() ||
      !formData.license_number.trim()
    ) {
      setFormError("Name, phone and licence number are required.");
      return;
    }

    const phone = formData.phone.trim();

    if (!/^[0-9+\-\s()]{7,15}$/.test(phone)) {
      setFormError("Please enter a valid phone number.");
      return;
    }

    if (formData.license_expiry) {
      const expiry = new Date(
        `${formData.license_expiry}T00:00:00`
      );

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (Number.isNaN(expiry.getTime()) || expiry < today) {
        setFormError("Licence expiry date cannot be in the past.");
        return;
      }
    }

    try {
      setSaving(true);

      const isEditing = Boolean(editingDriver);

      const url = isEditing
        ? `${API_URL}/${editingDriver.driver_id}`
        : API_URL;

      const method = isEditing ? "PUT" : "POST";

      const payload = {
        driver_name: formData.driver_name.trim(),
        phone,
        license_number: formData.license_number.trim(),
        license_expiry: formData.license_expiry || null
      };

      if (isEditing) {
        payload.status = formData.status;
      }

      const response = await apiFetch(url, {
        method,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            (isEditing
              ? "Unable to update driver"
              : "Unable to add driver")
        );
      }

      setShowForm(false);
      setEditingDriver(null);
      setFormData({ ...initialForm });

      setSuccessMessage(
        isEditing
          ? "Driver updated successfully!"
          : "Driver added successfully!"
      );

      await fetchDrivers();
    } catch (err) {
      console.error("Driver save error:", err);
      setFormError(err.message || "Unable to save driver");
    } finally {
      setSaving(false);
    }
  };

  // Deactivate driver.
  const handleDeactivate = async (driver) => {
    if (!canManageDrivers) return;

    if (
      driver.status === "inactive" ||
      driver.status === "on_trip"
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${driver.driver_name}?`
    );

    if (!confirmed) return;

    try {
      setActionLoadingId(driver.driver_id);
      setError("");
      setSuccessMessage("");

      const response = await apiFetch(
        `${API_URL}/${driver.driver_id}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to deactivate driver"
        );
      }

      setSuccessMessage(
        `${driver.driver_name} deactivated successfully!`
      );

      await fetchDrivers();
    } catch (err) {
      console.error("Driver deactivation error:", err);
      setError(err.message || "Unable to deactivate driver");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Statistics.
  const statistics = [
    {
      title: "Total Drivers",
      value: drivers.length,
      icon: Users
    },
    {
      title: "Available",
      value: drivers.filter((d) => d.status === "available").length,
      icon: CheckCircle
    },
    {
      title: "On Trip",
      value: drivers.filter((d) => d.status === "on_trip").length,
      icon: Activity
    },
    {
      title: "Inactive",
      value: drivers.filter((d) => d.status === "inactive").length,
      icon: Ban
    }
  ];

  // Search and filter.
  const filteredDrivers = useMemo(() => {
    return drivers.filter((driver) => {
      const searchText = search.toLowerCase();

      const matchesSearch = [
        driver.driver_name,
        driver.phone,
        driver.license_number
      ].some((value) =>
        String(value || "").toLowerCase().includes(searchText)
      );

      const matchesStatus =
        statusFilter === "all" ||
        driver.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [drivers, search, statusFilter]);

  const formatStatus = (status) => {
    const labels = {
      available: "Available",
      on_trip: "On Trip",
      inactive: "Inactive"
    };

    return labels[status] || status || "Unknown";
  };

  return (
    <div className="dashboard drivers-page">
      <div className="page-heading drivers-heading">
        <div>
          <h1>Driver Management</h1>
          <p>Manage driver information, licences and availability.</p>
        </div>

        <div className="driver-heading-actions">
          <button
            className="driver-refresh-btn"
            onClick={fetchDrivers}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          {canManageDrivers && (
            <button
              className="add-driver-btn"
              onClick={openAddForm}
            >
              <Plus size={17} />
              Add Driver
            </button>
          )}
        </div>
      </div>

      {!canManageDrivers && (
        <div className="driver-success" role="status" aria-live="polite">
          Staff access: You can view, search and filter driver records.
          Driver management actions are restricted.
        </div>
      )}

      {successMessage && (
        <div className="driver-success" role="status" aria-live="polite">
          {successMessage}
          <button onClick={() => setSuccessMessage("")}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className="driver-stats-grid">
        {statistics.map((item) => {
          const Icon = item.icon;

          return (
            <div className="driver-stat-card" key={item.title}>
              <div className="driver-stat-icon">
                <Icon size={21} />
              </div>

              <h2>{loading ? "..." : item.value}</h2>
              <p>{item.title}</p>
            </div>
          );
        })}
      </div>

      <div className="driver-table-section">
        <div className="driver-section-heading">
          <div>
            <h2>All Drivers</h2>
            <p>
              {loading
                ? "Loading driver records..."
                : `${filteredDrivers.length} driver(s) found`}
            </p>
          </div>
        </div>

        <div className="driver-toolbar">
          <div className="driver-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search name, phone or licence number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="driver-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="available">Available</option>
            <option value="on_trip">On Trip</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {error && (
          <div className="driver-error" role="alert" aria-live="assertive">
            <p>{error}</p>
            <button onClick={fetchDrivers}>Try Again</button>
          </div>
        )}

        <div className="driver-table-wrapper">
          <table className="driver-table">
            <thead>
              <tr>
                <th>Driver ID</th>
                <th>Driver Name</th>
                <th>Phone</th>
                <th>Licence Number</th>
                <th>Licence Expiry</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {!loading && !error && filteredDrivers.length === 0 && (
                <tr>
                  <td colSpan="7" className="driver-empty">
                    <Users size={35} />

                    <h3>
                      {drivers.length === 0
                        ? "No drivers registered yet"
                        : "No matching drivers found"}
                    </h3>

                    <p>
                      {drivers.length === 0
                        ? canManageDrivers
                          ? "Add your first driver to manage your fleet."
                          : "No driver records are available."
                        : "Try changing your search or status filter."}
                    </p>
                  </td>
                </tr>
              )}

              {filteredDrivers.map((driver) => {
                const licence = getLicenseStatus(driver.license_expiry);

                return (
                  <tr key={driver.driver_id}>
                    <td>#{driver.driver_id}</td>

                    <td className="driver-name">
                      {driver.driver_name}
                    </td>

                    <td>
                      <span className="driver-phone">
                        <Phone size={14} />
                        {driver.phone}
                      </span>
                    </td>

                    <td>{driver.license_number}</td>

                    <td>
                      <div className="driver-expiry">
                        <span>{formatDate(driver.license_expiry)}</span>
                        <span
                          className={`driver-license-badge ${licence.className}`}
                        >
                          {licence.label}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`driver-status ${driver.status || "unknown"}`}
                      >
                        {formatStatus(driver.status)}
                      </span>
                    </td>

                    <td>
                      <div className="driver-action-buttons">
                        {canManageDrivers ? (
                          <>
                            <button
                              type="button"
                              className="edit-driver-btn"
                              onClick={() => openEditForm(driver)}
                              disabled={actionLoadingId === driver.driver_id}
                              title="Edit Driver"
                            >
                              <Pencil size={15} />
                              Edit
                            </button>

                            <button
                              type="button"
                              className="deactivate-driver-btn"
                              onClick={() => handleDeactivate(driver)}
                              disabled={
                                driver.status === "inactive" ||
                                driver.status === "on_trip" ||
                                actionLoadingId === driver.driver_id
                              }
                              title={
                                driver.status === "on_trip"
                                  ? "Driver is currently on a trip"
                                  : "Deactivate Driver"
                              }
                            >
                              <Power size={15} />
                              {actionLoadingId === driver.driver_id
                                ? "Processing..."
                                : driver.status === "inactive"
                                  ? "Inactive"
                                  : "Deactivate"}
                            </button>
                          </>
                        ) : (
                          <span>View Only</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && canManageDrivers && (
        <div
          className="driver-modal-overlay"
          onClick={closeForm}
        >
          <div
            className="driver-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="driver-modal-header">
              <div>
                <h2>
                  {editingDriver ? "Edit Driver" : "Add New Driver"}
                </h2>

                <p>
                  {editingDriver
                    ? "Update driver information below."
                    : "Enter the driver information below."}
                </p>
              </div>

              <button
                className="driver-modal-close"
                onClick={closeForm}
                disabled={saving}
                type="button"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="driver-form-grid">
                <div className="driver-form-group full-width">
                  <label>Driver Name *</label>

                  <input
                    type="text"
                    name="driver_name"
                    placeholder="Enter full name"
                    value={formData.driver_name}
                    onChange={handleInputChange}
                    required
                    maxLength={100}
                  />
                </div>

                <div className="driver-form-group">
                  <label>Phone Number *</label>

                  <input
                    type="tel"
                    name="phone"
                    placeholder="Enter phone number"
                    value={formData.phone}
                    onChange={handleInputChange}
                    required
                    maxLength={15}
                  />
                </div>

                <div className="driver-form-group">
                  <label>Licence Number *</label>

                  <input
                    type="text"
                    name="license_number"
                    placeholder="Enter licence number"
                    value={formData.license_number}
                    onChange={handleInputChange}
                    required
                    maxLength={50}
                  />
                </div>

                <div className="driver-form-group full-width">
                  <label>Licence Expiry Date</label>

                  <div className="driver-date-input">
                    <CalendarDays size={17} />

                    <input
                      type="date"
                      name="license_expiry"
                      value={formData.license_expiry}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                {editingDriver && (
                  <div className="driver-form-group full-width">
                    <label>Driver Status</label>

                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleInputChange}
                    >
                      <option value="available">Available</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                )}
              </div>

              {formError && (
                <div className="driver-form-error" role="alert" aria-live="assertive">
                  {formError}
                </div>
              )}

              <div className="driver-form-actions">
                <button
                  type="button"
                  className="driver-cancel-btn"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-driver-btn"
                  disabled={saving}
                >
                  <Save size={16} />

                  {saving
                    ? "Saving..."
                    : editingDriver
                      ? "Update Driver"
                      : "Save Driver"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Drivers;
