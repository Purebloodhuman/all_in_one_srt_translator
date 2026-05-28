'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useEditor } from '@/context/EditorContext';
import { useToast } from '@/components/Toast';
import styles from './VideoPlayer.module.css';

// SVG Icons
const PlayIcon = () => (
  <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
);
const PauseIcon = () => (
  <svg viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
);
const CloseIcon = () => (
  <svg viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
);
const UploadIcon = () => (
  <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
  </svg>
);

const SkipBackIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <text x="12" y="15" fontSize="8" fontFamily="system-ui" fontWeight="bold" textAnchor="middle" fill="currentColor" stroke="none">5</text>
  </svg>
);

const SkipForwardIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
    <path d="M21 3v5h-5" />
    <text x="12" y="15" fontSize="8" fontFamily="system-ui" fontWeight="bold" textAnchor="middle" fill="currentColor" stroke="none">5</text>
  </svg>
);

const renderSubtitleJSX = (text) => {
  if (!text) return null;
  const parts = text.split(/(<\/?[iIbBuU]>)/g);
  let isItalic = false;
  let isBold = false;
  let isUnderline = false;
  
  return parts.map((part, index) => {
    const tag = part.toLowerCase();
    if (tag === '<i>') { isItalic = true; return null; }
    if (tag === '</i>') { isItalic = false; return null; }
    if (tag === '<b>') { isBold = true; return null; }
    if (tag === '</b>') { isBold = false; return null; }
    if (tag === '<u>') { isUnderline = true; return null; }
    if (tag === '</u>') { isUnderline = false; return null; }
    
    let element = <span key={index}>{part}</span>;
    if (isItalic) element = <i key={index}>{element}</i>;
    if (isBold) element = <strong key={index}>{element}</strong>;
    if (isUnderline) element = <u key={index}>{element}</u>;
    return element;
  }).filter(Boolean);
};

