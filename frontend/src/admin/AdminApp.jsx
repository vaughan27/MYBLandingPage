import { useCallback, useEffect, useState } from "react";
import { API_BASE, fetchJSON } from "../config/api";
import ChangePasswordForm from "./ChangePasswordForm";
import ContentManager from "./ContentManager";
import LoginForm from "./LoginForm";
import UsersManager from "./UsersManager";
import { RESOURCES } from "./resources";
import "../styles/admin.css";

export default function AdminApp() {
  const [session, setSession] = useState({ status: "loading", user: null, expired: false });
  const [tab, setTab] = useState(RESOURCES[0].key);

  useEffect(() => {
    const previous = document.title;
    document.title = "Staff - MYB Landing Page";
    return () => {
      document.title = previous;
    };
  }, []);

  const loadMe = useCallback(async () => {
    try {
      const user = await fetchJSON(`${API_BASE}/auth/me`);
      setSession({ status: "user", user, expired: false });
    } catch {
      setSession({ status: "anon", user: null, expired: false });
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  // fetchJSON fires this when any staff request comes back 401.
  useEffect(() => {
    const onExpired = () => setSession({ status: "anon", user: null, expired: true });
    window.addEventListener("myb:session-expired", onExpired);
    return () => window.removeEventListener("myb:session-expired", onExpired);
  }, []);

  async function signOut() {
    try {
      await fetchJSON(`${API_BASE}/auth/logout`, { method: "POST" });
    } catch {
      /* already signed out */
    }
    setSession({ status: "anon", user: null, expired: false });
    setTab(RESOURCES[0].key);
  }

  if (session.status === "loading") return <p className="admin-loading">Loading…</p>;

  if (session.status === "anon") {
    return (
      <div className="admin">
        <LoginForm
          onSignedIn={(user) => setSession({ status: "user", user, expired: false })}
          notice={session.expired ? "Your session ended. Sign in again to continue." : ""}
        />
      </div>
    );
  }

  const { user } = session;
  const isAdmin = user.role === "admin";
  const tabs = [
    ...RESOURCES.map((r) => ({ key: r.key, label: r.label })),
    ...(isAdmin ? [{ key: "users", label: "Users" }] : []),
    { key: "account", label: "Account" },
  ];
  const resource = RESOURCES.find((r) => r.key === tab);

  return (
    <div className="admin">
      <header className="admin-bar">
        <div className="container admin-bar__row">
          <div className="admin-bar__brand">
            <strong>MYB Landing Page</strong>
            <span>Content manager</span>
          </div>
          <div className="admin-bar__user">
            <span>
              {user.username}
              <span className="admin-badge admin-badge--light">{isAdmin ? "Administrator" : "Manager"}</span>
            </span>
            <a href="#/" className="admin-bar__link">View site</a>
            <button type="button" className="admin-bar__link" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </header>

      {user.must_change_password ? (
        <main className="container admin-main">
          <ChangePasswordForm forced onChanged={(updated) => setSession({ status: "user", user: updated, expired: false })} />
        </main>
      ) : (
        <>
          <nav className="admin-tabs" aria-label="Sections">
            <div className="container admin-tabs__row">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`admin-tab${tab === t.key ? " is-active" : ""}`}
                  aria-current={tab === t.key ? "page" : undefined}
                  onClick={() => setTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </nav>

          <main className="container admin-main">
            {resource && <ContentManager key={resource.key} resource={resource} role={user.role} />}
            {tab === "users" && isAdmin && <UsersManager me={user} />}
            {tab === "account" && (
              <ChangePasswordForm onChanged={(updated) => setSession({ status: "user", user: updated, expired: false })} />
            )}
          </main>
        </>
      )}
    </div>
  );
}
