'use client';

import { useState, useCallback } from 'react';
import { useEditor } from '@/context/EditorContext';
import { msToTime, timeToMs } from '@/utils/srtParser';
import styles from './SubtitleBlock.module.css';

export default function SubtitleBlock({ 
  block, 
  translatedBlock, 
  fileId, 
  blockStatus,
  isSelected,
  onSelect,
  onRetry,
  showTranslation = false 
}) {
  const { dispatch } = useEditor();
  const [editingField, setEditingField] = useState(null);

  const handleTextChange = useCallback((value, isTranslated = false) => {
    dispatch({
      type: isTranslated ? 'UPDATE_TRANSLATED_BLOCK' : 'UPDATE_ORIGINAL_BLOCK',
      payload: { fileId, blockId: block.id, changes: { text: value } },
    });
  }, [dispatch, fileId, block.id]);

  const handleTimeChange = useCallback((field, value) => {
    const ms = timeToMs(value);
    dispatch({
      type: 'UPDATE_ORIGINAL_BLOCK',
      payload: {
        fileId,
        blockId: block.id,
        changes: {
          [field]: value,
          [field === 'startTime' ? 'startMs' : 'endMs']: ms,
        },
      },
    });
    // Also update translated block times if exists
    if (translatedBlock) {
      dispatch({
        type: 'UPDATE_TRANSLATED_BLOCK',
        payload: {
          fileId,
          blockId: block.id,
          changes: {
            [field]: value,
            [field === 'startTime' ? 'startMs' : 'endMs']: ms,
          },
        },
      });
    }
  }, [dispatch, fileId, block.id, translatedBlock]);

  const statusClass = blockStatus ? styles[blockStatus] : '';

  return (
    <div
      id={`block-${block.id}`}
      data-block-id={block.id}
      className={`${styles.block} ${statusClass} ${isSelected ? styles.selected : ''}`}
    >
      {/* Selection + ID */}
      <div className={styles.blockHeader}>
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onSelect?.(block.id)}
          />
          <span className={styles.checkboxCustom} />
        </label>
        <span className={styles.blockId}>#{block.id}</span>
        
        <button
          type="button"
          className={styles.playBtn}
          title="Play this subtitle segment"
          onClick={() => dispatch({ type: 'TRIGGER_SEEK', payload: { timeMs: block.startMs } })}
        >
          ▶
        </button>
        
        {/* Block status indicators */}
        {blockStatus === 'translating' && <div className="spinner spinner-sm" />}
        {blockStatus === 'translated' && <span className={styles.statusIcon}>✅</span>}
        {blockStatus === 'failed' && (
          <button className="btn btn-danger btn-sm" onClick={() => onRetry?.(block.id)}>
            ↻ Retry
          </button>
        )}
        {blockStatus === 'skipped' && (
          <button className="btn btn-ghost btn-sm" onClick={() => onRetry?.(block.id)} style={{ color: 'var(--warning)' }}>
            ↻ Retry
          </button>
        )}

        {/* Timestamp */}
        <div className={styles.timestamps}>
          <input
            className={styles.timeInput}
            value={block.startTime}
            onChange={e => handleTimeChange('startTime', e.target.value)}
            spellCheck={false}
          />
          <span className={styles.arrow}>→</span>
          <input
            className={styles.timeInput}
            value={block.endTime}
            onChange={e => handleTimeChange('endTime', e.target.value)}
            spellCheck={false}
          />
        </div>
      </div>

      {/* Text content */}
      <div className={styles.textRow}>
        {/* English column */}
        <div className={styles.textCol}>
          <textarea
            className={styles.textarea}
            value={block.text}
            onChange={e => handleTextChange(e.target.value, false)}
            rows={Math.max(2, block.text.split('\n').length)}
            placeholder="English text..."
            spellCheck={false}
          />
        </div>

        {/* Myanmar column */}
        {showTranslation && (
          <div className={styles.textCol}>
            {blockStatus === 'pending' || blockStatus === 'translating' ? (
              <div className={styles.skeletonText}>
                <div className="skeleton" style={{ height: '14px', width: '85%' }} />
                <div className="skeleton" style={{ height: '14px', width: '60%', marginTop: '6px' }} />
              </div>
            ) : (
              <textarea
                className={`${styles.textarea} myanmar-text`}
                value={translatedBlock?.text || ''}
                onChange={e => handleTextChange(e.target.value, true)}
                rows={Math.max(2, (translatedBlock?.text || '').split('\n').length)}
                placeholder="Myanmar translation..."
                spellCheck={false}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
