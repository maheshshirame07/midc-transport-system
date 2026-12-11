import { apiFetch } from "../utils/api";

import { useCallback, useEffect, useState } from "react";
import {
  Truck,
  Users,
  Activity,
  CheckCircle,
  Wrench,
  Package,
  RefreshCw,
  Route,
  Clock,
  ArrowRight,
  AlertCircle
} from "lucide-react";

import "./Dashboard.css";

const REPORT_API = `${import.meta.env.VITE_API_BASE_URL}/api/reports`;

function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [recentTrips, setRecentTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [summaryResponse, tripsResponse] = await Promise.all([
        apiFetch(`${REPORT_API}/summary`),
        apiFetch(`${REPORT_API}/trips`)
      ]);

      const summaryResult = await summaryResponse.json();
      const tripsResult = await tripsResponse.json();

      if (!summaryResponse.ok || !summaryResult.success) {
        throw new Error(
          summaryResult.message || "Unable to load dashboard statistics."
        );
      }

      if (!tripsResponse.ok || !tripsResult.success) {
        throw new Error(
          tripsResult.message || "Unable to load recent trips."
        );
      }

      setSummary(summaryResult.data);
      setRecentTrips((tripsResult.data || []).slice(0, 5));
    } catch (err) {
      console.error("Dashboard error:", err);
      setError(err.message || "Unable to connect to the backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const formatDate = (value) => {
    if (!value) return "-";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "-"
      : date.toLocaleDateString("en-IN");
  };

  const formatCurrency = (value) =>
    Number(value || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    });

  const formatStatus = (status) =>
    String(status || "unknown").replaceAll("_", " ");

  const statistics = [
    {
      title: "Total Vehicles",
      value: summary?.vehicles?.total,
      subtitle: `${summary?.vehicles?.available || 0} available`,
      icon: Truck,
      color: "blue"
    },
    {
      title: "Total Drivers",
      value: summary?.drivers?.total,
      subtitle: `${summary?.drivers?.available || 0} available`,
      icon: Users,
      color: "purple"
    },
    {
      title: "Total Trips",
      value: summary?.trips?.total,
      subtitle: `${summary?.trips?.in_progress || 0} in progress`,
      icon: Route,
      color: "orange"
    },
    {
      title: "Total Deliveries",
      value: summary?.deliveries?.total,
      subtitle: `${summary?.deliveries?.delivered || 0} delivered`,
      icon: Package,
      color: "green"
    }
  ];

  const vehicleStatuses = [
    {
      label: "Available",
      value: summary?.vehicles?.available,
      color: "available"
    },
    {
      label: "On Trip",
      value: summary?.vehicles?.on_trip,
      color: "on-trip"
    },
    {
      label: "Maintenance",
      value: summary?.vehicles?.maintenance,
      color: "maintenance"
    },
    {
      label: "Inactive",
      value: summary?.vehicles?.inactive,
      color: "inactive"
    }
  ];

  const tripStatuses = [
    ["Scheduled", summary?.trips?.scheduled],
    ["In Progress", summary?.trips?.in_progress],
    ["Completed", summary?.trips?.completed],
    ["Cancelled", summary?.trips?.cancelled]
  ];

  const deliveryStatuses = [
    ["Pending", summary?.deliveries?.pending],
    ["In Transit", summary?.deliveries?.in_transit],
    ["Delivered", summary?.deliveries?.delivered],
    ["Failed", summary?.deliveries?.failed]
  ];

  const totalVehicles = Number(summary?.vehicles?.total || 0);

  return (
    <div className="dashboard dashboard-enhanced">

      <div className="dashboard-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Welcome to MIDC Transport Management System</p>
        </div>

        <button
          className="dashboard-refresh"
          onClick={fetchDashboard}
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? "refresh-spinning" : ""} />
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="dashboard-error" role="alert" aria-live="assertive">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button onClick={fetchDashboard}>Retry</button>
        </div>
      )}

      <div className="dashboard-stat-grid">
        {statistics.map((item) => {
          const Icon = item.icon;

          return (
            <div className="dashboard-stat-card" key={item.title}>
              <div className={`dashboard-stat-icon ${item.color}`}>
                <Icon size={23} />
              </div>

              <div>
                <p>{item.title}</p>
                <h2>{loading ? "..." : item.value ?? 0}</h2>
                <span>{item.subtitle}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="dashboard-main-grid">

        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h2>Vehicle Availability</h2>
              <p>Current fleet status</p>
            </div>
            <Truck size={21} />
          </div>

          <div className="vehicle-availability-total">
            <strong>{loading ? "..." : totalVehicles}</strong>
            <span>Total registered vehicles</span>
          </div>

          <div className="vehicle-status-list">
            {vehicleStatuses.map((item) => {
              const count = Number(item.value || 0);
              const percentage = totalVehicles
                ? (count / totalVehicles) * 100
                : 0;

              return (
                <div className="vehicle-status-item" key={item.label}>
                  <div className="vehicle-status-label">
                    <span className={`status-dot ${item.color}`} />
                    <span>{item.label}</span>
                    <strong>{loading ? "..." : count}</strong>
                  </div>

                  <div className="vehicle-progress-track">
                    <div
                      className={`vehicle-progress-fill ${item.color}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h2>Trip Status</h2>
              <p>Trip operation overview</p>
            </div>
            <Activity size={21} />
          </div>

          <div className="dashboard-status-list">
            {tripStatuses.map(([label, value]) => (
              <div className="dashboard-status-row" key={label}>
                <span>{label}</span>
                <strong>{loading ? "..." : value ?? 0}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h2>Delivery Status</h2>
              <p>Goods delivery overview</p>
            </div>
            <Package size={21} />
          </div>

          <div className="dashboard-status-list">
            {deliveryStatuses.map(([label, value]) => (
              <div className="dashboard-status-row" key={label}>
                <span>{label}</span>
                <strong>{loading ? "..." : value ?? 0}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h2>Maintenance Expenses</h2>
              <p>Recorded service expenses</p>
            </div>
            <Wrench size={21} />
          </div>

          <div className="dashboard-expense-value">
            {loading
              ? "..."
              : formatCurrency(summary?.maintenance?.total_cost)}
          </div>

          <div className="dashboard-maintenance-info">
            <div>
              <Clock size={17} />
              <span>Scheduled</span>
              <strong>{loading ? "..." : summary?.maintenance?.scheduled ?? 0}</strong>
            </div>
            <div>
              <Activity size={17} />
              <span>In Progress</span>
              <strong>{loading ? "..." : summary?.maintenance?.in_progress ?? 0}</strong>
            </div>
            <div>
              <CheckCircle size={17} />
              <span>Completed</span>
              <strong>{loading ? "..." : summary?.maintenance?.completed ?? 0}</strong>
            </div>
          </div>
        </section>

      </div>

      <section className="dashboard-panel dashboard-recent-trips">
        <div className="dashboard-panel-heading">
          <div>
            <h2>Recent Trips</h2>
            <p>Latest five trip records</p>
          </div>
          <Route size={21} />
        </div>

        <div className="dashboard-table-wrapper">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Trip ID</th>
                <th>Vehicle</th>
                <th>Driver</th>
                <th>Route</th>
                <th>Start Date</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="dashboard-empty">
                    Loading recent trips...
                  </td>
                </tr>
              ) : recentTrips.length === 0 ? (
                <tr>
                  <td colSpan="6" className="dashboard-empty">
                    No trip records available yet.
                  </td>
                </tr>
              ) : (
                recentTrips.map((trip) => (
                  <tr key={trip.trip_id}>
                    <td>#{trip.trip_id}</td>
                    <td>{trip.registration_number}</td>
                    <td>{trip.driver_name}</td>
                    <td>
                      {trip.source_location} to {trip.destination_location}
                    </td>
                    <td>{formatDate(trip.start_date)}</td>
                    <td>
                      <span className={`dashboard-trip-badge ${formatStatus(trip.trip_status).replaceAll(" ", "-")}`}>
                        {formatStatus(trip.trip_status)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="dashboard-footer-note">
        <CheckCircle size={17} />
        <span>Dashboard statistics are fetched from your MIDC TMS database.</span>
        <ArrowRight size={16} />
      </div>

    </div>
  );
}

export default Dashboard;

