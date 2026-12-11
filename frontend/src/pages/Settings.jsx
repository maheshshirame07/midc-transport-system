
import { useEffect, useState } from "react";
import {
  Settings as SettingsIcon,
  Building2,
  Monitor,
  RefreshCw,
  Save,
  RotateCcw,
  Info,
  CheckCircle
} from "lucide-react";
import "./Settings.css";

const STORAGE_KEY = "midc_tms_settings";

const defaultSettings = {
  companyName: "MIDC Transport Management",
  contactEmail: "",
  contactPhone: "",
  currency: "INR",
  dateFormat: "DD/MM/YYYY",
  refreshInterval: "manual",
  compactLayout: false
};

function Settings() {
  const currentUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("midc_tms_user") || "{}");
    } catch {
      return {};
    }
  })();
  const isAdmin = currentUser.role === "admin";

  const [settings, setSettings] = useState(defaultSettings);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);

      if (stored) {
        const parsed = JSON.parse(stored);
        setSettings({ ...defaultSettings, ...parsed });
      }
    } catch (err) {
      console.error("Unable to load settings:", err);
      setError("Saved settings could not be loaded.");
    }
  }, []);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    setSettings((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value
    }));

    setSaved(false);
    setError("");
  };

  const handleSave = (event) => {
    event.preventDefault();

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      setSaved(true);
      setError("");
    } catch (err) {
      console.error("Unable to save settings:", err);
      setSaved(false);
      setError("Unable to save settings in this browser.");
    }
  };

  const handleReset = () => {
    const confirmed = window.confirm(
      "Reset all application preferences to their default values?"
    );

    if (!confirmed) return;

    try {
      localStorage.removeItem(STORAGE_KEY);
      setSettings(defaultSettings);
      setSaved(true);
      setError("");
    } catch (err) {
      setError("Unable to reset settings.");
    }
  };

  if (!isAdmin) {
    return (
      <div className="settings-page">
        <div className="settings-error" role="alert" aria-live="assertive">
          You do not have permission to access application settings.
        </div>
      </div>
    );
  }

  return (
    <div className="settings-page">
      <div className="settings-heading">
        <div>
          <h1>Settings</h1>
          <p>Manage your MIDC TMS application preferences.</p>
        </div>
        <div className="settings-heading-icon">
          <SettingsIcon size={25} />
        </div>
      </div>

      {saved && (
        <div className="settings-success" role="status" aria-live="polite">
          <CheckCircle size={18} />
          Settings saved successfully.
        </div>
      )}

      {error && (
        <div className="settings-error" role="alert" aria-live="assertive">
          {error}
        </div>
      )}

      <form onSubmit={handleSave}>
        <section className="settings-card">
          <div className="settings-card-heading">
            <Building2 size={20} />
            <div>
              <h2>Company Information</h2>
              <p>Configure the organization details shown in the application.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label className="settings-field full-width">
              Company / Organization Name
              <input
                type="text"
                name="companyName"
                value={settings.companyName}
                onChange={handleChange}
                maxLength={150}
                placeholder="Enter organization name"
              />
            </label>

            <label className="settings-field">
              Contact Email
              <input
                type="email"
                name="contactEmail"
                value={settings.contactEmail}
                onChange={handleChange}
                maxLength={150}
                placeholder="example@company.com"
              />
            </label>

            <label className="settings-field">
              Contact Phone
              <input
                type="tel"
                name="contactPhone"
                value={settings.contactPhone}
                onChange={handleChange}
                maxLength={20}
                placeholder="Enter contact number"
              />
            </label>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card-heading">
            <Monitor size={20} />
            <div>
              <h2>Display Preferences</h2>
              <p>Choose how information is displayed in the application.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label className="settings-field">
              Currency
              <select
                name="currency"
                value={settings.currency}
                onChange={handleChange}
              >
                <option value="INR">Indian Rupee (INR ₹)</option>
                <option value="USD">US Dollar (USD $)</option>
                <option value="EUR">Euro (EUR €)</option>
              </select>
            </label>

            <label className="settings-field">
              Date Format
              <select
                name="dateFormat"
                value={settings.dateFormat}
                onChange={handleChange}
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </label>

            <label className="settings-checkbox-field full-width">
              <input
                type="checkbox"
                name="compactLayout"
                checked={settings.compactLayout}
                onChange={handleChange}
              />
              <span>
                <strong>Compact layout preference</strong>
                <small>Save a preference for a more compact display.</small>
              </span>
            </label>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card-heading">
            <RefreshCw size={20} />
            <div>
              <h2>Data Refresh Preferences</h2>
              <p>Choose your preferred dashboard refresh interval.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label className="settings-field full-width">
              Dashboard Refresh Interval
              <select
                name="refreshInterval"
                value={settings.refreshInterval}
                onChange={handleChange}
              >
                <option value="manual">Manual refresh</option>
                <option value="30">Every 30 seconds</option>
                <option value="60">Every 1 minute</option>
                <option value="300">Every 5 minutes</option>
              </select>
              <small>
                This saves your preference. Automatic dashboard refreshing
                will be connected in a later integration step.
              </small>
            </label>
          </div>
        </section>

        <section className="settings-card settings-system-card">
          <div className="settings-card-heading">
            <Info size={20} />
            <div>
              <h2>System Information</h2>
              <p>Current application technology details.</p>
            </div>
          </div>

          <div className="settings-system-grid">
            <div>
              <span>Application</span>
              <strong>MIDC Transport Management System</strong>
            </div>
            <div>
              <span>Frontend</span>
              <strong>React 18 + Vite</strong>
            </div>
            <div>
              <span>Backend</span>
              <strong>Node.js + Express</strong>
            </div>
            <div>
              <span>Database</span>
              <strong>MySQL</strong>
            </div>
            <div>
              <span>API Server</span>
              <strong>http://localhost:5000</strong>
            </div>
            <div>
              <span>Settings Storage</span>
              <strong>Browser local storage</strong>
            </div>
          </div>
        </section>

        <div className="settings-actions">
          <button
            type="button"
            className="settings-reset-btn"
            onClick={handleReset}
          >
            <RotateCcw size={16} />
            Reset Defaults
          </button>

          <button type="submit" className="settings-save-btn">
            <Save size={17} />
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}

export default Settings;
