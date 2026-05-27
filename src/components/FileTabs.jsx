'use client';

import { useEditor } from '@/context/EditorContext';
import styles from './FileTabs.module.css';

export default function FileTabs() {
  const { state, dispatch } = useEditor();

  if (state.files.length <= 1) return null;

  return (
    <div className={styles.container}>
      <div className={styles.tabs}>
        {state.files.map(file => (
          <button
            key={file.id}
            className={`${styles.tab} ${file.id === state.activeFileId ? styles.active : ''}`}
            onClick={() => dispatch({ type: 'SET_ACTIVE_FILE', payload: file.id })}
            id={`tab-${file.id}`}
          >
            <span className={styles.tabName}>{file.filename}</span>
            {file.status === 'translating' && (
              <span className={styles.pulsingDot} />
            )}
            {file.status === 'translated' && (
              <span className={styles.checkmark}>✓</span>
            )}
            {file.status === 'error' && (
              <span className={styles.errorDot}>!</span>
            )}
            {file.translationProgress.percentage > 0 && file.status !== 'translated' && (
              <span className={styles.progressBadge}>
                {file.translationProgress.percentage}%
              </span>
            )}
            <button
              className={styles.closeBtn}
              onClick={(e) => {
                e.stopPropagation();
                dispatch({ type: 'REMOVE_FILE', payload: file.id });
              }}
              aria-label={`Close ${file.filename}`}
            >
              ×
            </button>
          </button>
        ))}
      </div>
    </div>
  );
}
