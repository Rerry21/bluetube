import { Link } from "react-router";
import { Icon } from "../common/Icon";
import styles from "./Header.module.css";

// The props this component accepts. Callers that forget onToggleSidebar,
// or pass something that isn't a function, get a compile error.
interface HeaderProps {
  onToggleSidebar: () => void;
}

export function Header({ onToggleSidebar }: HeaderProps) {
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

      {/* Visual only for now: Step 3 replaces this with a working SearchBar. */}
      <form className={styles.search} role="search" onSubmit={(event) => event.preventDefault()}>
        <input
          className={styles.searchInput}
          type="search"
          name="q"
          placeholder="Search YouTube"
          aria-label="Search YouTube"
          autoComplete="off"
        />
        <button type="submit" className={styles.searchButton} aria-label="Search">
          <Icon name="search" size={20} />
        </button>
      </form>

      <div className={styles.right} />
    </header>
  );
}