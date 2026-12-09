
import {
  LayoutDashboard,
  Truck,
  Users,
  MapPin,
  Route,
  Package,
  Wrench,
  ChartNoAxesCombined,
  Settings
} from "lucide-react";

const menuItems = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Vehicles", icon: Truck },
  { name: "Drivers", icon: Users },
  { name: "Trips", icon: Route },
  { name: "Live Tracking", icon: MapPin },
  { name: "Maintenance", icon: Wrench },
  { name: "Reports", icon: ChartNoAxesCombined },
  { name: "Settings", icon: Settings },
  { name: "Deliveries", icon: Package },
  { name: "Locations", icon: MapPin },
  { name: "Trips", icon: Route },
];

function Sidebar({ activePage, setActivePage }) {
  return (
    <aside className="sidebar">

      <div className="brand">
        <Truck size={28} />
        <h2>MIDC Fleet</h2>
      </div>

      <p className="menu-heading">MAIN MENU</p>

      <nav>
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.name}
              className={
                activePage === item.name
                  ? "menu-item active"
                  : "menu-item"
              }
              onClick={() => setActivePage(item.name)}
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        MIDC Transportation System
      </div>

    </aside>
  );
}

export default Sidebar;