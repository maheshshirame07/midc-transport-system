
import { useState, useEffect } from "react";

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
import Login from "./pages/Login";
import UserManagement from "./pages/UserManagement";

import { apiFetch } from "./utils/api";

import "./App.css";

function App() {
  const [activePage, setActivePage] = useState("Dashboard");

  const [token, setToken] = useState(() =>
    sessionStorage.getItem("midc_tms_token")
  );

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("midc_tms_user") || "{}"
      );
    } catch {
      return {};
    }
  });

  const [authStatus, setAuthStatus] = useState(
    token ? "checking" : "loggedOut"
  );

  // Verify the login session with the backend
  useEffect(() => {
    let isMounted = true;

    const verifySession = async () => {
      if (!token) {
        if (isMounted) {
          setAuthStatus("loggedOut");
        }
        return;
      }

      try {
        const response = await apiFetch(
          `${import.meta.env.VITE_API_BASE_URL}/api/auth/me`
        );

        if (!response.ok) {
          throw new Error("Session expired or invalid.");
        }

        const data = await response.json();

        const verifiedUser =
          data.user ||
          data.data?.user ||
          data.data ||
          data;

        if (!isMounted) return;

        const updatedUser = {
          ...currentUser,
          ...verifiedUser
        };

        setCurrentUser(updatedUser);

        sessionStorage.setItem(
          "midc_tms_user",
          JSON.stringify(updatedUser)
        );

        setAuthStatus("authenticated");
      } catch (error) {
        if (!isMounted) return;

        sessionStorage.removeItem("midc_tms_token");
        sessionStorage.removeItem("midc_tms_user");

        setToken(null);
        setCurrentUser({});
        setAuthStatus("loggedOut");
      }
    };

    verifySession();

    return () => {
      isMounted = false;
    };
  }, [token]);

  // Logout
  const handleLogout = () => {
    sessionStorage.removeItem("midc_tms_token");
    sessionStorage.removeItem("midc_tms_user");

    setToken(null);
    setCurrentUser({});
    setActivePage("Dashboard");
    setAuthStatus("loggedOut");
  };

  // Prevent non-Admin users from opening User Management
  useEffect(() => {
    if (
      currentUser.role !== "admin" &&
      activePage === "User Management"
    ) {
      setActivePage("Dashboard");
    }
  }, [activePage, currentUser.role]);

  // Display login page when not authenticated
  if (authStatus === "loggedOut") {
    return <Login />;
  }

  // Display loading screen while verifying session
  if (authStatus === "checking") {
    return (
      <div className="app-loading">
        <h2>MIDC Transport Management System</h2>
        <p>Verifying your login session...</p>
      </div>
    );
  }

  // Render selected page
  const renderPage = () => {
    switch (activePage) {
      case "Dashboard":
        return <Dashboard />;

      case "Vehicles":
        return <Vehicles />;

      case "Drivers":
        return <Drivers />;

      case "Locations":
        return <Locations />;

      case "Trips":
        return <Trips />;

      case "Deliveries":
        return <Deliveries />;

      case "Maintenance":
        return <Maintenance />;

      case "Live Tracking":
        return <LiveTracking />;

      case "Reports":
        return <Reports />;

      case "Settings":
        return currentUser.role === "admin" ? (
          <Settings />
        ) : (
          <Dashboard />
        );

      case "User Management":
        return currentUser.role === "admin" ? (
          <UserManagement />
        ) : (
          <Dashboard />
        );

      default:
        return (
          <div className="dashboard">
            <h1>{activePage}</h1>
            <p>This module will be developed next.</p>
          </div>
        );
    }
  };

  return (
    <div className="app-container">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        onLogout={handleLogout}
      />

      <main className="main-content">
        <header className="topbar">
          <h3>MIDC Transport System</h3>

          <span>
            {currentUser.role
              ? currentUser.role.toUpperCase() + " PANEL"
              : "TRANSPORT MANAGEMENT"}
          </span>
        </header>

        {renderPage()}
      </main>
    </div>
  );
}

export default App;

