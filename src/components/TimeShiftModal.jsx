'use client';

import { useState, useCallback } from 'react';
import { useEditor } from '@/context/EditorContext';
import { useToast } from '@/components/Toast';
import styles from './TimeShiftModal.module.css';

export default function TimeShiftModal({ fileId, onClose, totalBlocks = 0 }) {
  const { dispatch } = useEditor();
  const { addToast } = useToast();

  const [offsetValue, setOffsetValue] = useState('1.00'); // default shift 1 second
  const [direction, setDirection] = useState('plus'); // 'plus' | 'minus'
  const [rangeType, setRangeType] = useState('all'); // 'all' | 'range' | 'from'
  const [startId, setStartId] = useState('1');
  const [endId, setEndId] = useState(totalBlocks.toString());

  const handleQuickShift = (seconds) => {
    setOffsetValue(Math.abs(seconds).toFixed(2));
    setDirection(seconds >= 0 ? 'plus' : 'minus');
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const parsedVal = parseFloat(offsetValue);
    if (isNaN(parsedVal) || parsedVal <= 0) {
      addToast('Please enter a valid shift duration greater than 0.', 'warning');
      return;
    }

    const offsetMs = (direction === 'plus' ? 1 : -1) * parsedVal * 1000;
    
    // Parse range params
    const sId = parseInt(startId);
    const eId = parseInt(endId);

    if ((rangeType === 'range' || rangeType === 'from') && (isNaN(sId) || sId < 1)) {
      addToast('Please enter a valid starting block ID.', 'warning');
      return;
    }

    if (rangeType === 'range' && (isNaN(eId) || eId < sId)) {
      addToast('End block ID must be greater than or equal to Start block ID.', 'warning');
      return;
    }

    dispatch({
      type: 'SHIFT_TIMESTAMPS',
      payload: {
        fileId,
        offsetMs,
        rangeType,
        startId: sId,
        endId: eId,
      },
    });

    const shiftDirectionStr = direction === 'plus' ? '+' : '-';
    addToast(
      `Shifted timestamps by ${shiftDirectionStr}${parsedVal.toFixed(2)}s successfully ✓`,
      'success'
    );
    
    onClose();
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3 className={styles.title}>
            ⏱️ Shift Subtitle Timestamps
          </h3>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close modal">
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={styles.content}>
            
            {/* Shift Amount & Direction */}
            <div className={styles.formGroup}>
              <label className={styles.label}>Shift Duration</label>
              <div className={styles.offsetInputRow}>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className={styles.inputNumber}
                  value={offsetValue}
                  onChange={(e) => setOffsetValue(e.target.value)}
                  placeholder="0.00"
                  required
                />
                
                <div className={styles.directionToggle}>
                  <button
                    type="button"
                    className={`${styles.dirBtn} ${direction === 'plus' ? styles.dirBtnActivePlus : ''}`}
                    onClick={() => setDirection('plus')}
                    title="Delay subtitle timing (shift forward)"
                  >
                    + Delay
                  </button>
                  <button
                    type="button"
                    className={`${styles.dirBtn} ${direction === 'minus' ? styles.dirBtnActiveMinus : ''}`}
                    onClick={() => setDirection('minus')}
                    title="Speed up subtitle timing (shift backward)"
                  >
                    - Advance
                  </button>
                </div>
              </div>
              
              {/* Quick Shift buttons */}
              <div className={styles.quickShifts}>
                <button type="button" className={styles.quickBtn} onClick={() => handleQuickShift(0.5)}>+0.5s</button>
                <button type="button" className={styles.quickBtn} onClick={() => handleQuickShift(1.0)}>+1.0s</button>
                <button type="button" className={styles.quickBtn} onClick={() => handleQuickShift(2.0)}>+2.0s</button>
                <button type="button" className={styles.quickBtn} onClick={() => handleQuickShift(-0.5)}>-0.5s</button>
                <button type="button" className={styles.quickBtn} onClick={() => handleQuickShift(-1.0)}>-1.0s</button>
                <button type="button" className={styles.quickBtn} onClick={() => handleQuickShift(-2.0)}>-2.0s</button>
              </div>
            </div>

            {/* Range selection */}
            <div className={styles.formGroup}>
              <label className={styles.label}>Shift Range</label>
              <div className={styles.rangeSelect}>
                
                {/* All */}
                <label className={`${styles.radioOption} ${rangeType === 'all' ? styles.radioOptionSelected : ''}`}>
                  <input
                    type="radio"
                    name="rangeType"
                    checked={rangeType === 'all'}
                    onChange={() => setRangeType('all')}
                  />
                  All subtitle blocks ({totalBlocks} total)
                </label>

                {/* Range */}
                <label className={`${styles.radioOption} ${rangeType === 'range' ? styles.radioOptionSelected : ''}`}>
                  <input
                    type="radio"
                    name="rangeType"
                    checked={rangeType === 'range'}
                    onChange={() => setRangeType('range')}
                  />
                  From a specific range of blocks
                </label>

                {rangeType === 'range' && (
                  <div className={styles.rangeInputs}>
                    <div className={styles.smallInputWrapper}>
                      <span className={styles.label}>From ID:</span>
                      <input
                        type="number"
                        min="1"
                        max={totalBlocks}
                        className={styles.inputSmall}
                        value={startId}
                        onChange={(e) => setStartId(e.target.value)}
                        required
                      />
                    </div>
                    <div className={styles.smallInputWrapper}>
                      <span className={styles.label}>To ID:</span>
                      <input
                        type="number"
                        min="1"
                        max={totalBlocks}
                        className={styles.inputSmall}
                        value={endId}
                        onChange={(e) => setEndId(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                )}

                {/* From Specific to End */}
                <label className={`${styles.radioOption} ${rangeType === 'from' ? styles.radioOptionSelected : ''}`}>
                  <input
                    type="radio"
                    name="rangeType"
                    checked={rangeType === 'from'}
                    onChange={() => setRangeType('from')}
                  />
                  From a specific block to the end of file
                </label>

                {rangeType === 'from' && (
                  <div className={styles.rangeInputs}>
                    <div className={styles.smallInputWrapper}>
                      <span className={styles.label}>From ID:</span>
                      <input
                        type="number"
                        min="1"
                        max={totalBlocks}
                        className={styles.inputSmall}
                        value={startId}
                        onChange={(e) => setStartId(e.target.value)}
                        required
                      />
                    </div>
                    <span className={styles.helperText}>until block #{totalBlocks}</span>
                  </div>
                )}

              </div>
            </div>

          </div>

          <div className={styles.footer}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Apply Time Shift
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
