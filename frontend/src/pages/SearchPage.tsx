import { useSearchParams } from "react-router";
import { getErrorMessage } from "../api/errors";
import { ErrorMessage } from "../components/common/ErrorMessage";
import { Spinner } from "../components/common/Spinner";
import { VideoCard } from "../components/video/VideoCard";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useSearch, type SearchState } from "../hooks/useSearch";
import styles from "./SearchPage.module.css";

export function SearchPage() {
  const [searchParams] = useSearchParams();
  const query = (searchParams.get("q") ?? "").trim();
  const { state, retry } = useSearch(query);
  useDocumentTitle(query ? `${query} - Search` : "Search");

  return (
    <section className={styles.page}>
      {query && (
        <h1 className={styles.heading}>
          Results for <span className={styles.query}>{query}</span>
        </h1>
      )}
      {renderState(state, retry)}
    </section>
  );
}

function renderState(state: SearchState, retry: () => void) {
  switch (state.status) {
    case "idle":
      return <p className={styles.muted}>Type something in the search bar to find videos.</p>;

    case "loading":
      return <Spinner label="Searching YouTube…" />;

    case "error":
      return (
        <ErrorMessage title="Search failed" message={getErrorMessage(state.error)} onRetry={retry} />
      );

    case "success": {
      const { results } = state.data;
      if (results.length === 0) {
        return (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>No videos found</p>
            <p className={styles.muted}>Try different or fewer words.</p>
          </div>
        );
      }
      return (
        <>
          <p className={styles.count}>
            {results.length} {results.length === 1 ? "video" : "videos"}
          </p>
          <ul className={styles.results}>
            {results.map((video) => (
              <li key={video.id}>
                <VideoCard video={video} />
              </li>
            ))}
          </ul>
        </>
      );
    }

    default: {
      const unhandled: never = state;
      return unhandled;
    }
  }
}