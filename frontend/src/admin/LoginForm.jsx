import { useState } from "react";
import { API_BASE, fetchJSON } from "../config/api";

export default function LoginForm({ onSignedIn, notice }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const user = await fetchJSON(`${API_BASE}/auth/login`, {
        method: "POST",
        json: { username, password },
      });
      onSignedIn(user);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="admin-login">
      <form className="admin-card admin-login__card" onSubmit={submit}>
        <img src="/assets/new-logo.svg" alt="" className="admin-login__logo" />
        <h1>Staff sign in</h1>
        <p className="admin-muted">Managers and administrators can update the intranet here.</p>

        {notice && <p className="admin-notice" role="status">{notice}</p>}
        {error && <p className="admin-error" role="alert">{error}</p>}

        <label className="admin-field" htmlFor="login-username">
          <span>Username</span>
          <input
            id="login-username"
            className="admin-input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoFocus
            required
          />
        </label>

        <label className="admin-field" htmlFor="login-password">
          <span>Password</span>
          <input
            id="login-password"
            className="admin-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>

        <button type="submit" className="admin-btn admin-btn--primary admin-btn--block" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>

        <p className="admin-muted admin-login__help">
          Forgot your password? Ask an administrator to reset it.
        </p>
        <a href="#/" className="admin-link">&larr; Back</a>
      </form>
    </div>
  );
}
