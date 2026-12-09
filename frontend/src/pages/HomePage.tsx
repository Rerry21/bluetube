import { Link } from "react-router";
import styles from "./Pages.module.css";
import homeStyles from "./HomePage.module.css";

const SUGGESTIONS: readonly string[] = [
  "lofi hip hop",
  "go programming",
  "typescript tutorial",
  "nature documentary",
];

export function HomePage() {
  return (
    <section className={styles.hero}>
      <h1 className={styles.heroTitle}>
        Welcome to <span className={styles.accent}>BlueTube</span>
      </h1>
      <p className={styles.heroText}>
        Search YouTube, watch in the quality you choose, and download video or audio, all
        running on your own machine.
      </p>

      <div className={homeStyles.suggestions}>
        {SUGGESTIONS.map((suggestion) => (
          <Link
            key={suggestion}
            to={`/search?${new URLSearchParams({ q: suggestion }).toString()}`}
            className={homeStyles.chip}
          >
            {suggestion}
          </Link>
        ))}
      </div>
    </section>
  );
}