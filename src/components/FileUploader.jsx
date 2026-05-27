'use client';

import { useState, useRef, useCallback } from 'react';
import { useEditor } from '@/context/EditorContext';
import { parseSRT } from '@/utils/srtParser';
import { readFileAsText, validateSRTFile } from '@/utils/fileUtils';
import styles from './FileUploader.module.css';

export default function FileUploader({ onFilesLoaded }) {
  const { dispatch } = useEditor();
  const [isDragging, setIsDragging] = useState(false);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);

  const processFiles = useCallback(async (fileList) => {
    setErrors([]);
    setLoading(true);

    const validFiles = [];
    const newErrors = [];

    for (const file of fileList) {
      const validation = validateSRTFile(file);
      if (!validation.valid) {
        newErrors.push(validation.error);
        continue;
      }
      validFiles.push(file);
    }

    if (newErrors.length > 0) {
      setErrors(newErrors);
    }

    if (validFiles.length === 0) {
      setLoading(false);
      return;
    }

    try {
      const parsedFiles = [];
      for (const file of validFiles) {
        const text = await readFileAsText(file);
        const blocks = parseSRT(text);

        if (blocks.length === 0) {
          newErrors.push(`"${file.name}" has no valid subtitle blocks`);
          continue;
        }

        parsedFiles.push({
          filename: file.name,
          blocks,
        });
      }

      if (newErrors.length > 0) {
        setErrors(newErrors);
      }

      if (parsedFiles.length > 0) {
        dispatch({ type: 'ADD_FILES', payload: parsedFiles });
        onFilesLoaded?.(parsedFiles);
      }
    } catch (err) {
      setErrors([`Failed to read files: ${err.message}`]);
    }

    setLoading(false);
  }, [dispatch, onFilesLoaded]);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    processFiles(files);
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    processFiles(files);
    e.target.value = ''; // reset input
  };

  return (
    <div className={styles.container}>
      <div
        className={`${styles.dropzone} ${isDragging ? styles.dragging : ''} ${loading ? styles.loading : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        id="file-dropzone"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".srt"
          multiple
          onChange={handleFileSelect}
          className={styles.fileInput}
          id="file-input"
        />

        {loading ? (
          <div className={styles.loadingState}>
            <div className="spinner" />
            <p>Processing files...</p>
          </div>
        ) : (
          <>
            <div className={styles.dropIcon}>
              {isDragging ? '📥' : '📁'}
            </div>
            <p className={styles.dropText}>
              {isDragging
                ? 'Drop your SRT files here'
                : 'Drag & drop SRT files here, or click to browse'}
            </p>
            <p className={styles.dropHint}>
              Supports single or multiple .srt files
            </p>
          </>
        )}
      </div>

      {errors.length > 0 && (
        <div className={styles.errors}>
          {errors.map((error, i) => (
            <div key={i} className={styles.errorItem}>
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
