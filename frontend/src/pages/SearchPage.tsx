import { useSearchParams } from "react-router";
import { getErrorMessage } from "../api/errors";
import { useSearch, type SearchState } from "../hooks/useSearch";
import styles from "./Pages.module.css";

export function SearchPage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const { state, retry } = useSearch(query);

  return (
    <section>
      <h1 className={styles.title}>
        {query.trim() ? `Results for "${query.trim()}"` : "Search"}
      </h1>
      {renderState(state, retry)}
    </section>
  );
}

function renderState(state: SearchState, retry: () => void) {
  switch (state.status) {
    case "idle":
      return <p className={styles.muted}>Type something in the search bar.</p>;

    case "loading":
      return <p className={styles.muted}>Searching…</p>;

    case "error":
      return (
        <div className={styles.stack}>
          <p className={styles.error}>{getErrorMessage(state.error)}</p>
          <button type="button" className={styles.button} onClick={retry}>
            Try again
          </button>
        </div>
      );

    case "success":
      if (state.data.results.length === 0) {
        return <p className={styles.muted}>No videos found.</p>;
      }
      return (
        <ul className={styles.stack}>
          {state.data.results.map((video) => (
            <li key={video.id}>
              <strong>{video.title}</strong>{" "}
              <span className={styles.muted}>— {video.channel}</span>
            </li>
          ))}
        </ul>
      );

    default: {
      const unhandled: never = state;
      return unhandled;
    }
  }
}