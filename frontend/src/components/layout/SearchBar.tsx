import { useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { parseSearchInput } from "../../utils/youtube";
import { Icon } from "../common/Icon";
import styles from "./SearchBar.module.css";

interface SearchBarProps {
  initialValue?: string;
}

export function SearchBar({ initialValue = "" }: SearchBarProps) {
  const navigate = useNavigate();
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setValue(event.target.value);
    if (error) {
      setError(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = parseSearchInput(value);

    switch (input.kind) {
      case "empty":
        return;
      case "tooLong":
        setError("Search must be 200 characters or fewer.");
        return;
      case "invalidUrl":
        setError("That isn't a valid YouTube video link.");
        return;
      case "video":
        navigate(`/watch/${input.videoId}`);
        return;
      case "query":
        navigate(`/search?${new URLSearchParams({ q: input.query }).toString()}`);
        return;
    }
  }

  return (
    <div className={styles.wrapper}>
      <form className={styles.form} role="search" onSubmit={handleSubmit}>
        <input
          className={error ? `${styles.input} ${styles.inputError}` : styles.input}
          type="search"
          name="q"
          value={value}
          onChange={handleChange}
          placeholder="Search YouTube or paste a link"
          aria-label="Search YouTube"
          aria-invalid={error !== null}
          autoComplete="off"
        />
        <button type="submit" className={styles.button} aria-label="Search">
          <Icon name="search" size={20} />
        </button>
      </form>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}