'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { useEditor } from '@/context/EditorContext';
import { useToast } from '@/components/Toast';
import { createTranslationProvider } from '@/utils/translationProvider';
import { downloadSRT, getTranslatedFilename, getEditedFilename } from '@/utils/fileUtils';
import FileTabs from './FileTabs';
import SubtitleBlock from './SubtitleBlock';
import TranslationModeSelector from './TranslationModeSelector';
import TranslationProgress from './TranslationProgress';
import ErrorBanner from './ErrorBanner';
import VideoPlayer from './VideoPlayer';
import TimeShiftModal from './TimeShiftModal';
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
  const [showVideo, setShowVideo] = useState(false);
  const [videoLayout, setVideoLayout] = useState('side-by-side'); // 'side-by-side' | 'stacked'
  const [videoWidth, setVideoWidth] = useState(480);
  const [videoHeight, setVideoHeight] = useState(360);
  const [showShiftModal, setShowShiftModal] = useState(false);
  
  const abortRef = useRef(null);
  const workspaceRef = useRef(null);
  const isResizingRef = useRef(false);

  const handleMouseDown = useCallback((e) => {
    e.preventDefault();
    isResizingRef.current = true;
    document.body.style.cursor = videoLayout === 'side-by-side' ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';
    
    const handleMouseMove = (moveEvent) => {
      if (!isResizingRef.current || !workspaceRef.current) return;
      const workspaceRect = workspaceRef.current.getBoundingClientRect();
      
      if (videoLayout === 'side-by-side') {
        const newWidth = workspaceRect.right - moveEvent.clientX;
        const clampedWidth = Math.max(300, Math.min(newWidth, workspaceRect.width * 0.65));
        setVideoWidth(clampedWidth);
      } else {
        const newHeight = moveEvent.clientY - workspaceRect.top;
        const clampedHeight = Math.max(200, Math.min(newHeight, workspaceRect.height * 0.65));
        setVideoHeight(clampedHeight);
      }
    };
    
    const handleMouseUp = () => {
      isResizingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
    
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  }, [videoLayout]);

  const activeFile = getActiveFile();

  // Auto-enable video workspace when a video becomes available
  useEffect(() => {
    if (activeFile?.videoUrl) {
      setShowVideo(true);
    }
  }, [activeFile?.videoUrl]);

  // Temporarily disable auto-scroll when user is manually scrolling the subtitle block list
  useEffect(() => {
    const listEl = document.getElementById('subtitle-block-list');
    if (!listEl) return;

    let scrollTimeout = null;

    const handleScroll = () => {
      const now = Date.now();
      const lastProg = parseInt(listEl.getAttribute('data-last-programmatic') || '0');
      
      // If the scroll event occurred more than 150ms after the last programmatic scroll,
      // it was initiated manually by the user.
      if (now - lastProg > 150) {
        listEl.setAttribute('data-user-scrolling', 'true');
        
        // Reset/extend the 3-second suspension of auto-scrolling
        if (scrollTimeout) clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
          listEl.removeAttribute('data-user-scrolling');
        }, 3000);
      }
    };

    listEl.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      listEl.removeEventListener('scroll', handleScroll);
      if (scrollTimeout) clearTimeout(scrollTimeout);
    };
  }, [activeFile?.id]);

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
      const blocksToTranslate = appState.stripStyles
        ? activeFile.originalBlocks.map(b => ({
            ...b,
            text: b.text.replace(/<\/?[a-zA-Z][^>]*>/g, '')
          }))
        : activeFile.originalBlocks;
      const { results, failed, stats } = await provider.translateAll(blocksToTranslate);
      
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

      const blockToTranslate = appState.stripStyles
        ? { ...block, text: block.text.replace(/<\/?[a-zA-Z][^>]*>/g, '') }
        : block;
      const { results } = await provider.translateSelected([blockToTranslate]);
      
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
    ).map(b => appState.stripStyles
      ? { ...b, text: b.text.replace(/<\/?[a-zA-Z][^>]*>/g, '') }
      : b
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
    const isEditorMode = appState.appMode === 'editor';
    const blocks = !isEditorMode && activeFile.translatedBlocks.length > 0
      ? activeFile.translatedBlocks
      : activeFile.originalBlocks;
    const filename = isEditorMode
      ? getEditedFilename(activeFile.filename)
      : getTranslatedFilename(activeFile.filename);
    downloadSRT(filename, blocks);
    addToast(`Downloaded ${filename}`, 'success');
  }, [activeFile, appState.appMode, addToast]);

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

  const isEditorMode = appState.appMode === 'editor';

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
      {!isEditorMode && showModeSelector && !translating && !hasTranslation && (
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
              {!isEditorMode && (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={handleRetranslateSelected}
                  disabled={translating || appState.apiKeys.length === 0}
                >
                  ↻ Re-translate ({selectedCount})
                </button>
              )}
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

          <button className="btn btn-ghost btn-sm" onClick={() => setShowShiftModal(true)}>
            ⏱️ Shift Times
          </button>

          {!isEditorMode && !showModeSelector && !translating && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setShowModeSelector(true)}
            >
              ⚡ Translate
            </button>
          )}

          {showVideo && (
            <div className={styles.layoutGroup}>
              <button
                type="button"
                className={`btn btn-sm ${videoLayout === 'side-by-side' ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setVideoLayout('side-by-side')}
                title="Side-by-Side Split View"
              >
                ◫ Split
              </button>
              <button
                type="button"
                className={`btn btn-sm ${videoLayout === 'stacked' ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setVideoLayout('stacked')}
                title="Stacked Layout (Video on Top)"
              >
                ◪ Stacked
              </button>
            </div>
          )}

          <button
            className={`btn btn-sm ${showVideo ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setShowVideo(!showVideo)}
            title="Toggle Movie Video Preview"
          >
            🎬 Video {showVideo ? 'On' : 'Off'}
          </button>

          {(hasTranslation || isEditorMode) && (
            <button className="btn btn-success btn-sm" onClick={handleDownload}>
              📥 Download
            </button>
          )}
        </div>
      </div>

      {/* Workspace panel split */}
      <div 
        ref={workspaceRef} 
        className={styles.workspace}
        style={{ flexDirection: videoLayout === 'stacked' ? 'column' : 'row' }}
      >
        {videoLayout === 'stacked' && showVideo && (
          <>
            <div className={styles.videoPaneStacked} style={{ height: `${videoHeight}px` }}>
              <VideoPlayer />
            </div>
            <div className={styles.resizerHorizontal} onMouseDown={handleMouseDown} />
          </>
        )}

        <div className={styles.editorPane}>
          {/* Column headers */}
          {isEditorMode ? (
            <div className={styles.columnHeadersSingle}>
              <span>Subtitles (Edited)</span>
            </div>
          ) : (
            hasTranslation && (
              <div className={styles.columnHeaders}>
                <span>English (Original)</span>
                <span>Myanmar (Translated)</span>
              </div>
            )
          )}

          {/* Subtitle blocks */}
          <div id="subtitle-block-list" className={styles.blockList}>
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

        {videoLayout === 'side-by-side' && showVideo && (
          <>
            <div className={styles.resizerVertical} onMouseDown={handleMouseDown} />
            <div className={styles.videoPane} style={{ width: `${videoWidth}px` }}>
              <VideoPlayer />
            </div>
          </>
        )}
      </div>

      {showShiftModal && (
        <TimeShiftModal
          fileId={activeFile.id}
          totalBlocks={activeFile.originalBlocks.length}
          onClose={() => setShowShiftModal(false)}
        />
      )}
    </div>
  );
}
