import React, { useEffect, useState } from "react";
import "./navbar.css";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

export default function Navbar({ user, onLogout }) {
  const isAdmin =
    user?.role === "admin" ||
    (user?.email || "").trim().toLowerCase() === "admin@gilbarco.com";

  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState("signin"); // "signin" | "register"
  const [loginLogs, setLoginLogs] = useState([]);
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const [formMode, setFormMode] = useState("add"); // "add" | "edit"
  const [editId, setEditId] = useState(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formRole, setFormRole] = useState("user");

  const resetForm = () => {
    setFormMode("add");
    setEditId(null);
    setFormName("");
    setFormEmail("");
    setFormRole("user");
  };

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/admin/records`);
      const data = await res.json();
      if (res.ok) {
        setLoginLogs(data.loginLogs || []);
        setRegisteredUsers(data.registeredUsers || []);
      } else {
        setStatusMsg({
          text: data.message || "Failed to load records.",
          type: "error",
        });
      }
    } catch {
      setStatusMsg({
        text: "Cannot reach backend server.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (showModal && isAdmin) {
      fetchRecords();
      setSelectedIds([]);
      resetForm();
    }
  }, [showModal, isAdmin]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSelectedIds([]);
    setStatusMsg(null);
    resetForm();
  };

  const currentList = activeTab === "signin" ? loginLogs : registeredUsers;

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === currentList.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(currentList.map((item) => item._id));
    }
  };

  const handleEditClick = (item) => {
    setFormMode("edit");
    setEditId(item._id);
    setFormName(item.name || "");
    setFormEmail(item.email || "");
    setFormRole(item.role || "user");
    setStatusMsg(null);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatusMsg(null);

    try {
      const url =
        formMode === "edit"
          ? `${API_BASE}/admin/records/edit`
          : `${API_BASE}/admin/records/add`;
      const method = formMode === "edit" ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listType: activeTab,
          id: editId,
          name: formName.trim(),
          email: formEmail.trim().toLowerCase(),
          role: formRole,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setStatusMsg({
          text: data.message || "Operation failed.",
          type: "error",
        });
        return;
      }

      setStatusMsg({
        text: data.message || "Saved successfully!",
        type: "success",
      });
      resetForm();
      await fetchRecords();
    } catch {
      setStatusMsg({
        text: "Server error while saving.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    setLoading(true);
    setStatusMsg(null);

    try {
      const res = await fetch(`${API_BASE}/admin/records/delete-selected`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listType: activeTab,
          ids: selectedIds,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setStatusMsg({
          text: data.message || "Delete failed.",
          type: "error",
        });
        return;
      }

      setStatusMsg({
        text: data.message || "Selected records deleted.",
        type: "success",
      });
      setSelectedIds([]);
      await fetchRecords();
    } catch {
      setStatusMsg({
        text: "Server error while deleting.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <nav className="top-navbar">
        <div className="nav-left">
          <span className="nav-logo">GILBARCO DEFECT TRIAGE</span>
        </div>

        <div className="nav-right">
          {isAdmin && (
            <button
              type="button"
              className="nav-admin-btn"
              onClick={() => setShowModal(true)}
            >
              User &amp; Login Records
            </button>
          )}

          <div className="nav-user-pill">
            <span className="nav-user-name">{user?.name || "User"}</span>
            <span className="nav-user-role">{isAdmin ? "ADMIN" : "USER"}</span>
          </div>

          <button type="button" className="nav-logout-btn" onClick={onLogout}>
            Sign Out
          </button>
        </div>
      </nav>

      {isAdmin && showModal && (
        <div className="admin-modal-overlay" onClick={() => setShowModal(false)}>
          <div
            className="admin-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <div>
                <h2 className="admin-modal-title">
                  Admin Access — User &amp; Sign-In Records
                </h2>
                <p className="admin-modal-sub">
                  View, Add, Edit, or Delete selected Sign-In &amp; Registered
                  accounts
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="admin-tabs-bar">
              <div className="admin-tabs">
                <button
                  type="button"
                  className={`admin-tab-btn ${
                    activeTab === "signin" ? "active" : ""
                  }`}
                  onClick={() => handleTabChange("signin")}
                >
                  Sign-In Logs ({loginLogs.length})
                </button>
                <button
                  type="button"
                  className={`admin-tab-btn ${
                    activeTab === "register" ? "active" : ""
                  }`}
                  onClick={() => handleTabChange("register")}
                >
                  Registered Users ({registeredUsers.length})
                </button>
              </div>

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  className="delete-selected-btn"
                  onClick={handleDeleteSelected}
                  disabled={loading}
                >
                  Delete Selected ({selectedIds.length})
                </button>
              )}
            </div>

            <form className="admin-inline-form" onSubmit={handleFormSubmit}>
              <input
                type="text"
                placeholder="Full Name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                required
              />
              <input
                type="email"
                placeholder="name@gilbarco.com"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                required
              />
              {activeTab === "signin" && (
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value)}
                >
                  <option value="user">user</option>
                  <option value="admin">admin</option>
                </select>
              )}
              <button
                type="submit"
                className="save-record-btn"
                disabled={loading}
              >
                {formMode === "edit" ? "Update Record" : "+ Add Record"}
              </button>
              {formMode === "edit" && (
                <button
                  type="button"
                  className="cancel-edit-btn"
                  onClick={resetForm}
                >
                  Cancel
                </button>
              )}
            </form>

            {statusMsg && (
              <div className={`admin-status ${statusMsg.type}`}>
                {statusMsg.text}
              </div>
            )}

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 38 }}>
                      <input
                        type="checkbox"
                        checked={
                          currentList.length > 0 &&
                          selectedIds.length === currentList.length
                        }
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>{activeTab === "signin" ? "Role" : "Status"}</th>
                    <th>
                      {activeTab === "signin" ? "Sign-In Time" : "Registered On"}
                    </th>
                    <th style={{ width: 90 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {currentList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-row">
                        {loading ? "Loading records..." : "No records found."}
                      </td>
                    </tr>
                  ) : (
                    currentList.map((item) => {
                      const rawDate =
                        activeTab === "signin"
                          ? item.loggedInAt
                          : item.createdAt;
                      const formattedDate = rawDate
                        ? new Date(rawDate).toLocaleString()
                        : "-";

                      return (
                        <tr key={item._id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(item._id)}
                              onChange={() => toggleSelect(item._id)}
                            />
                          </td>
                          <td>{item.name}</td>
                          <td>{item.email}</td>
                          <td>
                            <span className="badge-pill">
                              {activeTab === "signin"
                                ? item.role || "user"
                                : "Verified"}
                            </span>
                          </td>
                          <td>{formattedDate}</td>
                          <td>
                            <button
                              type="button"
                              className="row-edit-btn"
                              onClick={() => handleEditClick(item)}
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}