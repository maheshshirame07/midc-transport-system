
import { useState } from "react";

import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Vehicles from "./pages/Vehicles";
import Drivers from "./pages/Drivers";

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
