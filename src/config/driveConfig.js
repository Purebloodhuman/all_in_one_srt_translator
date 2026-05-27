/**
 * Google Drive Configuration
 */

export const DRIVE_CONFIG = {
  // Replace with your Google Cloud OAuth Client ID
  clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '',
  
  // Scopes - only access files created by this app
  scopes: 'https://www.googleapis.com/auth/drive.file',
  
  // Folder name in Drive where projects are stored
  appFolderName: 'SRT Translator Projects',
  
  // Host shared Drive folder ID (for host storage mode)
  hostFolderId: process.env.NEXT_PUBLIC_HOST_DRIVE_FOLDER_ID || '',
  
  // Per-user storage limit on host Drive (in bytes, default 50MB)
  perUserStorageLimit: 50 * 1024 * 1024,
  
  // Auto-save interval in milliseconds (30 seconds)
  autoSaveInterval: 30000,
  
  // Discovery doc for Google Drive API
  discoveryDoc: 'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest',
};

export const STORAGE_MODES = {
  HOST: 'host',
  USER: 'user',
  LOCAL: 'local', // fallback to localStorage/IndexedDB if no Drive
};
