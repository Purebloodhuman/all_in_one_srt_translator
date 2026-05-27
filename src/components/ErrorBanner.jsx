'use client';

import { useState, useEffect } from 'react';
import styles from './ErrorBanner.module.css';

const ERROR_CONFIG = {
  QUOTA_EXCEEDED: {
    icon: '⚠️',
    color: 'error',
    persistent: true,
    message: 'Daily API quota reached. Translation paused.',
    detail: 'You can resume tomorrow or switch to a different API key.',
  },
  RATE_LIMITED: {
    icon: '⏳',
    color: 'warning',
    persistent: false,
    message: 'Rate limited.',
  },
  NETWORK_ERROR: {
    icon: '📡',
    color: 'error',
    persistent: true,
    message: 'Connection lost.',
    detail: 'Check your internet connection and try again.',
  },
  INVALID_RESPONSE: {
    icon: '⚠️',
    color: 'warning',
    persistent: false,
    message: 'Model returned unexpected output.',
  },
  AUTH_ERROR: {
    icon: '🔑',
    color: 'error',
    persistent: true,
    message: 'Invalid API key.',
    detail: 'Please check your API key in Settings.',
  },
  SERVER_ERROR: {
    icon: '🔧',
    color: 'warning',
    persistent: false,
    message: 'Server error. Retrying automatically...',
  },
};

export default function ErrorBanner({ 
  error, // { type, message, batchIndex, countdown }
  onDismiss,
  onRetry,
  onOpenSettings,
  onChangeKey,
}) {
  const [visible, setVisible] = useState(true);
  const config = ERROR_CONFIG[error?.type] || ERROR_CONFIG.SERVER_ERROR;

  useEffect(() => {
    if (!config.persistent && error) {
      const timer = setTimeout(() => {
        setVisible(false);
        onDismiss?.();
      }, 8000);
      return () => clearTimeout(timer);
    }
  }, [error, config.persistent, onDismiss]);

  if (!error || !visible) return null;

  return (
    <div className={`${styles.banner} ${styles[config.color]}`}>
      <span className={styles.icon}>{config.icon}</span>
      
      <div className={styles.content}>
        <p className={styles.message}>
          {config.message}
          {error.message && error.message !== config.message && (
            <> — {error.message}</>
          )}
        </p>
        {config.detail && (
          <p className={styles.detail}>{config.detail}</p>
        )}
        {error.countdown && (
          <p className={styles.countdown}>Retrying in {error.countdown}s...</p>
        )}
      </div>

      <div className={styles.actions}>
        {error.type === 'QUOTA_EXCEEDED' && onChangeKey && (
          <button className="btn btn-sm btn-secondary" onClick={onChangeKey}>
            Change Key
          </button>
        )}
        {error.type === 'AUTH_ERROR' && onOpenSettings && (
          <button className="btn btn-sm btn-secondary" onClick={onOpenSettings}>
            Open Settings
          </button>
        )}
        {(error.type === 'NETWORK_ERROR' || error.type === 'INVALID_RESPONSE') && onRetry && (
          <button className="btn btn-sm btn-primary" onClick={onRetry}>
            ↻ Retry
          </button>
        )}
        <button
          className={styles.dismissBtn}
          onClick={() => { setVisible(false); onDismiss?.(); }}
          aria-label="Dismiss"
        >
          ×
        </button>
      </div>
    </div>
  );
}
