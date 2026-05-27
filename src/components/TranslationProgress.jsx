'use client';

import styles from './TranslationProgress.module.css';

export default function TranslationProgress({ 
  progress,  // { completedBlocks, totalBlocks, percentage, eta, currentBatch, totalBatches }
  keyStatus, // { active, exhausted, total }
  statusMessage,
  onCancel,
}) {
  const etaDisplay = progress?.eta 
    ? progress.eta > 60 
      ? `${Math.floor(progress.eta / 60)}m ${progress.eta % 60}s`
      : `${progress.eta}s`
    : null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.title}>Translating...</h3>
        {onCancel && (
          <button className="btn btn-ghost btn-sm" onClick={onCancel} id="btn-cancel-translation">
            ✕ Cancel
          </button>
        )}
      </div>

      {/* Progress bar */}
      <div className={`progress-bar progress-bar-animated ${styles.bar}`}>
        <div 
          className="progress-bar-fill" 
          style={{ width: `${progress?.percentage || 0}%` }} 
        />
      </div>

      {/* Stats row */}
      <div className={styles.stats}>
        <span className={styles.stat}>
          <strong>{progress?.completedBlocks || 0}</strong> / {progress?.totalBlocks || 0} blocks
        </span>
        <span className={styles.stat}>
          {progress?.percentage || 0}%
        </span>
        {etaDisplay && (
          <span className={styles.stat}>
            ~{etaDisplay} remaining
          </span>
        )}
      </div>

      {/* Status message */}
      {statusMessage && (
        <p className={styles.statusMessage}>{statusMessage}</p>
      )}

      {/* Key status */}
      {keyStatus && keyStatus.total > 1 && (
        <div className={styles.keyBar}>
          <span className={styles.keyLabel}>
            🔑 {keyStatus.active}/{keyStatus.total} keys active
          </span>
          {keyStatus.exhausted > 0 && (
            <span className="badge badge-warning">
              {keyStatus.exhausted} exhausted
            </span>
          )}
        </div>
      )}

      {/* Batch info */}
      {progress?.currentBatch && (
        <p className={styles.batchInfo}>
          Batch {progress.currentBatch} of {progress.totalBatches}
        </p>
      )}
    </div>
  );
}
