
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
  Save
} from "lucide-react";

import "./Vehicles.css";

const API_URL = "http://localhost:5000/api/vehicles";

const initialForm = {
  registration_number: "",
  vehicle_type: "",
  model: "",
  capacity: "",
  capacity_unit: "TON"
};

function Vehicles() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Fetch vehicles from backend
  const fetchVehicles = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(API_URL);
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

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData(previous => ({
      ...previous,
      [name]: value
    }));
  };

  // Open add vehicle form
  const openAddForm = () => {
    setFormData(initialForm);
    setFormError("");
    setSuccessMessage("");
    setShowAddForm(true);
  };

  // Add vehicle to database
  const handleAddVehicle = async (e) => {
    e.preventDefault();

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

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          registration_number: formData.registration_number.trim(),
          vehicle_type: formData.vehicle_type.trim(),
          model: formData.model.trim(),
          capacity:
            formData.capacity === ""
              ? null
              : Number(formData.capacity),
          capacity_unit: formData.capacity_unit
        })
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to add vehicle");
      }

      setShowAddForm(false);
      setFormData(initialForm);
      setSuccessMessage("Vehicle added successfully!");

      await fetchVehicles();

    } catch (err) {
      console.error("Add vehicle error:", err);
      setFormError(err.message || "Unable to add vehicle");

    } finally {
      setSaving(false);
    }
  };

  // Calculate vehicle statistics
  const statistics = [
    {
      title: "Total Vehicles",
      value: vehicles.length,
      icon: Truck
    },
    {
      title: "Available",
      value: vehicles.filter(v => v.status === "available").length,
      icon: CheckCircle
    },
    {
      title: "On Trip",
      value: vehicles.filter(v => v.status === "on_trip").length,
      icon: Activity
    },
    {
      title: "Maintenance",
      value: vehicles.filter(v => v.status === "maintenance").length,
      icon: Wrench
    },
    {
      title: "Inactive",
      value: vehicles.filter(v => v.status === "inactive").length,
      icon: Ban
    }
  ];

  // Search and filter vehicles
  const filteredVehicles = useMemo(() => {
    return vehicles.filter(vehicle => {
      const searchText = search.toLowerCase();

      const matchesSearch = [
        vehicle.registration_number,
        vehicle.vehicle_type,
        vehicle.model
      ].some(value =>
        String(value || "").toLowerCase().includes(searchText)
      );

      const matchesStatus =
        statusFilter === "all" ||
        vehicle.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [vehicles, search, statusFilter]);

  // Format status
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

      {/* Page heading */}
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

          <button
            className="add-vehicle-btn"
            onClick={openAddForm}
          >
            <Plus size={17} />
            Add Vehicle
          </button>

        </div>
      </div>

      {/* Success message */}
      {successMessage && (
        <div className="vehicle-success">
          {successMessage}
          <button onClick={() => setSuccessMessage("")}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* Statistics */}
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

      {/* Vehicle table */}
      <div className="vehicle-table-section">

        <div className="vehicle-section-heading">
          <div>
            <h2>All Vehicles</h2>
            <p>
              {loading
                ? "Loading vehicle records..."
                : `${filteredVehicles.length} vehicle(s) found`
              }
            </p>
          </div>
        </div>

        {/* Search and filter */}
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
          <div className="vehicle-error">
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
              </tr>
            </thead>

            <tbody>

              {!loading && !error && filteredVehicles.length === 0 && (
                <tr>
                  <td colSpan="6" className="vehicle-empty">
                    <Truck size={35} />

                    <h3>
                      {vehicles.length === 0
                        ? "No vehicles registered yet"
                        : "No matching vehicles found"
                      }
                    </h3>

                    <p>
                      {vehicles.length === 0
                        ? "Add your first vehicle to start managing your fleet."
                        : "Try changing your search or status filter."
                      }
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
                      ` ${vehicle.capacity_unit || "TON"}`
                    }
                  </td>

                  <td>
                    <span className={`vehicle-status ${vehicle.status || "unknown"}`}>
                      {formatStatus(vehicle.status)}
                    </span>
                  </td>

                </tr>
              ))}

            </tbody>

          </table>

        </div>

      </div>

      {/* Add vehicle modal */}
      {showAddForm && (
        <div
          className="vehicle-modal-overlay"
          onClick={() => !saving && setShowAddForm(false)}
        >
          <div
            className="vehicle-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="vehicle-modal-header">
              <div>
                <h2>Add New Vehicle</h2>
                <p>Enter the vehicle information below.</p>
              </div>

              <button
                className="modal-close-btn"
                onClick={() => setShowAddForm(false)}
                disabled={saving}
                type="button"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleAddVehicle}>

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
                    min="0"
                    step="any"
                    value={formData.capacity}
                    onChange={handleInputChange}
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

              </div>

              {formError && (
                <div className="vehicle-form-error">
                  {formError}
                </div>
              )}

              <div className="vehicle-form-actions">

                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setShowAddForm(false)}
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
                  {saving ? "Saving..." : "Save Vehicle"}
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
