import { useCallback, useEffect, useRef, useState } from "react";
import { API_BASE, fetchJSON } from "../config/api";

const BASE = `${API_BASE}/admin/users`;

function SecretNotice({ secret, onDismiss }) {
  const inputRef = useRef(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    const input = inputRef.current;
    input.select();
    try {
      // The clipboard API needs HTTPS; plain-http intranets fall back to execCommand.
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(secret.password);
      else document.execCommand("copy");
      setCopied(true);
    } catch {
      /* the text is selected, so Ctrl+C still works */
    }
  }

  return (
    <div className="admin-notice admin-secret" role="status">
      <p>
        Temporary password for <strong>{secret.username}</strong>. It's shown only once, so
        share it with them privately. They'll choose their own when they sign in.
      </p>
      <div className="admin-secret__row">
        <input
          ref={inputRef}
          className="admin-input admin-secret__value"
          value={secret.password}
          readOnly
          onFocus={(e) => e.target.select()}
          aria-label={`Temporary password for ${secret.username}`}
        />
        <button type="button" className="admin-btn" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
        <button type="button" className="admin-btn" onClick={onDismiss}>Done</button>
      </div>
    </div>
  );
}

export default function UsersManager({ me }) {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");
  const [secret, setSecret] = useState(null);
  const [form, setForm] = useState({ username: "", role: "manager", password: "" });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      setUsers(await fetchJSON(BASE));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function create(e) {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      const json = { username: form.username.trim(), role: form.role };
      if (form.password) json.password = form.password;
      const result = await fetchJSON(BASE, { method: "POST", json });
      setForm({ username: "", role: "manager", password: "" });
      await load();
      setSecret({ username: result.user.username, password: result.temporary_password });
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function patch(user, changes) {
    try {
      await fetchJSON(`${BASE}/${user.id}`, { method: "PATCH", json: changes });
      setError("");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function resetPassword(user) {
    if (!window.confirm(`Reset the password for ${user.username}? They'll be signed out everywhere.`)) return;
    try {
      const result = await fetchJSON(`${BASE}/${user.id}/reset-password`, { method: "POST", json: {} });
      setError("");
      await load();
      setSecret({ username: user.username, password: result.temporary_password });
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(user) {
    if (!window.confirm(`Delete the account “${user.username}”? This can't be undone.`)) return;
    try {
      await fetchJSON(`${BASE}/${user.id}`, { method: "DELETE" });
      setError("");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="admin-panel__head">
        <div>
          <h2>Users</h2>
          <p className="admin-muted">
            Managers can add and edit content. Administrators can also delete content and manage users.
          </p>
        </div>
      </div>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {secret && <SecretNotice secret={secret} onDismiss={() => setSecret(null)} />}

      <form className="admin-card admin-userform" onSubmit={create}>
        <h3>Add a user</h3>
        <div className="admin-userform__row">
          <label className="admin-field" htmlFor="nu-username">
            <span>Username</span>
            <input
              id="nu-username"
              className="admin-input"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              minLength={3}
              maxLength={40}
              pattern="[A-Za-z0-9._\-]+"
              title="Letters, numbers, dots, dashes and underscores"
              autoComplete="off"
              required
            />
          </label>
          <label className="admin-field" htmlFor="nu-role">
            <span>Role</span>
            <select
              id="nu-role"
              className="admin-input"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="manager">Manager</option>
              <option value="admin">Administrator</option>
            </select>
          </label>
          <label className="admin-field" htmlFor="nu-password">
            <span>Temporary password</span>
            <input
              id="nu-password"
              className="admin-input"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Leave blank to generate one"
              minLength={8}
              autoComplete="off"
            />
          </label>
          <button type="submit" className="admin-btn admin-btn--primary" disabled={creating}>
            {creating ? "Creating…" : "Create user"}
          </button>
        </div>
      </form>

      {users === null && !error && <p className="admin-muted">Loading…</p>}

      {users && (
        <ul className="admin-list">
          {users.map((user) => {
            const isMe = user.id === me.id;
            return (
              <li key={user.id} className={`admin-row admin-row--user${user.active ? "" : " is-hidden"}`}>
                <div className="admin-row__main">
                  <strong>
                    {user.username}
                    {isMe && <span className="admin-badge admin-badge--you">You</span>}
                  </strong>
                  <span className="admin-row__sub">
                    {user.must_change_password ? "Must choose a new password at next sign-in" : "Password set"}
                  </span>
                </div>
                <div className="admin-row__meta">
                  {!user.active && <span className="admin-badge">Deactivated</span>}
                  <select
                    className="admin-input admin-input--small"
                    value={user.role}
                    disabled={isMe}
                    onChange={(e) => patch(user, { role: e.target.value })}
                    aria-label={`Role for ${user.username}`}
                  >
                    <option value="manager">Manager</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
                <div className="admin-row__actions">
                  {!isMe && (
                    <>
                      <button type="button" className="admin-btn admin-btn--small" onClick={() => resetPassword(user)}>
                        Reset password
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--small"
                        onClick={() => patch(user, { active: !user.active })}
                      >
                        {user.active ? "Deactivate" : "Reactivate"}
                      </button>
                      <button type="button" className="admin-btn admin-btn--small admin-btn--danger" onClick={() => remove(user)}>
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
