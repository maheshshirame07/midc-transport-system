
import { apiFetch } from "../utils/api";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Truck,
  Search,
  RefreshCw,
  CheckCircle,
  Activity,
  Wrench,
  Ban,
  Plus,
  X,
  Save,
  Pencil,
  Power
} from "lucide-react";
import "./Vehicles.css";

const API_URL = `${import.meta.env.VITE_API_BASE_URL}/api/vehicles`;

const initialForm = {
  registration_number: "",
  vehicle_type: "",
  model: "",
  capacity: "",
  capacity_unit: "TON",
  status: "available"
};

function Vehicles() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);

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

  const canManageVehicles =
    currentUser.role === "admin" || currentUser.role === "manager";

  // Fetch all vehicles.
  const fetchVehicles = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await apiFetch(API_URL);
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to fetch vehicles");
      }

      setVehicles(result.data || []);
    } catch (err) {
      console.error("Vehicle API error:", err);
      setError(err.message || "Backend connection failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  // Handle input changes.
  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  // Open Add Vehicle modal.
  const openAddForm = () => {
    if (!canManageVehicles) return;

    setEditingVehicle(null);
    setFormData({ ...initialForm });
    setFormError("");
    setSuccessMessage("");
    setShowAddForm(true);
  };

  // Open Edit Vehicle modal.
  const openEditForm = (vehicle) => {
    if (!canManageVehicles) return;

    setEditingVehicle(vehicle);

    setFormData({
      registration_number: vehicle.registration_number || "",
      vehicle_type: vehicle.vehicle_type || "",
      model: vehicle.model || "",
      capacity: vehicle.capacity ?? "",
      capacity_unit: vehicle.capacity_unit || "TON",
      status: vehicle.status || "available"
    });

    setFormError("");
    setSuccessMessage("");
    setShowAddForm(true);
  };

  // Close modal.
  const closeForm = () => {
    if (saving) return;

    setShowAddForm(false);
    setEditingVehicle(null);
    setFormData({ ...initialForm });
    setFormError("");
  };

  // Add or Update Vehicle.
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!canManageVehicles) return;

    setFormError("");
    setSuccessMessage("");

    if (
      !formData.registration_number.trim() ||
      !formData.vehicle_type.trim()
    ) {
      setFormError("Registration number and vehicle type are required.");
      return;
    }

    if (
      formData.capacity !== "" &&
      (!Number.isFinite(Number(formData.capacity)) ||
        Number(formData.capacity) < 0)
    ) {
      setFormError("Capacity must be a valid non-negative number.");
      return;
    }

    try {
      setSaving(true);

      const isEditing = Boolean(editingVehicle);

      const url = isEditing
        ? `${API_URL}/${editingVehicle.vehicle_id}`
        : API_URL;

      const method = isEditing ? "PUT" : "POST";

      const payload = {
        registration_number: formData.registration_number.trim(),
        vehicle_type: formData.vehicle_type.trim(),
        model: formData.model.trim(),
        capacity:
          formData.capacity === ""
            ? null
            : Number(formData.capacity),
        capacity_unit: formData.capacity_unit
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
              ? "Unable to update vehicle"
              : "Unable to add vehicle")
        );
      }

      setShowAddForm(false);
      setEditingVehicle(null);
      setFormData({ ...initialForm });

      setSuccessMessage(
        isEditing
          ? "Vehicle updated successfully!"
          : "Vehicle added successfully!"
      );

      await fetchVehicles();
    } catch (err) {
      console.error("Vehicle save error:", err);
      setFormError(err.message || "Unable to save vehicle");
    } finally {
      setSaving(false);
    }
  };

  // Safely deactivate vehicle.
  const handleDeactivate = async (vehicle) => {
    if (!canManageVehicles) return;

    if (
      vehicle.status === "inactive" ||
      vehicle.status === "on_trip"
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to deactivate vehicle ${vehicle.registration_number}?`
    );

    if (!confirmed) return;

    try {
      setActionLoadingId(vehicle.vehicle_id);
      setError("");
      setSuccessMessage("");

      const response = await apiFetch(
        `${API_URL}/${vehicle.vehicle_id}`,
        {
          method: "DELETE"
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to deactivate vehicle"
        );
      }

      setSuccessMessage(
        `${vehicle.registration_number} deactivated successfully!`
      );

      await fetchVehicles();
    } catch (err) {
      console.error("Vehicle deactivation error:", err);
      setError(err.message || "Unable to deactivate vehicle");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Vehicle statistics.
  const statistics = [
    {
      title: "Total Vehicles",
      value: vehicles.length,
      icon: Truck
    },
    {
      title: "Available",
      value: vehicles.filter((v) => v.status === "available").length,
      icon: CheckCircle
    },
    {
      title: "On Trip",
      value: vehicles.filter((v) => v.status === "on_trip").length,
      icon: Activity
    },
    {
      title: "Maintenance",
      value: vehicles.filter((v) => v.status === "maintenance").length,
      icon: Wrench
    },
    {
      title: "Inactive",
      value: vehicles.filter((v) => v.status === "inactive").length,
      icon: Ban
    }
  ];

  // Search and filtering.
  const filteredVehicles = useMemo(() => {
    return vehicles.filter((vehicle) => {
      const searchText = search.toLowerCase();

      const matchesSearch = [
        vehicle.registration_number,
        vehicle.vehicle_type,
        vehicle.model
      ].some((value) =>
        String(value || "").toLowerCase().includes(searchText)
      );

      const matchesStatus =
        statusFilter === "all" ||
        vehicle.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [vehicles, search, statusFilter]);

  // Format vehicle status.
  const formatStatus = (status) => {
    const labels = {
      available: "Available",
      on_trip: "On Trip",
      maintenance: "Maintenance",
      inactive: "Inactive"
    };

    return labels[status] || status || "Unknown";
  };

  return (
    <div className="dashboard vehicles-page">
      <div className="page-heading vehicles-heading">
        <div>
          <h1>Vehicle Management</h1>
          <p>Manage and monitor your transportation fleet.</p>
        </div>

        <div className="vehicle-heading-actions">
          <button
            className="refresh-btn"
            onClick={fetchVehicles}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          {canManageVehicles && (
            <button
              className="add-vehicle-btn"
              onClick={openAddForm}
            >
              <Plus size={17} />
              Add Vehicle
            </button>
          )}
        </div>
      </div>

      {!canManageVehicles && (
        <div className="vehicle-success" role="status" aria-live="polite">
          Staff access: You can view, search and filter vehicles.
          Vehicle management actions are restricted.
        </div>
      )}

      {successMessage && (
        <div className="vehicle-success" role="status" aria-live="polite">
          {successMessage}
          <button onClick={() => setSuccessMessage("")}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className="vehicle-stats-grid">
        {statistics.map((item) => {
          const Icon = item.icon;

          return (
            <div className="vehicle-stat-card" key={item.title}>
              <div className="vehicle-stat-icon">
                <Icon size={21} />
              </div>

              <h2>{loading ? "..." : item.value}</h2>
              <p>{item.title}</p>
            </div>
          );
        })}
      </div>

      <div className="vehicle-table-section">
        <div className="vehicle-section-heading">
          <div>
            <h2>All Vehicles</h2>
            <p>
              {loading
                ? "Loading vehicle records..."
                : `${filteredVehicles.length} vehicle(s) found`}
            </p>
          </div>
        </div>

        <div className="vehicle-toolbar">
          <div className="vehicle-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search registration, type or model..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="vehicle-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="available">Available</option>
            <option value="on_trip">On Trip</option>
            <option value="maintenance">Maintenance</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {error && (
          <div className="vehicle-error" role="alert" aria-live="assertive">
            <p>{error}</p>
            <button onClick={fetchVehicles}>Try Again</button>
          </div>
        )}

        <div className="vehicle-table-wrapper">
          <table className="vehicle-table">
            <thead>
              <tr>
                <th>Vehicle ID</th>
                <th>Registration Number</th>
                <th>Vehicle Type</th>
                <th>Model</th>
                <th>Capacity</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {!loading && !error && filteredVehicles.length === 0 && (
                <tr>
                  <td colSpan="7" className="vehicle-empty">
                    <Truck size={35} />

                    <h3>
                      {vehicles.length === 0
                        ? "No vehicles registered yet"
                        : "No matching vehicles found"}
                    </h3>

                    <p>
                      {vehicles.length === 0
                        ? canManageVehicles
                          ? "Add your first vehicle to start managing your fleet."
                          : "No vehicle records are available."
                        : "Try changing your search or status filter."}
                    </p>
                  </td>
                </tr>
              )}

              {filteredVehicles.map((vehicle) => (
                <tr key={vehicle.vehicle_id}>
                  <td>#{vehicle.vehicle_id}</td>

                  <td className="registration-number">
                    {vehicle.registration_number}
                  </td>

                  <td>{vehicle.vehicle_type}</td>

                  <td>{vehicle.model || "-"}</td>

                  <td>
                    {vehicle.capacity ?? "-"}
                    {vehicle.capacity != null &&
                      ` ${vehicle.capacity_unit || "TON"}`}
                  </td>

                  <td>
                    <span
                      className={`vehicle-status ${vehicle.status || "unknown"}`}
                    >
                      {formatStatus(vehicle.status)}
                    </span>
                  </td>

                  <td>
                    <div className="vehicle-action-buttons">
                      {canManageVehicles ? (
                        <>
                          <button
                            type="button"
                            className="edit-vehicle-btn"
                            onClick={() => openEditForm(vehicle)}
                            disabled={actionLoadingId === vehicle.vehicle_id}
                            title="Edit Vehicle"
                          >
                            <Pencil size={15} />
                            Edit
                          </button>

                          <button
                            type="button"
                            className="deactivate-vehicle-btn"
                            onClick={() => handleDeactivate(vehicle)}
                            disabled={
                              vehicle.status === "inactive" ||
                              vehicle.status === "on_trip" ||
                              actionLoadingId === vehicle.vehicle_id
                            }
                            title={
                              vehicle.status === "on_trip"
                                ? "Vehicle currently on a trip"
                                : "Deactivate Vehicle"
                            }
                          >
                            <Power size={15} />
                            {actionLoadingId === vehicle.vehicle_id
                              ? "Processing..."
                              : vehicle.status === "inactive"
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
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAddForm && canManageVehicles && (
        <div
          className="vehicle-modal-overlay"
          onClick={closeForm}
        >
          <div
            className="vehicle-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="vehicle-modal-header">
              <div>
                <h2>
                  {editingVehicle ? "Edit Vehicle" : "Add New Vehicle"}
                </h2>

                <p>
                  {editingVehicle
                    ? "Update the vehicle information below."
                    : "Enter the vehicle information below."}
                </p>
              </div>

              <button
                className="modal-close-btn"
                onClick={closeForm}
                disabled={saving}
                type="button"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="vehicle-form-grid">
                <div className="vehicle-form-group">
                  <label>Registration Number *</label>

                  <input
                    type="text"
                    name="registration_number"
                    placeholder="e.g. MH14AB1234"
                    value={formData.registration_number}
                    onChange={handleInputChange}
                    required
                    maxLength={20}
                  />
                </div>

                <div className="vehicle-form-group">
                  <label>Vehicle Type *</label>

                  <input
                    type="text"
                    name="vehicle_type"
                    placeholder="e.g. Truck, Van, Bus"
                    value={formData.vehicle_type}
                    onChange={handleInputChange}
                    required
                    maxLength={50}
                  />
                </div>

                <div className="vehicle-form-group full-width">
                  <label>Vehicle Model</label>

                  <input
                    type="text"
                    name="model"
                    placeholder="e.g. Tata 407"
                    value={formData.model}
                    onChange={handleInputChange}
                    maxLength={100}
                  />
                </div>

                <div className="vehicle-form-group">
                  <label>Capacity</label>

                  <input
                    type="number"
                    name="capacity"
                    placeholder="e.g. 10"
                    value={formData.capacity}
                    onChange={handleInputChange}
                    min="0"
                    step="any"
                  />
                </div>

                <div className="vehicle-form-group">
                  <label>Capacity Unit</label>

                  <select
                    name="capacity_unit"
                    value={formData.capacity_unit}
                    onChange={handleInputChange}
                  >
                    <option value="TON">Ton</option>
                    <option value="KG">Kilogram</option>
                    <option value="LITRE">Litre</option>
                    <option value="SEATS">Seats</option>
                  </select>
                </div>

                {editingVehicle && (
                  <div className="vehicle-form-group full-width">
                    <label>Vehicle Status</label>

                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleInputChange}
                    >
                      <option value="available">Available</option>
                      <option value="on_trip">On Trip</option>
                      <option value="maintenance">Maintenance</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                )}
              </div>

              {formError && (
                <div className="vehicle-form-error" role="alert" aria-live="assertive">
                  {formError}
                </div>
              )}

              <div className="vehicle-form-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-vehicle-btn"
                  disabled={saving}
                >
                  <Save size={16} />

                  {saving
                    ? "Saving..."
                    : editingVehicle
                      ? "Update Vehicle"
                      : "Save Vehicle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Vehicles;

