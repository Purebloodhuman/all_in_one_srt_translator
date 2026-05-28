'use client';

import { useApp } from '@/context/AppContext';
import styles from './ModeSelector.module.css';

export default function ModeSelector() {
  const { dispatch } = useApp();

  return (
    <div className={styles.container}>
      <div className={styles.hero}>
        <h2 className={styles.heading}>
          What would you like to do?
        </h2>
        <p className={styles.description}>
          Translate English subtitles into Myanmar with AI-powered translation
        </p>
      </div>

      <div className={styles.cards}>
        <button
          className={`${styles.card} ${styles.reviewCard}`}
          onClick={() => dispatch({ type: 'SET_APP_MODE', payload: 'review' })}
          id="mode-review"
        >
          <div className={styles.cardIcon}>📝</div>
          <div className={styles.cardContent}>
            <h3 className={styles.cardTitle}>Review Mode</h3>
            <p className={styles.cardDescription}>
              Translate, review &amp; edit each subtitle. Perfect for quality translations.
            </p>
            <ul className={styles.featureList}>
              <li>Upload single or multiple SRT files</li>
              <li>Side-by-side English ↔ Myanmar editor</li>
              <li>Re-translate any block you dislike</li>
              <li>Edit timestamps and text</li>
              <li>Download when satisfied</li>
            </ul>
          </div>
          <span className={styles.cardArrow}>→</span>
        </button>

        <button
          className={`${styles.card} ${styles.batchCard}`}
          onClick={() => dispatch({ type: 'SET_APP_MODE', payload: 'batch' })}
          id="mode-batch"
        >
          <div className={styles.cardIcon}>⚡</div>
          <div className={styles.cardContent}>
            <h3 className={styles.cardTitle}>Batch Mode</h3>
            <p className={styles.cardDescription}>
              Quick translate &amp; download. No review needed.
            </p>
            <ul className={styles.featureList}>
              <li>Upload single or multiple SRT files</li>
              <li>Translate all files automatically</li>
              <li>Download as ZIP archive</li>
              <li>Progress tracking per file</li>
              <li>Great for bulk translations</li>
            </ul>
          </div>
          <span className={styles.cardArrow}>→</span>
        </button>

        <button
          className={`${styles.card} ${styles.editorCard}`}
          onClick={() => dispatch({ type: 'SET_APP_MODE', payload: 'editor' })}
          id="mode-editor"
        >
          <div className={styles.cardIcon}>🎬</div>
          <div className={styles.cardContent}>
            <h3 className={styles.cardTitle}>Editor Mode</h3>
            <p className={styles.cardDescription}>
              Edit SRT subtitle files and preview changes in real-time. No translation.
            </p>
            <ul className={styles.featureList}>
              <li>Upload single or multiple SRT files</li>
              <li>Edit text, durations, and timestamps</li>
              <li>Synchronize with local video player</li>
              <li>Add, delete, merge, or split segments</li>
              <li>Download edited SRT files directly</li>
            </ul>
          </div>
          <span className={styles.cardArrow}>→</span>
        </button>
      </div>
    </div>
  );
}
