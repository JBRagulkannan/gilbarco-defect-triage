import React from "react";
import "./dashboard.css";

export default function Dashboard({ user }) {
  return (
    <div className="dashboard-page">
      <main className="dashboard-container">
        <div className="dashboard-welcome-card">
          <span className="dashboard-badge">GILBARCO DEFECT TRIAGE</span>
          <h1 className="dashboard-title">Welcome, {user?.name || "User"}!</h1>
          <p className="dashboard-meta">
            Email: <strong>{user?.email}</strong> | Role:{" "}
            <strong>{user?.role || "user"}</strong>
          </p>
        </div>
      </main>
    </div>
  );
}