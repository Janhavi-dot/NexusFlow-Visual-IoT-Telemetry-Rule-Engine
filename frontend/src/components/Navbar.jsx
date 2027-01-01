import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";
import { useAuth } from "../contexts/AuthContext";

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [backendStatus, setBackendStatus] = useState("Checking...");

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/health`);
        const health = await response.json();
        if (!response.ok) {
          setBackendStatus(health.services?.database === "disconnected" ? "Database unavailable" : "Disconnected");
          return;
        }
        setBackendStatus(health.services?.database === "connected" ? "Connected" : "Database unavailable");
      } catch {
        setBackendStatus("Disconnected");
      }
    };

    checkBackend();
    const interval = setInterval(checkBackend, 15000);
    return () => clearInterval(interval);
  }, []);

  const statusClass =
    backendStatus === "Connected" ? "status-dot" : backendStatus === "Disconnected" ? "status-dot red" : "status-dot amber";

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="app-navbar">
      <div className="app-navbar-copy">
        <strong>Visual IoT Telemetry &amp; Rule Engine</strong>
        <span className="app-navbar-status">
          <span className={statusClass} aria-hidden="true" /> Backend: {backendStatus}
        </span>
      </div>

      <div className="app-navbar-user">
        <div className="navbar-user-copy">
          <strong>{user?.name || "NexusFlow user"}</strong>
          <small>{user?.email || ""}</small>
        </div>
        <Link className="btn btn-ghost btn-small" to="/dashboard">Dashboard</Link>
        <button type="button" className="btn btn-danger btn-small" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}

export default Navbar;
