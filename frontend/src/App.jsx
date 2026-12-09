
import { useState } from "react";

import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Vehicles from "./pages/Vehicles";
import Drivers from "./pages/Drivers";
import Locations from "./pages/Locations";
import Trips from "./pages/Trips";
import Deliveries from "./pages/Deliveries";
import Maintenance from "./pages/Maintenance";
import LiveTracking from "./pages/LiveTracking";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";

import "./App.css";

function App() {
  const [activePage, setActivePage] = useState("Dashboard");

  return (
    <div className="app-container">

      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
      />

      <main className="main-content">

        <header className="topbar">
          <h3>MIDC Transport System</h3>
          <span>Admin Panel</span>
        </header>

        {activePage === "Dashboard" ? (
          <Dashboard />
        ) : activePage === "Vehicles" ? (
          <Vehicles />
        ) : activePage === "Drivers" ? (
          <Drivers />
        ) : activePage === "Locations" ? (
          <Locations />
        ) : activePage === "Maintenance" ? (
          <Maintenance />
        ) : activePage === "Deliveries" ? (
          <Deliveries />
        ) : activePage === "Trips" ? (
          <Trips />
        ) : activePage === "LiveTracking" ? (
          <LiveTracking />
        ) : activePage === "Reports" ? (
          <Reports />
        ) : activePage === "Settings" ? (
          <Settings />
        ) : (
          <div className="dashboard">
            <h1>{activePage}</h1>
            <p>This module will be developed next.</p>
          </div>
        )}

      </main>

    </div>
  );
}

export default App;
