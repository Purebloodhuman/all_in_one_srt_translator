'use client';

import { useApp } from '@/context/AppContext';
import { useEditor } from '@/context/EditorContext';
import { ToastProvider } from '@/components/Toast';
import Header from '@/components/Header';
import SettingsModal from '@/components/SettingsModal';
import ModeSelector from '@/components/ModeSelector';
import FileUploader from '@/components/FileUploader';
import SRTEditor from '@/components/SRTEditor';
import BatchMode from '@/components/BatchMode';

export default function Home() {
  const { state: appState } = useApp();
  const { state: editorState } = useEditor();

  return (
    <ToastProvider>
      <Header />
      <SettingsModal />

      <main style={{ minHeight: 'calc(100vh - var(--header-height))', display: 'flex', flexDirection: 'column' }}>
        {!appState.initialized ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, minHeight: '50vh' }}>
            <div className="spinner" />
          </div>
        ) : (
          <>
            {/* Landing - Mode Selection */}
        {!appState.appMode && <ModeSelector />}

        {/* Review Mode */}
        {appState.appMode === 'review' && (
          <>
            {editorState.files.length === 0 ? (
              <div style={{ maxWidth: '700px', margin: '0 auto', padding: '48px 24px' }} className="animate-fade-in">
                <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                  <h2 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '8px' }}>📝 Review Mode</h2>
                  <p className="text-muted">Upload SRT files to translate, review, and edit side by side</p>
                </div>
                <FileUploader />
              </div>
            ) : (
              <SRTEditor />
            )}
          </>
        )}

        {/* Editor Mode (Standalone SRT Editor) */}
        {appState.appMode === 'editor' && (
          <>
            {editorState.files.length === 0 ? (
              <div style={{ maxWidth: '700px', margin: '0 auto', padding: '48px 24px' }} className="animate-fade-in">
                <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                  <h2 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '8px' }}>🎬 Editor Mode</h2>
                  <p className="text-muted">Edit SRT subtitle files and preview changes in real-time</p>
                </div>
                <FileUploader />
              </div>
            ) : (
              <SRTEditor />
            )}
          </>
        )}

        {/* Batch Mode */}
        {appState.appMode === 'batch' && (
          <>
            {editorState.files.length === 0 ? (
              <div style={{ maxWidth: '700px', margin: '0 auto', padding: '48px 24px' }} className="animate-fade-in">
                <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                  <h2 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '8px' }}>⚡ Batch Mode</h2>
                  <p className="text-muted">Upload SRT files for quick translation &amp; download</p>
                </div>
                <FileUploader />
              </div>
            ) : (
              <BatchMode />
            )}
          </>
        )}
      </>
    )}
  </main>
    </ToastProvider>
  );
}
