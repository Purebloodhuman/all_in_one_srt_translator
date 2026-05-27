'use client';

import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { getAllModels } from '@/config/models';
import { maskApiKey } from '@/utils/apiKeyPool';
import styles from './SettingsModal.module.css';

export default function SettingsModal() {
  const { state, dispatch } = useApp();
  const [newKey, setNewKey] = useState('');
  const [showKey, setShowKey] = useState(false);

  if (!state.settingsOpen) return null;

  const models = getAllModels();

  const handleAddKey = () => {
    const trimmed = newKey.trim();
    if (!trimmed) return;
    if (state.apiKeys.includes(trimmed)) return;
    dispatch({ type: 'ADD_API_KEY', payload: trimmed });
    setNewKey('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleAddKey();
  };

  return (
    <div className="modal-backdrop" onClick={() => dispatch({ type: 'CLOSE_SETTINGS' })}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className={styles.header}>
          <h2 className={styles.title}>Settings</h2>
          <button
            className="btn btn-ghost btn-icon"
            onClick={() => dispatch({ type: 'CLOSE_SETTINGS' })}
            aria-label="Close settings"
          >
            ✕
          </button>
        </div>

        <div className={styles.body}>
          {/* Provider Selection */}
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Translation Provider</h3>
            <div className={styles.toggleGroup}>
              <button
                className={`${styles.toggleBtn} ${state.provider === 'gemini' ? styles.active : ''}`}
                onClick={() => dispatch({ type: 'SET_PROVIDER', payload: 'gemini' })}
              >
                🤖 Google Gemini
              </button>
              <button
                className={`${styles.toggleBtn} ${state.provider === 'custom' ? styles.active : ''}`}
                onClick={() => dispatch({ type: 'SET_PROVIDER', payload: 'custom' })}
              >
                🖥️ Custom Model
              </button>
            </div>
          </section>

          {/* API Keys (Gemini) */}
          {state.provider === 'gemini' && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>
                Gemini API Keys
                <span className="badge badge-info">{state.apiKeys.length} key{state.apiKeys.length !== 1 ? 's' : ''}</span>
              </h3>
              <p className={styles.hint}>
                Add multiple API keys to speed up translation. Requests are distributed across keys.
              </p>

              {/* Key list */}
              <div className={styles.keyList}>
                {state.apiKeys.map((key, i) => (
                  <div key={i} className={styles.keyItem}>
                    <span className="badge badge-success">✓</span>
                    <code className={styles.keyValue}>{maskApiKey(key)}</code>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => dispatch({ type: 'REMOVE_API_KEY', payload: i })}
                      aria-label={`Remove key ${i + 1}`}
                    >
                      🗑️
                    </button>
                  </div>
                ))}
              </div>

              {/* Add key */}
              <div className={styles.addKey}>
                <div className={styles.keyInput}>
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={newKey}
                    onChange={e => setNewKey(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Paste your Gemini API key..."
                    className="input"
                    id="input-api-key"
                  />
                  <button
                    className={`${styles.eyeBtn} btn btn-ghost btn-sm`}
                    onClick={() => setShowKey(!showKey)}
                    type="button"
                  >
                    {showKey ? '🙈' : '👁️'}
                  </button>
                </div>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={handleAddKey}
                  disabled={!newKey.trim()}
                  id="btn-add-key"
                >
                  + Add Key
                </button>
              </div>
            </section>
          )}

          {/* Custom Model Settings */}
          {state.provider === 'custom' && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Custom Model</h3>
              <div className={styles.field}>
                <label className="label">API Endpoint URL</label>
                <input
                  type="text"
                  value={state.customEndpoint}
                  onChange={e => dispatch({ type: 'SET_CUSTOM_ENDPOINT', payload: e.target.value })}
                  placeholder="https://your-gpu-server.com/api/translate"
                  className="input"
                />
              </div>
              <div className={styles.field}>
                <label className="label">API Key (optional)</label>
                <input
                  type="password"
                  value={state.customApiKey}
                  onChange={e => dispatch({ type: 'SET_CUSTOM_API_KEY', payload: e.target.value })}
                  placeholder="Bearer token or API key"
                  className="input"
                />
              </div>
            </section>
          )}

          {/* Storage Settings */}
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Storage</h3>
            <div className={styles.toggleGroup}>
              <button
                className={`${styles.toggleBtn} ${state.storageMode === 'local' ? styles.active : ''}`}
                onClick={() => dispatch({ type: 'SET_STORAGE_MODE', payload: 'local' })}
              >
                💾 Local
              </button>
              <button
                className={`${styles.toggleBtn} ${state.storageMode === 'user' ? styles.active : ''}`}
                onClick={() => dispatch({ type: 'SET_STORAGE_MODE', payload: 'user' })}
              >
                ☁️ Your Drive
              </button>
              <button
                className={`${styles.toggleBtn} ${state.storageMode === 'host' ? styles.active : ''}`}
                onClick={() => dispatch({ type: 'SET_STORAGE_MODE', payload: 'host' })}
              >
                🏠 Host Drive
              </button>
            </div>
            <p className={styles.hint}>
              {state.storageMode === 'local' && 'Projects saved in your browser. May be lost if you clear data.'}
              {state.storageMode === 'user' && 'Connect your Google account to save projects to your Drive.'}
              {state.storageMode === 'host' && 'Projects saved to host\'s shared Drive with limited space.'}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
