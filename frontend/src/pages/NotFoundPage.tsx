import { Link } from "react-router";
import styles from "./Pages.module.css";

export function NotFoundPage() {
    return (
        <section className={styles.centered}>
            <h1 className={styles.title}>Page not found</h1>
            <p className={styles.muted}>This page doesn't exist in BlueTube.</p>
            <Link to="/" className={styles.button}>
              Back to home
            </Link>
        </section>
    )
}