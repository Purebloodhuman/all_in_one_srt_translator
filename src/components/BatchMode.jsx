'use client';

import { useState, useCallback, useRef } from 'react';
import { useApp } from '@/context/AppContext';
import { useEditor } from '@/context/EditorContext';
import { useToast } from '@/components/Toast';
import { createTranslationProvider } from '@/utils/translationProvider';
import { downloadZip, getTranslatedFilename } from '@/utils/fileUtils';
import TranslationModeSelector from './TranslationModeSelector';
import TranslationProgress from './TranslationProgress';
import ErrorBanner from './ErrorBanner';
import styles from './BatchMode.module.css';

export default function BatchMode() {
  const { state: appState, dispatch: appDispatch } = useApp();
  const { state: editorState, dispatch: editorDispatch } = useEditor();
  const { addToast } = useToast();

  const [showModeSelector, setShowModeSelector] = useState(true);
  const [translating, setTranslating] = useState(false);
  const [currentFileIdx, setCurrentFileIdx] = useState(-1);
  const [progress, setProgress] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [keyStatus, setKeyStatus] = useState(null);
  const [error, setError] = useState(null);
  const [completedFiles, setCompletedFiles] = useState(new Set());
  const [failedFiles, setFailedFiles] = useState(new Set());
  
  const abortRef = useRef(null);

  const handleTranslateAll = useCallback(async () => {
    setShowModeSelector(false);
    setTranslating(true);
    setError(null);
    setCompletedFiles(new Set());
    setFailedFiles(new Set());

    const abortController = new AbortController();
    abortRef.current = abortController;

    for (let i = 0; i < editorState.files.length; i++) {
      if (abortController.signal.aborted) break;

      const file = editorState.files[i];
      setCurrentFileIdx(i);

      editorDispatch({
        type: 'SET_FILE_STATUS',
        payload: { fileId: file.id, status: 'translating' },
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
          setProgress({
            ...p,
            fileIndex: i,
            fileCount: editorState.files.length,
            filename: file.filename,
          });
          setStatusMessage(p.message || '');
          if (p.keyStatus) setKeyStatus(p.keyStatus);
        },

        onBatchComplete: ({ result }) => {
          const translations = new Map();
          result.forEach(item => translations.set(item.id, item.text));
          editorDispatch({
            type: 'APPLY_TRANSLATIONS',
            payload: { fileId: file.id, translations },
          });
        },

        onError: (err) => {
          setError(err);
          addToast(`${file.filename}: ${err.message}`, 'error', 6000);
        },

        onKeySwitch: (info) => {
          addToast(info.message, 'warning', 5000);
        },
      });

      try {
        const blocksToTranslate = appState.stripStyles
          ? file.originalBlocks.map(b => ({
              ...b,
              text: b.text.replace(/<\/?[a-zA-Z][^>]*>/g, '')
            }))
          : file.originalBlocks;
        const { results, failed, stats } = await provider.translateAll(blocksToTranslate);

        const status = failed.length > 0 ? 'error' : 'translated';
        editorDispatch({
          type: 'SET_FILE_STATUS',
          payload: { fileId: file.id, status },
        });

        if (failed.length > 0) {
          setFailedFiles(prev => new Set([...prev, file.id]));
          addToast(
            `${file.filename}: ${results.size}/${stats.total} blocks translated (${failed.length} batches failed)`,
            'warning'
          );
        } else {
          setCompletedFiles(prev => new Set([...prev, file.id]));
          addToast(`${file.filename}: Complete! ✓`, 'success');
        }
      } catch (err) {
        if (err.message === 'Translation cancelled') break;
        
        editorDispatch({
          type: 'SET_FILE_STATUS',
          payload: { fileId: file.id, status: 'error' },
        });
        setFailedFiles(prev => new Set([...prev, file.id]));
        setError({
          type: err.type || 'UNKNOWN',
          message: `${file.filename}: ${err.message}`,
        });
      }
    }

    setTranslating(false);
    setCurrentFileIdx(-1);
  }, [editorState.files, appState, editorDispatch, addToast]);

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    setTranslating(false);
    addToast('Batch translation cancelled', 'info');
  }, [addToast]);

  const handleDownloadAll = useCallback(async () => {
    const filesToDownload = editorState.files
      .filter(f => f.translatedBlocks.length > 0)
      .map(f => ({
        filename: getTranslatedFilename(f.filename),
        blocks: f.translatedBlocks,
      }));

    if (filesToDownload.length === 0) {
      addToast('No translated files to download', 'warning');
      return;
    }

    await downloadZip(filesToDownload);
    addToast(`Downloaded ${filesToDownload.length} file(s) as ZIP`, 'success');
  }, [editorState.files, addToast]);

  const allDone = editorState.files.every(
    f => f.status === 'translated' || f.status === 'error'
  );
  const hasTranslated = editorState.files.some(f => f.translatedBlocks.length > 0);

  return (
    <div className={styles.container}>
      {/* Error banner */}
      {error && (
        <ErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          onRetry={handleTranslateAll}
          onOpenSettings={() => appDispatch({ type: 'TOGGLE_SETTINGS' })}
          onChangeKey={() => appDispatch({ type: 'TOGGLE_SETTINGS' })}
        />
      )}

      {/* Mode selector */}
      {showModeSelector && !translating && (
        <TranslationModeSelector onStart={handleTranslateAll} />
      )}

      {/* Overall progress */}
      {translating && (
        <TranslationProgress
          progress={progress}
          keyStatus={keyStatus}
          statusMessage={
            progress?.filename
              ? `[${(progress.fileIndex || 0) + 1}/${progress.fileCount}] ${progress.filename} — ${statusMessage}`
              : statusMessage
          }
          onCancel={handleCancel}
        />
      )}

      {/* File list */}
      <div className={styles.fileList}>
        <h3 className={styles.listTitle}>
          Files ({editorState.files.length})
        </h3>
        {editorState.files.map((file, idx) => (
          <div key={file.id} className={`${styles.fileItem} ${styles[file.status] || ''}`}>
            <div className={styles.fileIcon}>
              {file.status === 'uploaded' && '📄'}
              {file.status === 'translating' && (
                <div className="spinner spinner-sm" />
              )}
              {file.status === 'translated' && '✅'}
              {file.status === 'error' && '⚠️'}
            </div>
            <div className={styles.fileInfo}>
              <span className={styles.fileName}>{file.filename}</span>
              <span className={styles.fileBlocks}>
                {file.originalBlocks.length} blocks
                {file.translationProgress.percentage > 0 &&
                  ` · ${file.translationProgress.percentage}% done`
                }
              </span>
            </div>
            <div className={styles.fileStatus}>
              {file.status === 'translating' && (
                <div className={styles.miniProgress}>
                  <div
                    className={styles.miniProgressFill}
                    style={{ width: `${file.translationProgress.percentage}%` }}
                  />
                </div>
              )}
              {file.status === 'translated' && (
                <span className="badge badge-success">Done</span>
              )}
              {file.status === 'error' && (
                <span className="badge badge-error">Error</span>
              )}
              {file.status === 'uploaded' && (
                <span className="badge badge-neutral">Queued</span>
              )}
            </div>
            {!translating && (
              <button
                type="button"
                className={styles.removeFileBtn}
                onClick={() => editorDispatch({ type: 'REMOVE_FILE', payload: file.id })}
                title={`Remove ${file.filename}`}
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Action buttons */}
      <div className={styles.actions}>
        {!translating && !showModeSelector && !allDone && (
          <button
            className="btn btn-primary btn-lg"
            onClick={() => setShowModeSelector(true)}
            style={{ flex: 1 }}
          >
            ⚡ Translate All
          </button>
        )}
        
        {hasTranslated && (
          <button
            className="btn btn-success btn-lg"
            onClick={handleDownloadAll}
            style={{ flex: 1 }}
            id="btn-download-zip"
          >
            📥 Download ZIP
          </button>
        )}
      </div>
    </div>
  );
}
