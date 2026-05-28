'use client';

import { useApp } from '@/context/AppContext';
import { useEditor } from '@/context/EditorContext';
import styles from './Header.module.css';

export default function Header() {
  const { state, dispatch } = useApp();
  const { state: editorState, dispatch: editorDispatch } = useEditor();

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

        {state.appMode && editorState.files.length > 0 && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              if (confirm('Are you sure you want to clear your current workspace? Unsaved changes will be lost.')) {
                editorDispatch({ type: 'CLEAR_ALL' });
              }
            }}
            id="btn-clear-workspace"
          >
            🧹 New Translation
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
