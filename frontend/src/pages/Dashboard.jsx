
import { useEffect, useState } from "react";

import {
  Truck,
  Activity,
  CheckCircle,
  Wrench
} from "lucide-react";

function Dashboard() {

  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch vehicles from backend
  useEffect(() => {

    const fetchVehicles = async () => {

      try {

        const response = await fetch(
          "http://localhost:5000/api/vehicles"
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error("Unable to fetch vehicle data");
        }

        setVehicles(result.data);

      } catch (err) {

        console.error("Dashboard API error:", err);

        setError(err.message);

      } finally {

        setLoading(false);

      }

    };

    fetchVehicles();

  }, []);

  // Calculate dashboard statistics
  const stats = [
    {
      title: "Total Vehicles",
      value: vehicles.length,
      icon: Truck
    },
    {
      title: "Busy Today",
      value: vehicles.filter(
        vehicle => vehicle.status === "on_trip"
      ).length,
      icon: Activity
    },
    {
      title: "Available Now",
      value: vehicles.filter(
        vehicle => vehicle.status === "available"
      ).length,
      icon: CheckCircle
    },
    {
      title: "Maintenance",
      value: vehicles.filter(
        vehicle => vehicle.status === "maintenance"
      ).length,
      icon: Wrench
    }
  ];

  return (

    <div className="dashboard">

      <div className="page-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Transportation overview</p>
        </div>
      </div>

      <div className="stats-grid">

        {stats.map((item) => {

          const Icon = item.icon;

          return (

            <div className="stat-card" key={item.title}>

              <div className="stat-icon">
                <Icon size={24} />
              </div>

              <h2>
                {loading ? "..." : item.value}
              </h2>

              <p>{item.title}</p>

            </div>

          );

        })}

      </div>

      <div className="recent-section">

        <h2>Welcome to MIDC Fleet Management</h2>

        <p>
          Manage vehicles, drivers, transportation trips
          and vehicle locations from one place.
        </p>

        {error ? (

          <p className="demo-note">
            Backend connection error: {error}
          </p>

        ) : (

          <p className="demo-note">
            {loading
              ? "Loading live database information..."
              : "Dashboard connected to the vehicle database successfully."
            }
          </p>

        )}

      </div>

    </div>

  );

}

export default Dashboard;
