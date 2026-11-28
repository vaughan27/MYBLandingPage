import { lazy, Suspense, useEffect, useState } from "react";
import Header from "./components/Header";
import Footer from "./components/Footer";
import { SECTIONS } from "./config/sections.config";
import { COMPONENT_REGISTRY } from "./components/registry";
import { useVersionCheck } from "./hooks/useVersionCheck";

// Staff screens load only when someone opens #/admin, so regular visitors
// never download that code. A hash route needs no web-server configuration.
const AdminApp = lazy(() => import("./admin/AdminApp"));

const ADMIN_HASH = "#/admin";

function useIsAdminRoute() {
  const [isAdmin, setIsAdmin] = useState(() => window.location.hash.startsWith(ADMIN_HASH));

  useEffect(() => {
    const onChange = () => setIsAdmin(window.location.hash.startsWith(ADMIN_HASH));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return isAdmin;
}

export default function App() {
  useVersionCheck();
  const isAdmin = useIsAdminRoute();

  if (isAdmin) {
    return (
      <Suspense fallback={<p className="admin-loading">Loading…</p>}>
        <AdminApp />
      </Suspense>
    );
  }

  return (
    <>
      <Header />
      <main>
        {SECTIONS.filter((s) => s.enabled).map((section) => {
          const Component = COMPONENT_REGISTRY[section.component];
          if (!Component) return null;
          return <Component key={section.id} />;
        })}
      </main>
      <Footer />
    </>
  );
}
