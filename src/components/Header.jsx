'use client';

import { useApp } from '@/context/AppContext';
import styles from './Header.module.css';

export default function Header() {
  const { state, dispatch } = useApp();

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>🎬</span>
          <div className={styles.logoText}>
            <h1 className={styles.title}>SRT Translator</h1>
            <span className={styles.subtitle}>All-in-One Tool</span>
          </div>
        </div>
      </div>

      <div className={styles.right}>
        {state.appMode && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => dispatch({ type: 'RESET_APP_MODE' })}
            id="btn-back-home"
          >
            ← Home
          </button>
        )}

        <button
          className={`${styles.themeToggle} btn btn-ghost btn-icon`}
          onClick={() => dispatch({ type: 'TOGGLE_THEME' })}
          aria-label="Toggle theme"
          id="btn-toggle-theme"
        >
          {state.theme === 'dark' ? '☀️' : '🌙'}
        </button>

        <button
          className="btn btn-ghost btn-icon"
          onClick={() => dispatch({ type: 'TOGGLE_SETTINGS' })}
          aria-label="Settings"
          id="btn-open-settings"
        >
          ⚙️
        </button>
      </div>
    </header>
  );
}
