import { apiFetch } from "../utils/api";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  MapPin,
  Search,
  RefreshCw,
  Plus,
  X,
  Save,
  Pencil,
  Factory,
  Warehouse,
  Building2,
  Map,
  Navigation
} from "lucide-react";

import "./Locations.css";

const API_URL = `${import.meta.env.VITE_API_BASE_URL}/api/locations`;

const initialForm = {
  location_name: "",
  location_type: "OTHER",
  address: "",
  city: "",
  state: "",
  country: "India",
  latitude: "",
  longitude: ""
};

const locationTypes = [
  { value: "MIDC_AREA", label: "MIDC Area" },
  { value: "FACTORY", label: "Factory" },
  { value: "WAREHOUSE", label: "Warehouse" },
  { value: "CITY", label: "City" },
  { value: "OTHER", label: "Other" }
];

function Locations() {
  const currentUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("midc_tms_user") || "{}");
    } catch {
      return {};
    }
  })();
  const canManageLocations =
    currentUser.role === "admin" || currentUser.role === "manager";

  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);

  const [formData, setFormData] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Fetch locations
  const fetchLocations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await apiFetch(API_URL);
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to fetch locations");
      }

      setLocations(result.data || []);
    } catch (err) {
      console.error("Location API error:", err);
      setError(err.message || "Backend connection failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLocations();
  }, [fetchLocations]);

  // Handle input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData(previous => ({
      ...previous,
      [name]: value
    }));
  };

  // Open add form
  const openAddForm = () => {
    setEditingLocation(null);
    setFormData({ ...initialForm });
    setFormError("");
    setShowForm(true);
  };

  // Open edit form
  const openEditForm = (location) => {
    setEditingLocation(location);

    setFormData({
      location_name: location.location_name || "",
      location_type: location.location_type || "OTHER",
      address: location.address || "",
      city: location.city || "",
      state: location.state || "",
      country: location.country || "India",
      latitude: location.latitude ?? "",
      longitude: location.longitude ?? ""
    });

    setFormError("");
    setShowForm(true);
  };

  // Close form
  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingLocation(null);
    setFormData({ ...initialForm });
    setFormError("");
  };

  // Add or update location
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!formData.location_name.trim()) {
      setFormError("Location name is required.");
      return;
    }

    const latitude = formData.latitude;
    const longitude = formData.longitude;

    if (latitude !== "" &&
      (!Number.isFinite(Number(latitude)) ||
        Number(latitude) < -90 ||
        Number(latitude) > 90)) {
      setFormError("Latitude must be between -90 and 90.");
      return;
    }

    if (longitude !== "" &&
      (!Number.isFinite(Number(longitude)) ||
        Number(longitude) < -180 ||
        Number(longitude) > 180)) {
      setFormError("Longitude must be between -180 and 180.");
      return;
    }

    try {
      setSaving(true);

      const isEditing = Boolean(editingLocation);

      const url = isEditing
        ? `${API_URL}/${editingLocation.location_id}`
        : API_URL;

      const payload = {
        ...formData,
        location_name: formData.location_name.trim(),
        latitude: latitude === "" ? null : Number(latitude),
        longitude: longitude === "" ? null : Number(longitude)
      };

      const response = await apiFetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save location"
        );
      }

      setShowForm(false);
      setEditingLocation(null);
      setFormData({ ...initialForm });

      setSuccessMessage(
        isEditing
          ? "Location updated successfully!"
          : "Location added successfully!"
      );

      await fetchLocations();
    } catch (err) {
      console.error("Location save error:", err);
      setFormError(err.message || "Unable to save location");
    } finally {
      setSaving(false);
    }
  };

  // Statistics
  const statistics = [
    {
      title: "Total Locations",
      value: locations.length,
      icon: MapPin
    },
    {
      title: "MIDC Areas",
      value: locations.filter(l => l.location_type === "MIDC_AREA").length,
      icon: Building2
    },
    {
      title: "Factories",
      value: locations.filter(l => l.location_type === "FACTORY").length,
      icon: Factory
    },
    {
      title: "Warehouses",
      value: locations.filter(l => l.location_type === "WAREHOUSE").length,
      icon: Warehouse
    },
    {
      title: "Cities",
      value: locations.filter(l => l.location_type === "CITY").length,
      icon: Map
    }
  ];

  // Search and filter
  const filteredLocations = useMemo(() => {
    return locations.filter(location => {
      const searchText = search.toLowerCase();

      const matchesSearch = [
        location.location_name,
        location.address,
        location.city,
        location.state,
        location.country
      ].some(value =>
        String(value || "").toLowerCase().includes(searchText)
      );

      const matchesType =
        typeFilter === "all" ||
        location.location_type === typeFilter;

      return matchesSearch && matchesType;
    });
  }, [locations, search, typeFilter]);

  const formatType = (type) => {
    const found = locationTypes.find(item => item.value === type);
    return found ? found.label : "Other";
  };

  return (
    <div className="dashboard locations-page">

      {/* Page heading */}
      <div className="page-heading locations-heading">
        <div>
          <h1>Location Management</h1>
          <p>Manage MIDC areas, factories, warehouses and destinations.</p>
        </div>

        <div className="location-heading-actions">
          <button
            className="location-refresh-btn"
            onClick={fetchLocations}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          {canManageLocations && (
            <button
              className="add-location-btn"
              onClick={openAddForm}
            >
              <Plus size={17} />
              Add Location
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      {successMessage && (
        <div className="location-success" role="status" aria-live="polite">
          {successMessage}
          <button onClick={() => setSuccessMessage("")}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="location-stats-grid">
        {statistics.map(item => {
          const Icon = item.icon;

          return (
            <div className="location-stat-card" key={item.title}>
              <div className="location-stat-icon">
                <Icon size={21} />
              </div>

              <h2>{loading ? "..." : item.value}</h2>
              <p>{item.title}</p>
            </div>
          );
        })}
      </div>

      {/* Locations table */}
      <div className="location-table-section">

        <div className="location-section-heading">
          <div>
            <h2>All Locations</h2>
            <p>
              {loading
                ? "Loading location records..."
                : `${filteredLocations.length} location(s) found`}
            </p>
          </div>
        </div>

        {/* Search and filter */}
        <div className="location-toolbar">

          <div className="location-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search location, address or city..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <select
            className="location-filter"
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
          >
            <option value="all">All Location Types</option>
            {locationTypes.map(type => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="location-error" role="alert" aria-live="assertive">
            <p>{error}</p>
            <button onClick={fetchLocations}>Try Again</button>
          </div>
        )}

        <div className="location-table-wrapper">
          <table className="location-table">

            <thead>
              <tr>
                <th>ID</th>
                <th>Location Name</th>
                <th>Type</th>
                <th>City</th>
                <th>State</th>
                <th>Address</th>
                <th>Coordinates</th>
                {canManageLocations && <th>Actions</th>}
              </tr>
            </thead>

            <tbody>
              {!loading && !error && filteredLocations.length === 0 && (
                <tr>
                  <td colSpan={canManageLocations ? 8 : 7} className="location-empty">
                    <MapPin size={35} />

                    <h3>
                      {locations.length === 0
                        ? "No locations registered yet"
                        : "No matching locations found"}
                    </h3>

                    <p>
                      {locations.length === 0
                        ? "Add your first location to start managing destinations."
                        : "Try changing your search or location type filter."}
                    </p>
                  </td>
                </tr>
              )}

              {filteredLocations.map(location => (
                <tr key={location.location_id}>

                  <td>#{location.location_id}</td>

                  <td className="location-name">
                    <MapPin size={15} />
                    {location.location_name}
                  </td>

                  <td>
                    <span className={`location-type ${location.location_type || "OTHER"}`}>
                      {formatType(location.location_type)}
                    </span>
                  </td>

                  <td>{location.city || "-"}</td>

                  <td>{location.state || "-"}</td>

                  <td className="location-address">
                    {location.address || "-"}
                  </td>

                  <td>
                    {location.latitude != null && location.longitude != null
                      ? `${location.latitude}, ${location.longitude}`
                      : "Not provided"}
                  </td>

                  {canManageLocations && (
                    <td>
                      <button
                        type="button"
                        className="edit-location-btn"
                        onClick={() => openEditForm(location)}
                        title="Edit Location"
                      >
                        <Pencil size={15} />
                        Edit
                      </button>
                    </td>
                  )}

                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit modal */}
      {canManageLocations && showForm && (
        <div
          className="location-modal-overlay"
          onClick={closeForm}
        >
          <div
            className="location-modal"
            onClick={e => e.stopPropagation()}
          >

            <div className="location-modal-header">
              <div>
                <h2>
                  {editingLocation ? "Edit Location" : "Add New Location"}
                </h2>

                <p>
                  Enter the location details below.
                </p>
              </div>

              <button
                className="location-modal-close"
                onClick={closeForm}
                disabled={saving}
                type="button"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>

              <div className="location-form-grid">

                <div className="location-form-group full-width">
                  <label>Location Name *</label>

                  <input
                    type="text"
                    name="location_name"
                    placeholder="e.g. MIDC Industrial Area"
                    value={formData.location_name}
                    onChange={handleInputChange}
                    maxLength={150}
                    required
                  />
                </div>

                <div className="location-form-group">
                  <label>Location Type</label>

                  <select
                    name="location_type"
                    value={formData.location_type}
                    onChange={handleInputChange}
                  >
                    {locationTypes.map(type => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="location-form-group">
                  <label>City</label>

                  <input
                    type="text"
                    name="city"
                    placeholder="Enter city"
                    value={formData.city}
                    onChange={handleInputChange}
                    maxLength={100}
                  />
                </div>

                <div className="location-form-group">
                  <label>State</label>

                  <input
                    type="text"
                    name="state"
                    placeholder="Enter state"
                    value={formData.state}
                    onChange={handleInputChange}
                    maxLength={100}
                  />
                </div>

                <div className="location-form-group">
                  <label>Country</label>

                  <input
                    type="text"
                    name="country"
                    value={formData.country}
                    onChange={handleInputChange}
                    maxLength={100}
                  />
                </div>

                <div className="location-form-group full-width">
                  <label>Full Address</label>

                  <textarea
                    name="address"
                    placeholder="Enter complete address"
                    value={formData.address}
                    onChange={handleInputChange}
                    rows="3"
                  />
                </div>

                <div className="location-form-group">
                  <label>Latitude (Optional)</label>

                  <input
                    type="number"
                    name="latitude"
                    placeholder="e.g. 18.5204"
                    value={formData.latitude}
                    onChange={handleInputChange}
                    min="-90"
                    max="90"
                    step="any"
                  />
                </div>

                <div className="location-form-group">
                  <label>Longitude (Optional)</label>

                  <input
                    type="number"
                    name="longitude"
                    placeholder="e.g. 73.8567"
                    value={formData.longitude}
                    onChange={handleInputChange}
                    min="-180"
                    max="180"
                    step="any"
                  />
                </div>

              </div>

              {formError && (
                <div className="location-form-error" role="alert" aria-live="assertive">
                  {formError}
                </div>
              )}

              <div className="location-form-actions">

                <button
                  type="button"
                  className="location-cancel-btn"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-location-btn"
                  disabled={saving}
                >
                  <Save size={16} />

                  {saving
                    ? "Saving..."
                    : editingLocation
                      ? "Update Location"
                      : "Save Location"}
                </button>

              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default Locations;

