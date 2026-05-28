/**
 * File Download Utilities
 * 
 * Handles SRT file downloads and ZIP archive creation.
 */

import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { serializeSRT } from './srtParser';

/**
 * Download a single SRT file
 * @param {string} filename - File name (e.g., "movie_my.srt")
 * @param {Array} blocks - Subtitle blocks
 */
export function downloadSRT(filename, blocks) {
  const content = serializeSRT(blocks);
  const blob = new Blob(['\uFEFF' + content], { type: 'text/srt;charset=utf-8' });
  saveAs(blob, filename);
}

/**
 * Download multiple SRT files as a ZIP archive
 * @param {Array<{filename: string, blocks: Array}>} files - Array of file objects
 * @param {string} zipName - Name of the ZIP file (default: "translated_subtitles.zip")
 */
export async function downloadZip(files, zipName = 'translated_subtitles.zip') {
  const zip = new JSZip();
  
  for (const file of files) {
    const content = serializeSRT(file.blocks);
    // Add BOM for proper encoding
    zip.file(file.filename, '\uFEFF' + content);
  }
  
  const blob = await zip.generateAsync({ type: 'blob' });
  saveAs(blob, zipName);
}

/**
 * Generate translated filename from original
 * @param {string} originalName - Original filename (e.g., "movie.srt")
 * @param {string} langCode - Language code (default: "my" for Myanmar)
 * @returns {string} Translated filename (e.g., "movie.my.srt")
 */
export function getTranslatedFilename(originalName, langCode = 'my') {
  const lastDot = originalName.lastIndexOf('.');
  if (lastDot === -1) return `${originalName}.${langCode}.srt`;
  
  const baseName = originalName.substring(0, lastDot);
  return `${baseName}.${langCode}.srt`;
}

/**
 * Generate edited filename from original for Editor Mode
 * @param {string} originalName 
 * @returns {string} Edited filename (e.g., "movie.edited.srt")
 */
export function getEditedFilename(originalName) {
  const lastDot = originalName.lastIndexOf('.');
  if (lastDot === -1) return `${originalName}.edited.srt`;
  
  const baseName = originalName.substring(0, lastDot);
  return `${baseName}.edited.srt`;
}

/**
 * Read an uploaded file as text
 * @param {File} file 
 * @returns {Promise<string>}
 */
export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(new Error('Failed to read file'));
    reader.readAsText(file, 'UTF-8');
  });
}

/**
 * Validate that a file is an SRT file
 * @param {File} file 
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateSRTFile(file) {
  if (!file) return { valid: false, error: 'No file provided' };
  
  const name = file.name.toLowerCase();
  if (!name.endsWith('.srt')) {
    return { valid: false, error: `"${file.name}" is not an SRT file` };
  }
  
  // Max 10MB
  if (file.size > 10 * 1024 * 1024) {
    return { valid: false, error: `"${file.name}" is too large (max 10MB)` };
  }
  
  return { valid: true };
}
