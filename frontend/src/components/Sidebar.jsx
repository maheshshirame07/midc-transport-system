import { useState } from "react";
import {
  LayoutDashboard,
  Truck,
  Users,
  MapPin,
  Route,
  Package,
  Wrench,
  ChartNoAxesCombined,
  Settings,
  LogOut,
  ShieldCheck,
  UserRound,
  ChevronUp,
  ChevronDown
} from "lucide-react";

const menuItems = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Vehicles", icon: Truck },
  { name: "Drivers", icon: Users },
  { name: "Trips", icon: Route },
  { name: "Live Tracking", icon: MapPin },
  { name: "Maintenance", icon: Wrench },
  { name: "Deliveries", icon: Package },
  { name: "Locations", icon: MapPin },
  { name: "Reports", icon: ChartNoAxesCombined },
  { name: "Settings", icon: Settings },
  { name: "User Management", icon: ShieldCheck }
];

function Sidebar({ activePage, setActivePage, onLogout }) {
  const [profileOpen, setProfileOpen] = useState(false);

  const currentUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("midc_tms_user") || "{}");
    } catch {
      return {};
    }
  })();

  const userRole = currentUser.role || "staff";
  const fullName = currentUser.full_name || "System User";
  const email = currentUser.email || "Email not available";
  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "U";

  // Settings and User Management are restricted to Admin.
  const visibleMenuItems = menuItems.filter((item) => {
    if (item.name === "User Management" || item.name === "Settings") {
      return userRole === "admin";
    }
    return true;
  });

  const handlePageChange = (page) => {
    setActivePage(page);
    setProfileOpen(false);
  };

  return (
    <aside className="sidebar">
      <div className="brand">
        <h2>MIDC TMS</h2>
        <p>Transport Management</p>
      </div>

      <div className="menu-heading">MAIN MENU</div>

      <nav aria-label="Main navigation">
        {visibleMenuItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.name}
              type="button"
              className={`menu-item ${activePage === item.name ? "active" : ""}`}
              onClick={() => handlePageChange(item.name)}
              aria-current={activePage === item.name ? "page" : undefined}
              title={item.name}
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="profile-menu">
          <button
            type="button"
            className="profile-trigger"
            onClick={() => setProfileOpen((open) => !open)}
            aria-expanded={profileOpen}
            aria-controls="sidebar-profile-panel"
            title="Open profile"
          >
            <span className="profile-avatar" aria-hidden="true">{initials}</span>
            <span className="profile-trigger-text">
              <strong>{fullName}</strong>
              <small>{userRole.toUpperCase()}</small>
            </span>
            {profileOpen ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
          </button>

          {profileOpen && (
            <div className="profile-panel" id="sidebar-profile-panel">
              <div className="profile-panel-heading">
                <UserRound size={17} />
                <span>Account details</span>
              </div>
              <strong className="profile-panel-name">{fullName}</strong>
              <span className="profile-panel-email">{email}</span>
              <span className="profile-role-badge">{userRole.toUpperCase()}</span>
              <button
                type="button"
                className="logout-button"
                onClick={onLogout}
              >
                <LogOut size={18} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>

        <p className="sidebar-caption">MIDC Transportation System</p>
      </div>
    </aside>
  );
}

export default Sidebar;
