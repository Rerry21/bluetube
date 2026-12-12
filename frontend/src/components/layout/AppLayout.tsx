import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import styles from "./AppLayout.module.css";

const WIDE_SCREEN_QUERY = "(min-width: 900px)";

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia(WIDE_SCREEN_QUERY).matches);
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);

  return (
    <div className={styles.shell}>
      <Header onToggleSidebar={() => setSidebarOpen((open) => !open)} />
      <div className={styles.body}>
        <Sidebar open={sidebarOpen} />
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}