import { useState } from "react";
import { API_BASE, fetchJSON } from "../config/api";

const MIN_LENGTH = 8;

export default function ChangePasswordForm({ forced = false, onChanged }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setDone(false);
    if (next.length < MIN_LENGTH) {
      setError(`Your new password must be at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (next !== confirm) {
      setError("The two new passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      const user = await fetchJSON(`${API_BASE}/auth/change-password`, {
        method: "POST",
        json: { current_password: current, new_password: next },
      });
      setCurrent("");
      setNext("");
      setConfirm("");
      setDone(true);
      onChanged?.(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="admin-card admin-account" onSubmit={submit}>
      <h2>{forced ? "Choose a new password" : "Change your password"}</h2>
      <p className="admin-muted">
        {forced
          ? "You're signed in with a temporary password. Choose your own to continue."
          : "Changing your password signs you out on other devices."}
      </p>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {done && <p className="admin-notice" role="status">Password changed.</p>}

      <label className="admin-field" htmlFor="pw-current">
        <span>{forced ? "Temporary password" : "Current password"}</span>
        <input
          id="pw-current"
          className="admin-input"
          type="password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          autoComplete="current-password"
          required
        />
      </label>

      <label className="admin-field" htmlFor="pw-new">
        <span>New password</span>
        <input
          id="pw-new"
          className="admin-input"
          type="password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          autoComplete="new-password"
          minLength={MIN_LENGTH}
          required
        />
        <small>At least {MIN_LENGTH} characters.</small>
      </label>

      <label className="admin-field" htmlFor="pw-confirm">
        <span>Confirm new password</span>
        <input
          id="pw-confirm"
          className="admin-input"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          required
        />
      </label>

      <button type="submit" className="admin-btn admin-btn--primary" disabled={busy}>
        {busy ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}
