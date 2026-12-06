import { useState } from "react";
import { Outlet } from "react-router";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import styles from "./AppLayout.module.css";

export function AppLayout() {

  const [sidebarOpen, setSidebarOpen] = useState(true);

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