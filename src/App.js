import React, { useState } from "react";
import Login from "./pages/Login/login";
import Navbar from "./pages/Navbar/navbar";
import Dashboard from "./pages/Dashboard/dashboard";

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("gilbarco_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const handleLoginSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    try {
      localStorage.setItem("gilbarco_user", JSON.stringify(loggedInUser));
    } catch {
      // ignore storage errors
    }
  };

  const handleLogout = () => {
    setUser(null);
    try {
      localStorage.removeItem("gilbarco_user");
    } catch {
      // ignore storage errors
    }
  };

  if (!user) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc" }}>
      <Navbar user={user} onLogout={handleLogout} />
      <Dashboard user={user} onLogout={handleLogout} />
    </div>
  );
}