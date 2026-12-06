import { NavLink } from "react-router";
import { Icon, type IconName } from "../common/Icon";
import styles from "./Sidebar.module.css";

interface SidebarProps {
  open: boolean;
}

interface NavItem {
  to: string;
  label: string;
  icon: IconName; // must be one of the names Icon knows
}

// `readonly` means this array can't be pushed to or changed at runtime.
const NAV_ITEMS: readonly NavItem[] = [{ to: "/", label: "Home", icon: "home" }];

export function Sidebar({ open }: SidebarProps) {
  return (
    <aside className={open ? styles.sidebar : `${styles.sidebar} ${styles.collapsed}`}>
      <nav className={styles.nav} aria-label="Main">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end
            title={open ? undefined : item.label}
            className={({ isActive }) => (isActive ? `${styles.item} ${styles.active}` : styles.item)}
          >
            <Icon name={item.icon} size={22} />
            <span className={styles.label}>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <p className={styles.footer}>Running locally · V1</p>
    </aside>
  );
}