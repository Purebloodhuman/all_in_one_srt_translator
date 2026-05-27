'use client';

import { useState, useCallback, useRef } from 'react';
import { useApp } from '@/context/AppContext';
import { useEditor } from '@/context/EditorContext';
import { useToast } from '@/components/Toast';
import { createTranslationProvider } from '@/utils/translationProvider';
import { downloadSRT } from '@/utils/fileUtils';
import { getTranslatedFilename } from '@/utils/fileUtils';
import FileTabs from './FileTabs';
import SubtitleBlock from './SubtitleBlock';
import TranslationModeSelector from './TranslationModeSelector';
import TranslationProgress from './TranslationProgress';
import ErrorBanner from './ErrorBanner';
import styles from './SRTEditor.module.css';

export default function SRTEditor() {
  const { state: appState, dispatch: appDispatch } = useApp();
  const { state: editorState, dispatch: editorDispatch, getActiveFile } = useEditor();
  const { addToast } = useToast();

  const [showModeSelector, setShowModeSelector] = useState(true);
  const [translating, setTranslating] = useState(false);
  const [progress, setProgress] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [keyStatus, setKeyStatus] = useState(null);
  const [error, setError] = useState(null);
  
  const abortRef = useRef(null);

  const activeFile = getActiveFile();

  const handleStartTranslation = useCallback(async () => {
    if (!activeFile) return;
    
    setShowModeSelector(false);
    setTranslating(true);
    setError(null);

    const abortController = new AbortController();
    abortRef.current = abortController;

    // Initialize block statuses to pending
    const statuses = {};
    activeFile.originalBlocks.forEach(b => { statuses[b.id] = 'pending'; });
    editorDispatch({
      type: 'SET_BLOCK_STATUSES_BULK',
      payload: { fileId: activeFile.id, statuses },
    });
    editorDispatch({
      type: 'SET_FILE_STATUS',
      payload: { fileId: activeFile.id, status: 'translating' },
    });

    const provider = createTranslationProvider({
      apiKeys: appState.apiKeys,
      model: appState.model,
      provider: appState.provider,
      batchSize: appState.batchSize,
      rpm: appState.rpm,
      concurrency: appState.concurrency,
      keyStrategy: appState.keyStrategy,
      signal: abortController.signal,
      
      onProgress: (p) => {
        setProgress(p);
        setStatusMessage(p.message || '');
        if (p.keyStatus) setKeyStatus(p.keyStatus);
      },
      
      onBatchComplete: ({ result, completedBlocks, totalBlocks }) => {
        // Apply translations as they come in
        const translations = new Map();
        result.forEach(item => translations.set(item.id, item.text));
        editorDispatch({
          type: 'APPLY_TRANSLATIONS',
          payload: { fileId: activeFile.id, translations },
        });

        addToast(
          `${completedBlocks}/${totalBlocks} blocks translated`,
          'success',
          3000
        );
      },

      onError: (err) => {
        setError(err);
        addToast(err.message, 'error', 6000);
        
        // Mark affected blocks as failed
        if (err.batchIndex !== undefined) {
          // We'd need to know which blocks — the provider tracks this internally
        }
      },

      onKeySwitch: (info) => {
        addToast(info.message, 'warning', 5000);
      },
    });

    try {
      const { results, failed, stats } = await provider.translateAll(activeFile.originalBlocks);
      
      editorDispatch({
        type: 'SET_FILE_STATUS',
        payload: { fileId: activeFile.id, status: failed.length > 0 ? 'error' : 'translated' },
      });

      if (failed.length > 0) {
        addToast(
          `Translation complete with ${failed.length} failed batches. You can retry them.`,
          'warning',
          8000
        );
      } else {
        addToast(
          `All ${stats.total} blocks translated in ${stats.elapsed}s! 🎉`,
          'success',
          6000
        );
      }
    } catch (err) {
      if (err.message !== 'Translation cancelled') {
        setError({
          type: err.type || 'UNKNOWN',
          message: err.message || 'Translation failed',
        });
      }
      editorDispatch({
        type: 'SET_FILE_STATUS',
        payload: { fileId: activeFile.id, status: 'error' },
      });
    } finally {
      setTranslating(false);
    }
  }, [activeFile, appState, editorDispatch, addToast]);

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    setTranslating(false);
    addToast('Translation cancelled', 'info');
  }, [addToast]);

  const handleRetryBlock = useCallback(async (blockId) => {
    // Re-translate a single block
    if (!activeFile) return;
    const block = activeFile.originalBlocks.find(b => b.id === blockId);
    if (!block) return;

    editorDispatch({
      type: 'SET_BLOCK_STATUS',
      payload: { fileId: activeFile.id, blockId, status: 'translating' },
    });

    try {
      const provider = createTranslationProvider({
        apiKeys: appState.apiKeys,
        model: appState.model,
        provider: appState.provider,
        batchSize: 1,
        rpm: appState.rpm,
        concurrency: 1,
        keyStrategy: appState.keyStrategy,
      });

      const { results } = await provider.translateSelected([block]);
      
      editorDispatch({
        type: 'APPLY_TRANSLATIONS',
        payload: { fileId: activeFile.id, translations: results },
      });
      
      addToast(`Block #${blockId} re-translated`, 'success');
    } catch (err) {
      editorDispatch({
        type: 'SET_BLOCK_STATUS',
        payload: { fileId: activeFile.id, blockId, status: 'failed' },
      });
      addToast(`Failed to re-translate block #${blockId}`, 'error');
    }
  }, [activeFile, appState, editorDispatch, addToast]);

  const handleRetranslateSelected = useCallback(async () => {
    if (!activeFile || activeFile.selectedBlocks.length === 0) return;
    
    const selectedBlockData = activeFile.originalBlocks.filter(
      b => activeFile.selectedBlocks.includes(b.id)
    );

    // Mark as translating
    const statuses = {};
    selectedBlockData.forEach(b => { statuses[b.id] = 'translating'; });
    editorDispatch({
      type: 'SET_BLOCK_STATUSES_BULK',
      payload: { fileId: activeFile.id, statuses },
    });

    setTranslating(true);

    try {
      const provider = createTranslationProvider({
        apiKeys: appState.apiKeys,
        model: appState.model,
        provider: appState.provider,
        batchSize: appState.batchSize,
        rpm: appState.rpm,
        concurrency: appState.concurrency,
        keyStrategy: appState.keyStrategy,
        onProgress: (p) => {
          setProgress(p);
          setStatusMessage(p.message || '');
        },
        onBatchComplete: ({ result }) => {
          const translations = new Map();
          result.forEach(item => translations.set(item.id, item.text));
          editorDispatch({
            type: 'APPLY_TRANSLATIONS',
            payload: { fileId: activeFile.id, translations },
          });
        },
      });

      const { results, failed } = await provider.translateSelected(selectedBlockData);
      
      addToast(
        `${results.size} of ${selectedBlockData.length} blocks re-translated`,
        failed.length > 0 ? 'warning' : 'success'
      );
    } catch (err) {
      addToast('Re-translation failed: ' + err.message, 'error');
    } finally {
      setTranslating(false);
      editorDispatch({
        type: 'DESELECT_ALL_BLOCKS',
        payload: { fileId: activeFile.id },
      });
    }
  }, [activeFile, appState, editorDispatch, addToast]);

  const handleDownload = useCallback(() => {
    if (!activeFile) return;
    const blocks = activeFile.translatedBlocks.length > 0
      ? activeFile.translatedBlocks
      : activeFile.originalBlocks;
    const filename = getTranslatedFilename(activeFile.filename);
    downloadSRT(filename, blocks);
    addToast(`Downloaded ${filename}`, 'success');
  }, [activeFile, addToast]);

  const handleAddBlock = useCallback(() => {
    if (!activeFile) return;
    const lastBlock = activeFile.originalBlocks[activeFile.originalBlocks.length - 1];
    editorDispatch({
      type: 'ADD_BLOCK',
      payload: { fileId: activeFile.id, afterBlockId: lastBlock?.id || 0 },
    });
  }, [activeFile, editorDispatch]);

  const handleDeleteSelected = useCallback(() => {
    if (!activeFile || activeFile.selectedBlocks.length === 0) return;
    editorDispatch({
      type: 'DELETE_BLOCKS',
      payload: { fileId: activeFile.id, blockIds: activeFile.selectedBlocks },
    });
  }, [activeFile, editorDispatch]);

  const handleSelectAll = useCallback(() => {
    if (!activeFile) return;
    const allSelected = activeFile.selectedBlocks.length === activeFile.originalBlocks.length;
    editorDispatch({
      type: allSelected ? 'DESELECT_ALL_BLOCKS' : 'SELECT_ALL_BLOCKS',
      payload: { fileId: activeFile.id },
    });
  }, [activeFile, editorDispatch]);

  if (!activeFile) return null;

  const hasTranslation = activeFile.translatedBlocks.length > 0;
  const selectedCount = activeFile.selectedBlocks.length;

  return (
    <div className={styles.container}>
      <FileTabs />

      {/* Error banner */}
      {error && (
        <div className={styles.errorArea}>
          <ErrorBanner
            error={error}
            onDismiss={() => setError(null)}
            onRetry={handleStartTranslation}
            onOpenSettings={() => appDispatch({ type: 'TOGGLE_SETTINGS' })}
            onChangeKey={() => appDispatch({ type: 'TOGGLE_SETTINGS' })}
          />
        </div>
      )}

      {/* Translation mode selector */}
      {showModeSelector && !translating && !hasTranslation && (
        <div className={styles.modeArea}>
          <TranslationModeSelector onStart={handleStartTranslation} />
        </div>
      )}

      {/* Translation progress */}
      {translating && (
        <div className={styles.progressArea}>
          <TranslationProgress
            progress={progress}
            keyStatus={keyStatus}
            statusMessage={statusMessage}
            onCancel={handleCancel}
          />
        </div>
      )}

      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <span className={styles.fileInfo}>
            {activeFile.filename} — {activeFile.originalBlocks.length} blocks
          </span>
          {hasTranslation && (
            <span className="badge badge-success">
              {activeFile.translationProgress.percentage}% translated
            </span>
          )}
        </div>

        <div className={styles.toolbarRight}>
          <button className="btn btn-ghost btn-sm" onClick={handleSelectAll}>
            {selectedCount === activeFile.originalBlocks.length ? '☐ Deselect All' : '☑ Select All'}
          </button>
          
          {selectedCount > 0 && (
            <>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleRetranslateSelected}
                disabled={translating || appState.apiKeys.length === 0}
              >
                ↻ Re-translate ({selectedCount})
              </button>
              <button
                className="btn btn-danger btn-sm"
                onClick={handleDeleteSelected}
              >
                🗑️ Delete ({selectedCount})
              </button>
            </>
          )}

          <button className="btn btn-ghost btn-sm" onClick={handleAddBlock}>
            + Add Block
          </button>

          {!showModeSelector && !translating && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setShowModeSelector(true)}
            >
              ⚡ Translate
            </button>
          )}

          {hasTranslation && (
            <button className="btn btn-success btn-sm" onClick={handleDownload}>
              📥 Download
            </button>
          )}
        </div>
      </div>

      {/* Column headers */}
      {hasTranslation && (
        <div className={styles.columnHeaders}>
          <span>English (Original)</span>
          <span>Myanmar (Translated)</span>
        </div>
      )}

      {/* Subtitle blocks */}
      <div className={styles.blockList}>
        {activeFile.originalBlocks.map(block => (
          <SubtitleBlock
            key={block.id}
            block={block}
            translatedBlock={activeFile.translatedBlocks.find(b => b.id === block.id)}
            fileId={activeFile.id}
            blockStatus={activeFile.blockStatuses[block.id]}
            isSelected={activeFile.selectedBlocks.includes(block.id)}
            onSelect={(id) => editorDispatch({
              type: 'TOGGLE_BLOCK_SELECTION',
              payload: { fileId: activeFile.id, blockId: id },
            })}
            onRetry={handleRetryBlock}
            showTranslation={hasTranslation}
          />
        ))}
      </div>
    </div>
  );
}
