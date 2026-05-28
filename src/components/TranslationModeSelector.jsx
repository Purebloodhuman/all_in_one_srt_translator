'use client';

import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { getAllModels } from '@/config/models';
import { QUICK_MODE_DEFAULTS, ADVANCED_MODE_LIMITS } from '@/config/translation';
import { KEY_STRATEGY } from '@/utils/apiKeyPool';
import styles from './TranslationModeSelector.module.css';

export default function TranslationModeSelector({ onStart }) {
  const { state, dispatch } = useApp();
  const [mode, setMode] = useState('quick');
  const [advRpm, setAdvRpm] = useState(state.rpm);
  const [advBatch, setAdvBatch] = useState(state.batchSize);
  const [advConcurrency, setAdvConcurrency] = useState(state.concurrency);
  const [advModel, setAdvModel] = useState(state.model);
  const [advKeyStrategy, setAdvKeyStrategy] = useState(state.keyStrategy);
  const [advStripStyles, setAdvStripStyles] = useState(state.stripStyles || false);

  const models = getAllModels();
  const keyCount = state.apiKeys.length;

  const handleStart = () => {
    if (keyCount === 0) {
      dispatch({ type: 'TOGGLE_SETTINGS' });
      return;
    }

    if (mode === 'quick') {
      dispatch({ type: 'SET_TRANSLATION_MODE', payload: 'quick' });
      dispatch({ type: 'SET_MODEL', payload: QUICK_MODE_DEFAULTS.model });
      dispatch({ type: 'SET_RPM', payload: QUICK_MODE_DEFAULTS.rpm });
      dispatch({ type: 'SET_BATCH_SIZE', payload: QUICK_MODE_DEFAULTS.batchSize });
      dispatch({ type: 'SET_CONCURRENCY', payload: QUICK_MODE_DEFAULTS.concurrency });
      dispatch({ type: 'SET_KEY_STRATEGY', payload: QUICK_MODE_DEFAULTS.keyStrategy });
      dispatch({ type: 'SET_STRIP_STYLES', payload: false });
    } else {
      dispatch({ type: 'SET_TRANSLATION_MODE', payload: 'advanced' });
      dispatch({ type: 'SET_MODEL', payload: advModel });
      dispatch({ type: 'SET_RPM', payload: advRpm });
      dispatch({ type: 'SET_BATCH_SIZE', payload: advBatch });
      dispatch({ type: 'SET_CONCURRENCY', payload: advConcurrency });
      dispatch({ type: 'SET_KEY_STRATEGY', payload: advKeyStrategy });
      dispatch({ type: 'SET_STRIP_STYLES', payload: advStripStyles });
    }

    onStart?.();
  };

  return (
    <div className={styles.container}>
      <h3 className={styles.heading}>Choose Translation Mode</h3>

      <div className={styles.cards}>
        {/* Quick Mode */}
        <button
          className={`${styles.card} ${mode === 'quick' ? styles.selected : ''}`}
          onClick={() => setMode('quick')}
          id="translation-mode-quick"
        >
          <div className={styles.cardHeader}>
            <span className={styles.cardIcon}>⚡</span>
            <h4 className={styles.cardTitle}>Quick Mode</h4>
            {mode === 'quick' && <span className="badge badge-success">Selected</span>}
          </div>
          <p className={styles.cardDesc}>
            One-click translate with sensible defaults
          </p>
          <div className={styles.defaults}>
            <span className={styles.tag}>Gemini 3.1 Flash Lite</span>
            <span className={styles.tag}>{QUICK_MODE_DEFAULTS.rpm} RPM</span>
            <span className={styles.tag}>{QUICK_MODE_DEFAULTS.batchSize} subs/batch</span>
            <span className={styles.tag}>{QUICK_MODE_DEFAULTS.concurrency} concurrent</span>
          </div>
          {keyCount > 1 && (
            <p className={styles.keyInfo}>
              Using {keyCount} API keys (faster! ⚡)
            </p>
          )}
        </button>

        {/* Advanced Mode */}
        <button
          className={`${styles.card} ${mode === 'advanced' ? styles.selected : ''}`}
          onClick={() => setMode('advanced')}
          id="translation-mode-advanced"
        >
          <div className={styles.cardHeader}>
            <span className={styles.cardIcon}>⚙️</span>
            <h4 className={styles.cardTitle}>Advanced Mode</h4>
            {mode === 'advanced' && <span className="badge badge-success">Selected</span>}
          </div>
          <p className={styles.cardDesc}>
            Full control over model, speed, and concurrency
          </p>
        </button>
      </div>

      {/* Advanced Settings Panel */}
      {mode === 'advanced' && (
        <div className={`${styles.advancedPanel} animate-fade-in`}>
          {/* Model */}
          <div className={styles.field}>
            <label className="label">Model</label>
            <select
              value={advModel}
              onChange={e => setAdvModel(e.target.value)}
              className="input"
              id="select-model"
            >
              {models.map(m => (
                <option key={m.id} value={m.id}>
                  {m.providerName} — {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* RPM */}
          <div className={styles.field}>
            <label className="label">
              RPM (per key) — <strong>{advRpm}</strong>
            </label>
            <input
              type="range"
              min={ADVANCED_MODE_LIMITS.rpm.min}
              max={ADVANCED_MODE_LIMITS.rpm.max}
              value={advRpm}
              onChange={e => setAdvRpm(parseInt(e.target.value))}
              className={styles.slider}
              id="slider-rpm"
            />
            <div className={styles.rangeLabels}>
              <span>{ADVANCED_MODE_LIMITS.rpm.min}</span>
              <span>{ADVANCED_MODE_LIMITS.rpm.max} requests/min</span>
            </div>
          </div>

          {/* Batch Size */}
          <div className={styles.field}>
            <label className="label">
              Batch Size — <strong>{advBatch}</strong> subtitles/request
            </label>
            <input
              type="range"
              min={ADVANCED_MODE_LIMITS.batchSize.min}
              max={ADVANCED_MODE_LIMITS.batchSize.max}
              value={advBatch}
              onChange={e => setAdvBatch(parseInt(e.target.value))}
              className={styles.slider}
              id="slider-batch-size"
            />
            <div className={styles.rangeLabels}>
              <span>{ADVANCED_MODE_LIMITS.batchSize.min}</span>
              <span>{ADVANCED_MODE_LIMITS.batchSize.max}</span>
            </div>
          </div>

          {/* Concurrency */}
          <div className={styles.field}>
            <label className="label">
              Concurrency — <strong>{advConcurrency}</strong> parallel requests
            </label>
            <input
              type="range"
              min={ADVANCED_MODE_LIMITS.concurrency.min}
              max={ADVANCED_MODE_LIMITS.concurrency.max}
              value={advConcurrency}
              onChange={e => setAdvConcurrency(parseInt(e.target.value))}
              className={styles.slider}
              id="slider-concurrency"
            />
            <div className={styles.rangeLabels}>
              <span>{ADVANCED_MODE_LIMITS.concurrency.min}</span>
              <span>{ADVANCED_MODE_LIMITS.concurrency.max}</span>
            </div>
          </div>

          {/* Key Strategy */}
          {keyCount > 1 && (
            <div className={styles.field}>
              <label className="label">Key Strategy ({keyCount} keys)</label>
              <div className={styles.strategyToggle}>
                <button
                  className={`${styles.strategyBtn} ${advKeyStrategy === KEY_STRATEGY.PARALLEL ? styles.strategyActive : ''}`}
                  onClick={() => setAdvKeyStrategy(KEY_STRATEGY.PARALLEL)}
                >
                  <span>⚡</span>
                  <div>
                    <strong>Parallel</strong>
                    <small>All keys at once — max speed</small>
                  </div>
                </button>
                <button
                  className={`${styles.strategyBtn} ${advKeyStrategy === KEY_STRATEGY.SEQUENTIAL ? styles.strategyActive : ''}`}
                  onClick={() => setAdvKeyStrategy(KEY_STRATEGY.SEQUENTIAL)}
                >
                  <span>🔄</span>
                  <div>
                    <strong>Sequential</strong>
                    <small>One at a time — endurance</small>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Strip Styles Option */}
          <div className={styles.field}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={advStripStyles}
                onChange={e => setAdvStripStyles(e.target.checked)}
                id="checkbox-strip-styles"
              />
              <span className={styles.checkboxText}>
                <strong>🧹 Strip Formatting Tags</strong>
                <small>Remove styling tags (like &lt;i&gt;, &lt;b&gt;, &lt;u&gt;) before translation to ensure plain Myanmar output.</small>
              </span>
            </label>
          </div>
        </div>
      )}

      {/* API Key Warning */}
      {keyCount === 0 && (
        <div className={styles.warning}>
          <span>🔑</span>
          <p>No API keys configured. <button className={styles.linkBtn} onClick={() => dispatch({ type: 'TOGGLE_SETTINGS' })}>Add one in Settings</button> to start translating.</p>
        </div>
      )}

      {/* Start Button */}
      <button
        className="btn btn-primary btn-lg"
        onClick={handleStart}
        style={{ width: '100%', marginTop: '16px' }}
        disabled={keyCount === 0}
        id="btn-start-translation"
      >
        {keyCount === 0 ? '🔑 Add API Key First' : mode === 'quick' ? '⚡ Translate Now' : '🚀 Start Translation'}
      </button>
    </div>
  );
}
