import { apiFetch } from "../utils/api";

import { useCallback, useEffect, useMemo, useState } from "react";
import "./Reports.css";

const API = `${import.meta.env.VITE_API_BASE_URL}/api/reports`;

const formatNumber = (value) =>
  Number(value || 0).toLocaleString("en-IN");

const formatCurrency = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  });

const formatDate = (value) => {
  if (!value) return "â€”";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "â€”"
    : date.toLocaleDateString("en-IN");
};

const statusClass = (status) =>
  String(status || "").toLowerCase().replaceAll("_", "-");

function StatCard({ title, value, subtitle, icon }) {
  return (
    <div className="report-stat-card">
      <div className="report-stat-top">
        <span>{title}</span>
        <span className="report-stat-icon">{icon}</span>
      </div>
      <h2>{value}</h2>
      <p>{subtitle}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span className={`report-status ${statusClass(status)}`}>
      {String(status || "Unknown").replaceAll("_", " ")}
    </span>
  );
}

function DataTable({ columns, rows, emptyMessage }) {
  return (
    <div className="report-table-wrapper">
      <table className="report-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="report-empty">
                {emptyMessage || "No records found."}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr key={row.trip_id || row.delivery_id || row.maintenance_id || row.vehicle_id || index}>
                {columns.map((column) => (
                  <td key={column.key}>
                    {column.render
                      ? column.render(row[column.key], row)
                      : row[column.key] ?? "â€”"}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function downloadCSV(filename, rows, columns) {
  if (!rows.length) {
    window.alert("There are no records to export.");
    return;
  }

  const escapeCSV = (value) => {
    const text = String(value ?? "");
    return `"${text.replaceAll('"', '""')}"`;
  };

  const header = columns.map((column) => escapeCSV(column.label)).join(",");
  const body = rows
    .map((row) =>
      columns.map((column) => escapeCSV(
        column.exportValue ? column.exportValue(row) : row[column.key]
      )).join(",")
    )
    .join("\n");

  const blob = new Blob(["\uFEFF" + header + "\n" + body], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [activeTab, setActiveTab] = useState("overview");
  const [summary, setSummary] = useState(null);
  const [trips, setTrips] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [maintenanceSummary, setMaintenanceSummary] = useState({});
  const [monthlyTrips, setMonthlyTrips] = useState([]);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [tripStatus, setTripStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchJSON = async (url) => {
    const response = await apiFetch(url);
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load report data.");
    }

    return result;
  };

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [summaryResult, tripResult, vehicleResult, deliveryResult,
        maintenanceResult, monthlyResult] = await Promise.all([
        fetchJSON(`${API}/summary`),
        fetchJSON(`${API}/trips`),
        fetchJSON(`${API}/vehicles`),
        fetchJSON(`${API}/deliveries`),
        fetchJSON(`${API}/maintenance`),
        fetchJSON(`${API}/monthly-trips`),
      ]);

      setSummary(summaryResult.data);
      setTrips(tripResult.data || []);
      setVehicles(vehicleResult.data || []);
      setDeliveries(deliveryResult.data || []);
      setMaintenance(maintenanceResult.data || []);
      setMaintenanceSummary(maintenanceResult.summary || {});
      setMonthlyTrips(monthlyResult.data || []);
    } catch (err) {
      setError(err.message || "Unable to load reports. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const filteredTrips = useMemo(() => {
    return trips.filter((trip) => {
      const tripDate = trip.start_date
        ? new Date(trip.start_date).toISOString().slice(0, 10)
        : "";

      const matchesFrom = !fromDate || (tripDate && tripDate >= fromDate);
      const matchesTo = !toDate || (tripDate && tripDate <= toDate);
      const matchesStatus =
        tripStatus === "all" || trip.trip_status === tripStatus;

      return matchesFrom && matchesTo && matchesStatus;
    });
  }, [trips, fromDate, toDate, tripStatus]);

  const tripColumns = [
    { key: "trip_id", label: "Trip ID" },
    { key: "registration_number", label: "Vehicle" },
    { key: "driver_name", label: "Driver" },
    { key: "source_location", label: "Source" },
    { key: "destination_location", label: "Destination" },
    { key: "start_date", label: "Start Date", render: formatDate },
    {
      key: "trip_status",
      label: "Status",
      render: (value) => <StatusBadge status={value} />,
      exportValue: (row) => row.trip_status,
    },
  ];

  const vehicleColumns = [
    { key: "registration_number", label: "Vehicle Number" },
    { key: "vehicle_type", label: "Vehicle Type" },
    { key: "vehicle_status", label: "Current Status", render: (value) => <StatusBadge status={value} /> },
    { key: "total_trips", label: "Total Trips" },
    { key: "completed_trips", label: "Completed" },
    { key: "active_trips", label: "In Progress" },
    { key: "scheduled_trips", label: "Scheduled" },
    { key: "cancelled_trips", label: "Cancelled" },
  ];

  const deliveryColumns = [
    { key: "delivery_id", label: "Delivery ID" },
    { key: "registration_number", label: "Vehicle" },
    { key: "driver_name", label: "Driver" },
    { key: "goods_description", label: "Goods" },
    { key: "source_location", label: "Source" },
    { key: "destination_location", label: "Destination" },
    { key: "delivery_status", label: "Status", render: (value) => <StatusBadge status={value} /> },
    { key: "delivery_time", label: "Delivery Time", render: formatDate },
  ];

  const maintenanceColumns = [
    { key: "maintenance_id", label: "Record ID" },
    { key: "registration_number", label: "Vehicle" },
    { key: "service_date", label: "Service Date", render: formatDate },
    { key: "description", label: "Description" },
    { key: "cost", label: "Cost", render: formatCurrency },
    { key: "maintenance_status", label: "Status", render: (value) => <StatusBadge status={value} /> },
  ];

  const maxMonthlyTrips = Math.max(
    1,
    ...monthlyTrips.map((item) => Number(item.total_trips || 0))
  );

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "trips", label: "Trip History" },
    { id: "vehicles", label: "Vehicle Utilization" },
    { id: "deliveries", label: "Deliveries" },
    { id: "maintenance", label: "Maintenance" },
  ];

  const currentExport = () => {
    if (activeTab === "trips") {
      downloadCSV("trip-report.csv", filteredTrips, tripColumns);
    } else if (activeTab === "vehicles") {
      downloadCSV("vehicle-utilization-report.csv", vehicles, vehicleColumns);
    } else if (activeTab === "deliveries") {
      downloadCSV("delivery-report.csv", deliveries, deliveryColumns);
    } else if (activeTab === "maintenance") {
      downloadCSV("maintenance-report.csv", maintenance, maintenanceColumns);
    } else {
      window.alert("Select a report tab before exporting.");
    }
  };

  if (loading) {
    return (
      <div className="reports-page">
        <div className="reports-loading">Loading reports...</div>
      </div>
    );
  }

  return (
    <div className="reports-page">
      <div className="reports-header">
        <div>
          <h1>Reports Management</h1>
          <p>Monitor transport operations and performance.</p>
        </div>

        <div className="reports-header-actions">
          <button className="report-secondary-btn" onClick={fetchReports}>
            â†» Refresh
          </button>
          <button className="report-primary-btn" onClick={currentExport}>
            â†“ Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="reports-error">
          <span>{error}</span>
          <button onClick={fetchReports}>Retry</button>
        </div>
      )}

      <div className="reports-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={activeTab === tab.id ? "active" : ""}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && summary && (
        <>
          <h2 className="report-section-title">Operational Summary</h2>

          <div className="report-stats-grid">
            <StatCard title="Total Vehicles" value={formatNumber(summary.vehicles?.total)} subtitle={`${formatNumber(summary.vehicles?.available)} available`} icon="ðŸšš" />
            <StatCard title="Total Drivers" value={formatNumber(summary.drivers?.total)} subtitle={`${formatNumber(summary.drivers?.available)} available`} icon="ðŸ‘¨â€âœˆï¸" />
            <StatCard title="Total Trips" value={formatNumber(summary.trips?.total)} subtitle={`${formatNumber(summary.trips?.completed)} completed`} icon="ðŸ›£ï¸" />
            <StatCard title="Total Deliveries" value={formatNumber(summary.deliveries?.total)} subtitle={`${formatNumber(summary.deliveries?.delivered)} delivered`} icon="ðŸ“¦" />
            <StatCard title="Maintenance Records" value={formatNumber(summary.maintenance?.total)} subtitle={`${formatNumber(summary.maintenance?.in_progress)} in progress`} icon="ðŸ”§" />
            <StatCard title="Maintenance Expenses" value={formatCurrency(summary.maintenance?.total_cost)} subtitle="Recorded maintenance cost" icon="â‚¹" />
          </div>

          <div className="report-overview-grid">
            <section className="report-panel">
              <h3>Trip Status Summary</h3>
              {[
                ["Scheduled", summary.trips?.scheduled],
                ["In Progress", summary.trips?.in_progress],
                ["Completed", summary.trips?.completed],
                ["Cancelled", summary.trips?.cancelled],
              ].map(([label, value]) => (
                <div className="report-summary-row" key={label}>
                  <span>{label}</span>
                  <strong>{formatNumber(value)}</strong>
                </div>
              ))}
            </section>

            <section className="report-panel">
              <h3>Delivery Status Summary</h3>
              {[
                ["Pending", summary.deliveries?.pending],
                ["In Transit", summary.deliveries?.in_transit],
                ["Delivered", summary.deliveries?.delivered],
                ["Failed", summary.deliveries?.failed],
              ].map(([label, value]) => (
                <div className="report-summary-row" key={label}>
                  <span>{label}</span>
                  <strong>{formatNumber(value)}</strong>
                </div>
              ))}
            </section>
          </div>

          <section className="report-panel monthly-panel">
            <div className="report-panel-heading">
              <div>
                <h3>Monthly Trip Trend</h3>
                <p>Number of trips recorded each month</p>
              </div>
            </div>

            {monthlyTrips.length === 0 ? (
              <div className="report-empty-block">No monthly trip data available.</div>
            ) : (
              <div className="monthly-chart">
                {monthlyTrips.map((item) => (
                  <div className="monthly-chart-column" key={item.month}>
                    <strong>{formatNumber(item.total_trips)}</strong>
                    <div className="monthly-bar-track">
                      <div
                        className="monthly-bar"
                        style={{
                          height: `${Math.max(5, (Number(item.total_trips) / maxMonthlyTrips) * 100)}%`,
                        }}
                        title={`${item.total_trips} trips`}
                      />
                    </div>
                    <span>{item.month}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {activeTab === "trips" && (
        <section className="report-panel">
          <div className="report-panel-heading">
            <div>
              <h3>Trip History Report</h3>
              <p>{filteredTrips.length} matching trips</p>
            </div>
          </div>

          <div className="report-filters">
            <label>
              From Date
              <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </label>
            <label>
              To Date
              <input type="date" value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} />
            </label>
            <label>
              Trip Status
              <select value={tripStatus} onChange={(e) => setTripStatus(e.target.value)}>
                <option value="all">All Statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
            <button className="report-secondary-btn" onClick={() => { setFromDate(""); setToDate(""); setTripStatus("all"); }}>
              Clear Filters
            </button>
          </div>

          <DataTable columns={tripColumns} rows={filteredTrips} emptyMessage="No trips match the selected filters." />
        </section>
      )}

      {activeTab === "vehicles" && (
        <section className="report-panel">
          <div className="report-panel-heading">
            <div>
              <h3>Vehicle Utilization Report</h3>
              <p>Trip counts grouped by vehicle</p>
            </div>
          </div>
          <DataTable columns={vehicleColumns} rows={vehicles} />
        </section>
      )}

      {activeTab === "deliveries" && (
        <section className="report-panel">
          <div className="report-panel-heading">
            <div>
              <h3>Delivery Performance Report</h3>
              <p>{deliveries.length} delivery records</p>
            </div>
          </div>
          <DataTable columns={deliveryColumns} rows={deliveries} />
        </section>
      )}

      {activeTab === "maintenance" && (
        <>
          <div className="report-stats-grid maintenance-report-stats">
            <StatCard title="Total Records" value={formatNumber(maintenanceSummary.total_records)} subtitle="Maintenance entries" icon="ðŸ”§" />
            <StatCard title="Total Expenses" value={formatCurrency(maintenanceSummary.total_cost)} subtitle="Recorded service costs" icon="â‚¹" />
            <StatCard title="Average Cost" value={formatCurrency(maintenanceSummary.average_cost)} subtitle="Per maintenance record" icon="ðŸ“Š" />
          </div>
          <section className="report-panel">
            <div className="report-panel-heading">
              <div>
                <h3>Maintenance History</h3>
                <p>{maintenance.length} maintenance records</p>
              </div>
            </div>
            <DataTable columns={maintenanceColumns} rows={maintenance} />
          </section>
        </>
      )}
    </div>
  );
}

