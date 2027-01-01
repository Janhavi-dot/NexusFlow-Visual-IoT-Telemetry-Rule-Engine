import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";
import { useAuth } from "../contexts/AuthContext";
import { apiRequest } from "../hooks/useApi";

function SettingsPage() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    mockDelay: "3000",
    alertThreshold: "30",
    temperatureUnit: "C",
    alertTypes: { sms: true, email: true, push: false },
  });
  const [backendStatus, setBackendStatus] = useState("Checking...");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    apiRequest("/api/settings")
      .then((response) => {
        if (cancelled || !response.data) return;
        const settings = response.data;
        setForm({
          mockDelay: String(settings.mockDelay ?? 3000),
          alertThreshold: String(settings.alertThreshold ?? 30),
          temperatureUnit: settings.temperatureUnit || "C",
          alertTypes: {
            sms: Boolean(settings.alertTypes?.sms),
            email: Boolean(settings.alertTypes?.email),
            push: Boolean(settings.alertTypes?.push),
          },
        });
      })
      .catch((loadError) => setError(loadError.message))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    fetch(`${API_BASE_URL}/health`)
      .then((response) => response.json())
      .then((health) => {
        if (cancelled) return;
        setBackendStatus(health.services?.database === "connected" ? "Connected" : "Database unavailable");
      })
      .catch(() => {
        if (!cancelled) setBackendStatus("Disconnected");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");

    const mockDelay = Number(form.mockDelay);
    const alertThreshold = Number(form.alertThreshold);
    if (!Number.isFinite(mockDelay) || mockDelay < 100 || mockDelay > 600000) {
      setError("Mock sensor delay must be between 100 and 600000 ms.");
      return;
    }
    if (!Number.isFinite(alertThreshold) || alertThreshold < -1000 || alertThreshold > 1000) {
      setError("Alert threshold must be between -1000 and 1000.");
      return;
    }

    setSaving(true);
    try {
      await apiRequest("/api/settings", {
        method: "PUT",
        body: {
          mockDelay,
          alertThreshold,
          temperatureUnit: form.temperatureUnit,
          alertTypes: form.alertTypes,
        },
      });
      setMessage("Settings saved to MongoDB.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const clearLocalStorage = () => {
    if (!window.confirm("Clear all NexusFlow data stored in this browser and log out?")) return;
    logout();
    navigate("/login");
  };

  const tokenPreview = token ? `${token.slice(0, 12)}...${token.slice(-8)}` : "none";

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Application-level preferences stored as a singleton document in MongoDB.</p>
        </div>
      </header>

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {message ? <p className="workflow-message" role="status">{message}</p> : null}

      <div className="panel-grid">
        <section className="panel">
          <h2>Application settings</h2>
          {loading ? <p className="empty-state">Loading settings...</p> : (
            <form onSubmit={handleSubmit} noValidate>
              <label className="form-field">
                Mock sensor delay (ms)
                <input
                  type="number"
                  min="100"
                  max="600000"
                  step="100"
                  value={form.mockDelay}
                  onChange={(event) => setForm({ ...form, mockDelay: event.target.value })}
                />
              </label>

              <label className="form-field">
                Alert threshold
                <input
                  type="number"
                  step="any"
                  value={form.alertThreshold}
                  onChange={(event) => setForm({ ...form, alertThreshold: event.target.value })}
                />
              </label>

              <label className="form-field">
                Temperature unit
                <select
                  value={form.temperatureUnit}
                  onChange={(event) => setForm({ ...form, temperatureUnit: event.target.value })}
                >
                  <option value="C">Celsius</option>
                  <option value="F">Fahrenheit</option>
                </select>
              </label>

              <fieldset className="form-fieldset">
                <legend>Alert types enabled</legend>
                {["sms", "email", "push"].map((type) => (
                  <label className="checkbox-field" key={type}>
                    <input
                      type="checkbox"
                      checked={form.alertTypes[type]}
                      onChange={(event) => setForm({ ...form, alertTypes: { ...form.alertTypes, [type]: event.target.checked } })}
                    />
                    {type.toUpperCase()} alerts
                  </label>
                ))}
              </fieldset>

              <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
                {saving ? "Saving..." : "Save settings"}
              </button>
            </form>
          )}
        </section>

        <section className="panel">
          <h2>Session &amp; connection</h2>
          <dl className="info-list">
            <div>
              <dt>Backend URL</dt>
              <dd>{API_BASE_URL}</dd>
            </div>
            <div>
              <dt>Backend status</dt>
              <dd>{backendStatus}</dd>
            </div>
            <div>
              <dt>Signed in as</dt>
              <dd>{user ? `${user.name} (${user.email})` : "unknown"}</dd>
            </div>
            <div>
              <dt>JWT token</dt>
              <dd className="mono">{tokenPreview}</dd>
            </div>
            <div>
              <dt>Token storage</dt>
              <dd>localStorage key nexusflow.token, 7-day server expiry</dd>
            </div>
          </dl>

          <button type="button" className="btn btn-danger btn-block" onClick={clearLocalStorage}>
            Clear localStorage &amp; log out
          </button>
        </section>
      </div>
    </section>
  );
}

export default SettingsPage;