export default function VideoPlayer() {
  const { state: editorState, dispatch: editorDispatch, getActiveFile } = useEditor();
  const { addToast } = useToast();
  const activeFile = getActiveFile();

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [subtitleMode, setSubtitleMode] = useState('dual'); // 'dual' | 'english' | 'myanmar' | 'none'
  const [isDragOver, setIsDragOver] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(false);

  const videoRef = useRef(null);
  const timelineRef = useRef(null);
  const lastActiveBlockIdRef = useRef(null);
  const hideControlsTimeoutRef = useRef(null);
  const targetTimeRef = useRef(0);
  const lastSeekTimeRef = useRef(0);
  const loadedUrlRef = useRef(null);

  // Sync seek triggers from the editor
  const lastSeekTimestampRef = useRef(0);
  useEffect(() => {
    if (editorState.seekTrigger && editorState.seekTrigger.timestamp !== lastSeekTimestampRef.current) {
      lastSeekTimestampRef.current = editorState.seekTrigger.timestamp;
      if (videoRef.current) {
        const timeSecs = editorState.seekTrigger.timeMs / 1000;
        if (!isNaN(timeSecs) && isFinite(timeSecs)) {
          videoRef.current.currentTime = timeSecs;
          targetTimeRef.current = timeSecs;
          lastSeekTimeRef.current = Date.now();
          videoRef.current.play().catch(() => {});
        }
      }
    }
  }, [editorState.seekTrigger]);

  // Safety effect to load video URL to avoid browser reloads during React renders
  useEffect(() => {
    if (videoRef.current) {
      if (activeFile?.videoUrl) {
        if (loadedUrlRef.current !== activeFile.videoUrl) {
          loadedUrlRef.current = activeFile.videoUrl;
          videoRef.current.src = activeFile.videoUrl;
          videoRef.current.load();
          setIsPlaying(false);
          setCurrentTimeMs(0);
          setDurationMs(0);
          lastActiveBlockIdRef.current = null;
        }
      } else {
        loadedUrlRef.current = null;
        videoRef.current.removeAttribute('src');
        videoRef.current.load();
      }
    }
  }, [activeFile?.videoUrl]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (hideControlsTimeoutRef.current) {
        clearTimeout(hideControlsTimeoutRef.current);
      }
    };
  }, []);

  // Sync highlighting of subtitle blocks in the editor list
  const syncEditorHighlight = useCallback((timeMs) => {
    if (!activeFile) return;
    const active = activeFile.originalBlocks.find(
      b => timeMs >= b.startMs && timeMs <= b.endMs
    );

    if (active) {
      if (lastActiveBlockIdRef.current !== active.id) {
        lastActiveBlockIdRef.current = active.id;

        // Clear playing highlights
        document.querySelectorAll('[data-playing]').forEach(el => {
          el.removeAttribute('data-playing');
          el.classList.remove('playing-subtitle');
        });

        // Highlight active block and scroll into view smoothly
        const activeEl = document.getElementById(`block-${active.id}`);
        if (activeEl) {
          activeEl.setAttribute('data-playing', 'true');
          activeEl.classList.add('playing-subtitle');

          const listEl = document.getElementById('subtitle-block-list');
          const isUserScrolling = listEl && listEl.getAttribute('data-user-scrolling') === 'true';
          if (!isUserScrolling) {
            if (listEl) {
              listEl.setAttribute('data-last-programmatic', Date.now().toString());
            }
            activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
      }
    } else {
      if (lastActiveBlockIdRef.current !== null) {
        lastActiveBlockIdRef.current = null;
        document.querySelectorAll('[data-playing]').forEach(el => {
          el.removeAttribute('data-playing');
          el.classList.remove('playing-subtitle');
        });
      }
    }
  }, [activeFile]);

  // Handle movie file selection
  const handleVideoFile = useCallback((file) => {
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      addToast('Please select a valid video file.', 'error');
      return;
    }

    if (!activeFile) {
      addToast('Please upload or open an SRT file first.', 'warning');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    editorDispatch({
      type: 'SET_VIDEO_FILE',
      payload: {
        fileId: activeFile.id,
        videoUrl: objectUrl,
        videoName: file.name
      }
    });
    
    // Reset states
    setIsPlaying(false);
    setCurrentTimeMs(0);
    setDurationMs(0);
    lastActiveBlockIdRef.current = null;

    addToast(`Loaded movie: ${file.name}`, 'success');
  }, [activeFile, editorDispatch, addToast]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleVideoFile(files[0]);
    }
  }, [handleVideoFile]);

  // Video playback control handlers
  const handlePlayPause = useCallback(() => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().catch(e => {
        if (e.name !== 'AbortError') {
          addToast('Failed to start playback. Check file compatibility.', 'error');
        }
      });
    } else {
      videoRef.current.pause();
    }
  }, [addToast]);

  const handleSeekOffset = useCallback((offsetSecs) => {
    if (!videoRef.current) return;
    
    const now = Date.now();
    let duration = videoRef.current.duration;
    
    // Ensure duration is a valid, finite number
    if (isNaN(duration) || !isFinite(duration) || duration <= 0) {
      duration = 999999;
    }
    
    // Safety check on targetTimeRef.current
    let baseTime = targetTimeRef.current;
    if (
      now - lastSeekTimeRef.current > 500 || 
      isNaN(baseTime) || 
      !isFinite(baseTime)
    ) {
      baseTime = videoRef.current.currentTime;
    }
    
    // If baseTime is still invalid, default to 0
    if (isNaN(baseTime) || !isFinite(baseTime)) {
      baseTime = 0;
    }
    
    lastSeekTimeRef.current = now;
    
    // Clamp the target to leave a small margin at the end to prevent end-of-stream freeze
    const maxSeekableTime = Math.max(0, duration - 0.2);
    const newTime = Math.max(0, Math.min(maxSeekableTime, baseTime + offsetSecs));
    
    targetTimeRef.current = newTime;
    
    if (!isNaN(newTime) && isFinite(newTime)) {
      videoRef.current.currentTime = newTime;
      setCurrentTimeMs(newTime * 1000);
    }
  }, []);

  const handleSeekBackward = useCallback(() => {
    handleSeekOffset(-5);
  }, [handleSeekOffset]);

  const handleSeekForward = useCallback(() => {
    handleSeekOffset(5);
  }, [handleSeekOffset]);

  const handleTimeUpdate = useCallback(() => {
    if (!videoRef.current) return;
    const timeMs = Math.floor(videoRef.current.currentTime * 1000);
    setCurrentTimeMs(timeMs);
    syncEditorHighlight(timeMs);
  }, [syncEditorHighlight]);

  const handleLoadedMetadata = useCallback(() => {
    if (!videoRef.current) return;
    setDurationMs(Math.floor(videoRef.current.duration * 1000));
  }, []);

  const handleSpeedChange = useCallback((e) => {
    const rate = parseFloat(e.target.value);
    setPlaybackSpeed(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  }, []);

  // Keyboard shortcuts (Space to Play/Pause, Left/Right arrow keys to seek 5s)
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignore if typing in input/textarea
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
         activeEl.tagName === 'TEXTAREA' ||
         activeEl.isContentEditable)
      ) {
        return;
      }

      if (!videoRef.current || !activeFile?.videoUrl) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeekOffset(-5);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeekOffset(5);
      } else if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        handlePlayPause();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeFile?.videoUrl, handleSeekOffset, handlePlayPause]);

  const handleCloseVideo = useCallback(() => {
    if (!activeFile) return;
    
    // Clean up highlights
    document.querySelectorAll('[data-playing]').forEach(el => {
      el.removeAttribute('data-playing');
      el.classList.remove('playing-subtitle');
    });
    lastActiveBlockIdRef.current = null;

    editorDispatch({
      type: 'REMOVE_VIDEO_FILE',
      payload: { fileId: activeFile.id }
    });
    addToast('Video closed', 'info');
  }, [activeFile, editorDispatch, addToast]);

  // Seek timeline click handler
  // Seek timeline click handler
  const handleTimelineClick = useCallback((e) => {
    if (!videoRef.current || !timelineRef.current || durationMs === 0) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const percentage = Math.max(0, Math.min(1, clickX / width));
    
    const newTimeSec = percentage * (durationMs / 1000);
    if (!isNaN(newTimeSec) && isFinite(newTimeSec)) {
      videoRef.current.currentTime = newTimeSec;
      targetTimeRef.current = newTimeSec;
      lastSeekTimeRef.current = Date.now();
      setCurrentTimeMs(newTimeSec * 1000);
    }
  }, [durationMs]);

  // Show/Hide controls timer on mouse movement
  const handleMouseMove = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimeoutRef.current) {
      clearTimeout(hideControlsTimeoutRef.current);
    }
    hideControlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) {
        setControlsVisible(false);
      }
    }, 2500);
  }, [isPlaying]);

  // Time formatter helper
  const formatTime = (timeMs) => {
    const totalSecs = Math.floor(timeMs / 1000);
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    
    const parts = [
      hrs.toString().padStart(2, '0'),
      mins.toString().padStart(2, '0'),
      secs.toString().padStart(2, '0')
    ];
    
    return hrs > 0 ? parts.join(':') : parts.slice(1).join(':');
  };

  // Find active subtitle texts
  const activeBlock = activeFile?.originalBlocks?.find(
    b => currentTimeMs >= b.startMs && currentTimeMs <= b.endMs
  );
  
  const activeTranslatedBlock = activeBlock && activeFile?.translatedBlocks?.find(
    b => b.id === activeBlock.id
  );

  const hasEng = activeBlock?.text && (subtitleMode === 'dual' || subtitleMode === 'english');
  const hasMya = activeTranslatedBlock?.text && (subtitleMode === 'dual' || subtitleMode === 'myanmar');

  if (!activeFile) return null;

  return (
    <div className={styles.container}>
      {!activeFile.videoUrl ? (
        <div 
          className={`${styles.uploadZone} ${isDragOver ? styles.dragOver : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => document.getElementById('video-uploader-input').click()}
        >
          <input
            id="video-uploader-input"
            type="file"
            accept="video/*"
            className={styles.fileInput}
            onChange={(e) => handleVideoFile(e.target.files[0])}
          />
          <div className={styles.uploadIcon}>
            <UploadIcon />
          </div>
          <div className={styles.uploadText}>
            {activeFile.videoName ? (
              <>
                <div className={styles.uploadTitle}>Re-link video file to continue</div>
                <div className={styles.uploadSub}>
                  Please drag & drop or select: <strong style={{ color: 'var(--accent-primary, #6366f1)' }}>{activeFile.videoName}</strong>
                </div>
              </>
            ) : (
              <>
                <div className={styles.uploadTitle}>Select or Drag Video file here</div>
                <div className={styles.uploadSub}>Supports MP4, WebM (local client playback only)</div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div 
          className={styles.playerWrapper}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => isPlaying && setControlsVisible(false)}
        >
          {/* Header Bar */}
          <div className={styles.playerHeader}>
            <div className={styles.videoTitle} title={activeFile.videoName}>
              🎬 {activeFile.videoName}
            </div>
            <button className={styles.closeButton} onClick={handleCloseVideo} title="Close Video">
              <CloseIcon />
            </button>
          </div>

          <video
            ref={videoRef}
            className={styles.videoElement}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onClick={handlePlayPause}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
          />

          {/* Subtitles Render Overlay */}
          {(hasEng || hasMya) && (
            <div className={`${styles.subtitleOverlay} ${controlsVisible ? styles.controlsActive : ''}`}>
              {hasEng && (
                <div className={styles.subtitleText}>
                  {renderSubtitleJSX(activeBlock.text)}
                </div>
              )}
              {hasMya && (
                <div className={`${styles.subtitleText} ${styles.subtitleMyanmar}`}>
                  {renderSubtitleJSX(activeTranslatedBlock.text)}
                </div>
              )}
            </div>
          )}

          {/* Custom Controls Bar */}
          <div className={`${styles.controlsContainer} ${controlsVisible ? styles.controlsActive : ''}`}>
            
            {/* Timeline Progress */}
            <div 
              ref={timelineRef}
              className={styles.timelineWrapper}
              onClick={handleTimelineClick}
            >
              <div className={styles.timeline}>
                <div 
                  className={styles.timelineProgress} 
                  style={{ width: `${durationMs > 0 ? (currentTimeMs / durationMs) * 100 : 0}%` }}
                />
                <div 
                  className={styles.timelineHandle}
                  style={{ left: `${durationMs > 0 ? (currentTimeMs / durationMs) * 100 : 0}%` }}
                />
              </div>
            </div>

            {/* Buttons & Selections Row */}
            <div className={styles.controlsRow}>
              <div className={styles.controlsLeft}>
                <button className={styles.controlBtn} onClick={handleSeekBackward} title="Skip backward 5s (←)">
                  <SkipBackIcon />
                </button>

                <button className={styles.controlBtn} onClick={handlePlayPause}>
                  {isPlaying ? <PauseIcon /> : <PlayIcon />}
                </button>

                <button className={styles.controlBtn} onClick={handleSeekForward} title="Skip forward 5s (→)">
                  <SkipForwardIcon />
                </button>

                <div className={styles.timeDisplay}>
                  {formatTime(currentTimeMs)} / {formatTime(durationMs)}
                </div>
              </div>

              <div className={styles.controlsRight}>
                {/* Subtitle toggle button group */}
                <div className={styles.subtitleModes}>
                  <button 
                    className={`${styles.subModeBtn} ${subtitleMode === 'dual' ? styles.subModeBtnActive : ''}`}
                    onClick={() => setSubtitleMode('dual')}
                    title="Show both English & Myanmar subtitles"
                  >
                    Dual
                  </button>
                  <button 
                    className={`${styles.subModeBtn} ${subtitleMode === 'english' ? styles.subModeBtnActive : ''}`}
                    onClick={() => setSubtitleMode('english')}
                    title="Show English subtitles only"
                  >
                    ENG
                  </button>
                  <button 
                    className={`${styles.subModeBtn} ${subtitleMode === 'myanmar' ? styles.subModeBtnActive : ''}`}
                    onClick={() => setSubtitleMode('myanmar')}
                    title="Show Myanmar subtitles only"
                  >
                    MYA
                  </button>
                  <button 
                    className={`${styles.subModeBtn} ${subtitleMode === 'none' ? styles.subModeBtnActive : ''}`}
                    onClick={() => setSubtitleMode('none')}
                    title="Turn off subtitles"
                  >
                    Off
                  </button>
                </div>

                {/* Speed Controls */}
                <div className={styles.selectWrapper}>
                  <select 
                    value={playbackSpeed} 
                    onChange={handleSpeedChange} 
                    className={styles.playerSelect}
                  >
                    <option value="0.5">0.5x</option>
                    <option value="1">1.0x</option>
                    <option value="1.25">1.25x</option>
                    <option value="1.5">1.5x</option>
                    <option value="2">2.0x</option>
                  </select>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
