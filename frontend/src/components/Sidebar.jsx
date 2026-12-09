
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
  ShieldCheck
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
  const currentUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("midc_tms_user") || "{}");
    } catch {
      return {};
    }
  })();

  const userRole = currentUser.role || "staff";

  // Settings and User Management are restricted to Admin.
  const visibleMenuItems = menuItems.filter((item) => {
    if (item.name === "User Management" || item.name === "Settings") {
      return userRole === "admin";
    }

    return true;
  });

  return (
    <aside className="sidebar">
      <div className="brand">
        <h2>MIDC TMS</h2>
        <p>Transport Management</p>
      </div>

      <div className="menu-heading">
        MAIN MENU
      </div>

      <nav>
        {visibleMenuItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.name}
              className={`menu-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => setActivePage(item.name)}
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user-info">
          <strong>
            {currentUser.full_name || "System User"}
          </strong>
          <span>{userRole.toUpperCase()}</span>
        </div>

        <button
          className="logout-button"
          onClick={onLogout}
        >
          <LogOut size={19} />
          <span>Logout</span>
        </button>

        <p>MIDC Transportation System</p>
      </div>
    </aside>
  );
}

export default Sidebar;
