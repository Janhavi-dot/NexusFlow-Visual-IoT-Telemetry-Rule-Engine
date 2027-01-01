import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

function SignupPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const normalizedName = name.trim();
    const normalizedEmail = email.trim();

    if (normalizedName.length < 2 || normalizedName.length > 80) {
      setError("Name must be 2 to 80 characters.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError("Password must be 8 to 128 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register(normalizedName, normalizedEmail, password);
      navigate("/dashboard");
    } catch (registerError) {
      setError(registerError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand auth-brand">
          <div className="brand-icon">N</div>
          <div>
            <h1>NexusFlow</h1>
            <p>Visual IoT Telemetry &amp; Rule Engine</p>
          </div>
        </div>

        <h2>Create your account</h2>
        <p className="auth-subtitle">Sign up to build workflows and monitor live telemetry.</p>

        <form onSubmit={handleSubmit} noValidate>
          <label className="form-field">
            Name
            <input
              type="text"
              value={name}
              autoComplete="name"
              placeholder="Jane Doe"
              onChange={(event) => setName(event.target.value)}
              required
            />
          </label>

          <label className="form-field">
            Email
            <input
              type="email"
              value={email}
              autoComplete="email"
              placeholder="you@example.com"
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>

          <label className="form-field">
            Password
            <input
              type="password"
              value={password}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>

          <label className="form-field">
            Confirm password
            <input
              type="password"
              value={confirmPassword}
              autoComplete="new-password"
              placeholder="Repeat your password"
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </label>

          {error ? <p className="form-error" role="alert">{error}</p> : null}

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? "Creating account..." : "Sign up"}
          </button>
        </form>

        <p className="auth-switch">
          Already registered? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
}

export default SignupPage;
