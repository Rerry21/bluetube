import styles from "./Pages.module.css";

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
        </section>
    )
}