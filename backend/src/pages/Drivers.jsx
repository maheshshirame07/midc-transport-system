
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
  CalendarDays,
  Phone,
  IdCard
} from "lucide-react";

import "./Drivers.css";

const API_URL = "http://localhost:5000/api/drivers";

const initialForm = {
  driver_name: "",
  phone: "",
  license_number: "",
  license_expiry: "",
  status: "available"
};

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

  // Fetch drivers from MySQL through Express API
  const fetchDrivers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(API_URL);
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

  // Convert database date into HTML date input format
  const formatDateForInput = (date) => {
    if (!date) return "";

    if (date instanceof Date) {
      return date.toISOString().slice(0, 10);
    }

    return String(date).slice(0, 10);
  };

  // Handle form inputs
  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData(previous => ({
      ...previous,
      [name]: value
    }));
  };

  // Open Add Driver form
  const openAddForm = () => {
    setEditingDriver(null);
    setFormData(initialForm);
    setFormError("");
    setSuccessMessage("");
    setShowForm(true);
  };

  // Open Edit Driver form
  const openEditForm = (driver) => {
    setEditingDriver(driver);

    setFormData({
      driver_name: driver.driver_name || "",
      phone: driver.phone || "",
      license_number: driver.license_number || "",
      license_expiry: formatDateForInput(driver.license_expiry),
      status: driver.status || "available"
    });

    setFormError("");
    setSuccessMessage("");
    setShowForm(true);
  };

  // Close form
  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingDriver(null);
    setFormData(initialForm);
    setFormError("");
  };

  // Add or Update Driver
  const handleSubmit = async (e) => {
    e.preventDefault();

    setFormError("");
    setSuccessMessage("");

    if (
      !formData.driver_name.trim() ||
      !formData.phone.trim() ||
      !formData.license_number.trim()
    ) {
      setFormError(
        "Driver name, phone number and licence number are required."
      );
      return;
    }

    const phonePattern = /^[0-9+\-\s()]{7,15}$/;

    if (!phonePattern.test(formData.phone.trim())) {
      setFormError("Please enter a valid phone number.");
      return;
    }

    if (
      formData.license_expiry &&
      new Date(formData.license_expiry + "T00:00:00") < new Date(new Date().toDateString())
    ) {
      setFormError("Licence expiry date cannot be in the past.");
      return;
    }

    const payload = {
      driver_name: formData.driver_name.trim(),
      phone: formData.phone.trim(),
      license_number: formData.license_number.trim().toUpperCase(),
      license_expiry: formData.license_expiry || null
    };

    // Do not manually change on_trip status.
    if (editingDriver && editingDriver.status !== "on_trip") {
      payload.status = formData.status;
    }

    try {
      setSaving(true);

      const url = editingDriver
        ? `${API_URL}/${editingDriver.driver_id}`
        : API_URL;

      const response = await fetch(url, {
        method: editingDriver ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save driver");
      }

      setShowForm(false);
      setEditingDriver(null);
      setFormData(initialForm);

      setSuccessMessage(
        editingDriver
          ? "Driver updated successfully!"
          : "Driver added successfully!"
      );

      await fetchDrivers();

    } catch (err) {
      console.error("Save driver error:", err);
      setFormError(err.message || "Unable to save driver");

    } finally {
      setSaving(false);
    }
  };

  // Deactivate driver
  const handleDeactivate = async (driver) => {
    if (driver.status === "on_trip") {
      alert("A driver currently on a trip cannot be deactivated.");
      return;
    }

    if (driver.status === "inactive") {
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

      const response = await fetch(
        `${API_URL}/${driver.driver_id}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to deactivate driver");
      }

      setSuccessMessage("Driver deactivated successfully!");

      await fetchDrivers();

    } catch (err) {
      console.error("Deactivate driver error:", err);
      setError(err.message || "Unable to deactivate driver");

    } finally {
      setActionLoadingId(null);
    }
  };

  // Calculate statistics
  const statistics = [
    {
      title: "Total Drivers",
      value: drivers.length,
      icon: Users
    },
    {
      title: "Available",
      value: drivers.filter(d => d.status === "available").length,
      icon: CheckCircle
    },
    {
      title: "On Trip",
      value: drivers.filter(d => d.status === "on_trip").length,
      icon: Activity
    },
    {
      title: "Inactive",
      value: drivers.filter(d => d.status === "inactive").length,
      icon: Ban
    }
  ];

  // Search and filter
  const filteredDrivers = useMemo(() => {
    return drivers.filter(driver => {
      const searchText = search.toLowerCase();

      const matchesSearch = [
        driver.driver_name,
        driver.phone,
        driver.license_number
      ].some(value =>
        String(value || "").toLowerCase().includes(searchText)
      );

      const matchesStatus =
        statusFilter === "all" ||
        driver.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [drivers, search, statusFilter]);

  // Licence expiry label
  const getLicenceExpiry = (date) => {
    if (!date) {
      return { label: "Not provided", type: "unknown" };
    }

    const expiry = new Date(formatDateForInput(date) + "T00:00:00");
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const daysLeft = Math.ceil(
      (expiry - today) / (1000 * 60 * 60 * 24)
    );

    if (daysLeft < 0) {
      return { label: "Expired", type: "expired" };
    }

    if (daysLeft <= 30) {
      return {
        label: `${daysLeft} day(s) left`,
        type: "expiring"
      };
    }

    return {
      label: formatDateForInput(date),
      type: "valid"
    };
  };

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

      {/* Page heading */}
      <div className="page-heading drivers-heading">
        <div>
          <h1>Driver Management</h1>
          <p>Manage driver information and licence records.</p>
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

          <button
            className="add-driver-btn"
            onClick={openAddForm}
          >
            <Plus size={17} />
            Add Driver
          </button>

        </div>
      </div>

      {/* Success message */}
      {successMessage && (
        <div className="driver-success">
          {successMessage}

          <button onClick={() => setSuccessMessage("")}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* API error */}
      {error && (
        <div className="driver-error">
          {error}
        </div>
      )}

      {/* Statistics */}
      <div className="driver-stats-grid">

        {statistics.map(item => {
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

      {/* Drivers table */}
      <div className="driver-table-section">

        <div className="driver-section-heading">
          <div>
            <h2>All Drivers</h2>
            <p>
              {loading
                ? "Loading driver records..."
                : `${filteredDrivers.length} driver(s) found`
              }
            </p>
          </div>
        </div>

        {/* Search and filter */}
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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="driver-filter"
          >
            <option value="all">All Status</option>
            <option value="available">Available</option>
            <option value="on_trip">On Trip</option>
            <option value="inactive">Inactive</option>
          </select>

        </div>

        {/* Table */}
        <div className="driver-table-wrapper">

          <table className="driver-table">

            <thead>
              <tr>
                <th>ID</th>
                <th>Driver Details</th>
                <th>Phone</th>
                <th>Licence Number</th>
                <th>Licence Expiry</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {loading ? (
                <tr>
                  <td colSpan="7" className="driver-empty">
                    Loading drivers...
                  </td>
                </tr>
              ) : error && drivers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="driver-empty">
                    Unable to load drivers.
                  </td>
                </tr>
              ) : filteredDrivers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="driver-empty">
                    No drivers found. Click Add Driver to register one.
                  </td>
                </tr>
              ) : (
                filteredDrivers.map(driver => {
                  const expiry = getLicenceExpiry(
                    driver.license_expiry
                  );

                  return (
                    <tr key={driver.driver_id}>

                      <td>#{driver.driver_id}</td>

                      <td>
                        <div className="driver-name-cell">
                          <div className="driver-avatar">
                            {driver.driver_name?.charAt(0).toUpperCase()}
                          </div>

                          <strong>{driver.driver_name}</strong>
                        </div>
                      </td>

                      <td>
                        <span className="driver-contact">
                          <Phone size={14} />
                          {driver.phone}
                        </span>
                      </td>

                      <td>
                        <span className="driver-license">
                          <IdCard size={15} />
                          {driver.license_number}
                        </span>
                      </td>

                      <td>
                        <div className={`licence-expiry ${expiry.type}`}>
                          <CalendarDays size={14} />
                          {expiry.label}
                        </div>
                      </td>

                      <td>
                        <span className={`driver-status ${driver.status}`}>
                          {formatStatus(driver.status)}
                        </span>
                      </td>

                      <td>
                        <div className="driver-action-buttons">

                          <button
                            className="driver-edit-btn"
                            title="Edit Driver"
                            onClick={() => openEditForm(driver)}
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            className="driver-deactivate-btn"
                            title="Deactivate Driver"
                            onClick={() => handleDeactivate(driver)}
                            disabled={
                              driver.status === "inactive" ||
                              driver.status === "on_trip" ||
                              actionLoadingId === driver.driver_id
                            }
                          >
                            <Power size={15} />
                          </button>

                        </div>
                      </td>

                    </tr>
                  );
                })
              )}

            </tbody>

          </table>

        </div>
      </div>

      {/* Add / Edit Driver Modal */}
      {showForm && (
        <div className="driver-modal-overlay">

          <div className="driver-modal">

            <div className="driver-modal-header">
              <div>
                <h2>
                  {editingDriver ? "Edit Driver" : "Add New Driver"}
                </h2>

                <p>
                  Enter the driver's personal and licence information.
                </p>
              </div>

              <button
                className="driver-modal-close"
                onClick={closeForm}
                disabled={saving}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>

              <div className="driver-form-grid">

                <div className="driver-form-group full-width">
                  <label>Driver Full Name *</label>

                  <input
                    type="text"
                    name="driver_name"
                    placeholder="Enter driver full name"
                    value={formData.driver_name}
                    onChange={handleInputChange}
                    maxLength="100"
                    required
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
                    maxLength="15"
                    required
                  />
                </div>

                <div className="driver-form-group">
                  <label>Driving Licence Number *</label>

                  <input
                    type="text"
                    name="license_number"
                    placeholder="Enter licence number"
                    value={formData.license_number}
                    onChange={handleInputChange}
                    maxLength="50"
                    required
                  />
                </div>

                <div className="driver-form-group">
                  <label>Licence Expiry Date</label>

                  <input
                    type="date"
                    name="license_expiry"
                    value={formData.license_expiry}
                    onChange={handleInputChange}
                  />
                </div>

                {editingDriver && editingDriver.status !== "on_trip" && (
                  <div className="driver-form-group">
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

                {editingDriver?.status === "on_trip" && (
                  <div className="driver-form-note full-width">
                    This driver is currently on a trip. Trip status
                    will be managed through the Trips module.
                  </div>
                )}

              </div>

              {formError && (
                <div className="driver-form-error">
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
                  className="driver-save-btn"
                  disabled={saving}
                >
                  <Save size={16} />
                  {saving
                    ? "Saving..."
                    : editingDriver
                      ? "Update Driver"
                      : "Save Driver"
                  }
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
