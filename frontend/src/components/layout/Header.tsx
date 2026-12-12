import { Link, useSearchParams } from "react-router";
import { USE_MOCKS } from "../../api/config";
import { Icon } from "../common/Icon";
import { SearchBar } from "./SearchBar";
import styles from "./Header.module.css";

interface HeaderProps {
  onToggleSidebar: () => void;
}

export function Header({ onToggleSidebar }: HeaderProps) {
  const [searchParams] = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.iconButton}
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar"
        >
          <Icon name="menu" />
        </button>

        <Link to="/" className={styles.logo} aria-label="BlueTube home">
          <span className={styles.logoMark}>
            <Icon name="play" size={18} />
          </span>
          <span className={styles.logoText}>
            Blue<span className={styles.logoAccent}>Tube</span>
          </span>
        </Link>
      </div>

      <SearchBar key={urlQuery} initialValue={urlQuery} />

      <div className={styles.right}>
      {USE_MOCKS && (
        <span className={styles.mockBadge} title="VITE_USE_MOCKS=true: data comes from src/mocks">
          Mock data
        </span>
      )}
      </div>
    </header>
  );
}