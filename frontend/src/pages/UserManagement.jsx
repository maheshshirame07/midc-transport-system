
import { useEffect, useState } from "react";
import { apiFetch } from "../utils/api";
import "./UserManagement.css";

const API = `${import.meta.env.VITE_API_BASE_URL}/api/users`;

function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    role: "staff"
  });

  const currentUser = JSON.parse(
    sessionStorage.getItem("midc_tms_user") || "{}"
  );

  const loadUsers = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await apiFetch(API);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load users.");
      }

      const userList = Array.isArray(data)
        ? data
        : data.users || data.data || [];

      setUsers(userList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (form.password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    try {
      const response = await apiFetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create user.");
      }

      setMessage("User created successfully.");
      setForm({
        full_name: "",
        email: "",
        password: "",
        role: "staff"
      });
      setShowForm(false);
      await loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateRole = async (userId, role) => {
    if (!window.confirm("Are you sure you want to change this user's role?")) {
      return;
    }

    try {
      const response = await apiFetch(`${API}/${userId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update role.");
      }

      setMessage("User role updated successfully.");
      await loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleStatus = async (user) => {
    const newStatus = user.status === "active" ? "inactive" : "active";

    if (!window.confirm(`Change this account status to ${newStatus}?`)) {
      return;
    }

    try {
      const response = await apiFetch(`${API}/${user.user_id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update status.");
      }

      setMessage("Account status updated successfully.");
      await loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteUser = async (user) => {
    if (user.status !== "inactive" || user.role === "admin") {
      setError("Only inactive Manager or Staff accounts can be deleted.");
      return;
    }

    const confirmed = window.confirm(
      `PERMANENTLY DELETE this account?\n\nName: ${user.full_name}\nEmail: ${user.email}\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await apiFetch(`${API}/${user.user_id}`, {
        method: "DELETE"
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to delete user.");
      }

      setMessage(`${user.full_name} was permanently deleted.`);
      await loadUsers();
    } catch (err) {
      setError(err.message || "Unable to delete user.");
    }
  };

  if (currentUser.role !== "admin") {
    return (
      <div className="user-management">
        <h2>Access Denied</h2>
        <p>Only Admin can access User Management.</p>
      </div>
    );
  }

  return (
    <div className="user-management">
      <div className="user-page-header">
        <div>
          <h1>User Management</h1>
          <p>Manage system users, roles and account status.</p>
        </div>

        <button
          className="add-user-btn"
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? "Close Form" : "+ Add User"}
        </button>
      </div>

      {message && (
        <div className="user-success" role="status" aria-live="polite">
          {message}
        </div>
      )}
      {error && (
        <div className="user-error" role="alert" aria-live="assertive">
          {error}
        </div>
      )}

      {showForm && (
        <form className="user-form" onSubmit={handleCreate}>
          <h3>Create New User</h3>

          <label>Full Name</label>
          <input
            required
            value={form.full_name}
            onChange={(e) =>
              setForm({ ...form, full_name: e.target.value })
            }
            placeholder="Enter full name"
          />

          <label>Email Address</label>
          <input
            required
            type="email"
            value={form.email}
            onChange={(e) =>
              setForm({ ...form, email: e.target.value })
            }
            placeholder="Enter email"
          />

          <label>Password (minimum 6 characters)</label>
          <input
            required
            type="password"
            minLength={6}
            value={form.password}
            onChange={(e) =>
              setForm({ ...form, password: e.target.value })
            }
            placeholder="Enter password"
          />

          <label>Role</label>
          <select
            value={form.role}
            onChange={(e) =>
              setForm({ ...form, role: e.target.value })
            }
          >
            <option value="staff">Staff</option>
            <option value="manager">Manager</option>
          </select>

          <button type="submit" className="save-user-btn">
            Create User
          </button>
        </form>
      )}

      <div className="user-stats">
        <div className="user-stat-card">
          <span>Total Users</span>
          <h2>{users.length}</h2>
        </div>
        <div className="user-stat-card">
          <span>Managers</span>
          <h2>{users.filter((u) => u.role === "manager").length}</h2>
        </div>
        <div className="user-stat-card">
          <span>Staff</span>
          <h2>{users.filter((u) => u.role === "staff").length}</h2>
        </div>
        <div className="user-stat-card">
          <span>Active Users</span>
          <h2>{users.filter((u) => u.status === "active").length}</h2>
        </div>
      </div>

      <div className="user-table-container">
        <h3>System Users</h3>

        {loading ? (
          <p>Loading users...</p>
        ) : users.length === 0 ? (
          <p>No users found.</p>
        ) : (
          <div className="user-table-scroll">
            <table className="user-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Change Role</th>
                  <th>Account Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.user_id}>
                    <td>{user.user_id}</td>
                    <td>{user.full_name}</td>
                    <td>{user.email}</td>
                    <td>
                      <span className={`role-badge ${user.role}`}>
                        {user.role}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge ${user.status}`}>
                        {user.status}
                      </span>
                    </td>
                    <td>
                      {user.role === "admin" ? (
                        "Protected"
                      ) : (
                        <select
                          value={user.role}
                          onChange={(e) =>
                            updateRole(user.user_id, e.target.value)
                          }
                        >
                          <option value="manager">Manager</option>
                          <option value="staff">Staff</option>
                        </select>
                      )}
                    </td>
                    <td>
                      {user.role === "admin" ? (
                        "Protected"
                      ) : (
                        <>
                          <button
                            className={
                              user.status === "active"
                                ? "deactivate-btn"
                                : "activate-btn"
                            }
                            onClick={() => toggleStatus(user)}
                          >
                            {user.status === "active"
                              ? "Deactivate"
                              : "Activate"}
                          </button>
                          {user.status === "inactive" && (
                            <button
                              className="deactivate-btn"
                              style={{ marginLeft: "8px" }}
                              onClick={() => deleteUser(user)}
                              title="Permanently delete this inactive account"
                            >
                              Delete Permanently
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default UserManagement;

