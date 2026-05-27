/**
 * Google Drive Client (Stub)
 * 
 * Handles cloud persistence via Google Drive API.
 * This is a stub - full implementation requires Google Cloud project setup.
 */

import { DRIVE_CONFIG, STORAGE_MODES } from '@/config/driveConfig';

let gisLoaded = false;
let tokenClient = null;
let accessToken = null;

/**
 * Initialize Google Identity Services
 */
export async function initGoogleAuth() {
  if (typeof window === 'undefined') return;
  if (!DRIVE_CONFIG.clientId) {
    console.warn('Google Drive: No client ID configured');
    return;
  }
  
  // Wait for GIS library to load
  return new Promise((resolve) => {
    if (window.google?.accounts) {
      gisLoaded = true;
      resolve();
      return;
    }
    
    const checkInterval = setInterval(() => {
      if (window.google?.accounts) {
        gisLoaded = true;
        clearInterval(checkInterval);
        resolve();
      }
    }, 100);
    
    // Timeout after 5 seconds
    setTimeout(() => {
      clearInterval(checkInterval);
      resolve();
    }, 5000);
  });
}

/**
 * Sign in with Google (for user's own Drive)
 */
export function signIn() {
  return new Promise((resolve, reject) => {
    if (!gisLoaded) {
      reject(new Error('Google Identity Services not loaded'));
      return;
    }
    
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: DRIVE_CONFIG.clientId,
      scope: DRIVE_CONFIG.scopes,
      callback: (response) => {
        if (response.error) {
          reject(new Error(response.error));
          return;
        }
        accessToken = response.access_token;
        resolve({ accessToken: response.access_token });
      },
    });
    
    tokenClient.requestAccessToken();
  });
}

/**
 * Sign out
 */
export function signOut() {
  if (accessToken) {
    window.google?.accounts?.oauth2?.revoke(accessToken);
    accessToken = null;
  }
}

/**
 * Check if user is signed in
 */
export function isSignedIn() {
  return !!accessToken;
}

/**
 * Save project to Google Drive (user mode)
 * @param {Object} projectData 
 * @returns {string} File ID
 */
export async function saveProjectToUserDrive(projectData) {
  if (!accessToken) throw new Error('Not signed in to Google Drive');

  const metadata = {
    name: `${projectData.name || 'Untitled'}.json`,
    mimeType: 'application/json',
    parents: [], // will use app data folder
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append(
    'file',
    new Blob([JSON.stringify(projectData)], { type: 'application/json' })
  );

  const endpoint = projectData.driveFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${projectData.driveFileId}?uploadType=multipart`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

  const method = projectData.driveFileId ? 'PATCH' : 'POST';

  const response = await fetch(endpoint, {
    method,
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });

  if (!response.ok) {
    throw new Error(`Drive API error: ${response.status}`);
  }

  const result = await response.json();
  return result.id;
}

/**
 * Load project from Google Drive (user mode)
 * @param {string} fileId 
 * @returns {Object} Project data
 */
export async function loadProjectFromUserDrive(fileId) {
  if (!accessToken) throw new Error('Not signed in to Google Drive');

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!response.ok) throw new Error(`Drive API error: ${response.status}`);
  return response.json();
}

/**
 * List projects from Google Drive (user mode)
 * @returns {Array} List of project files
 */
export async function listProjectsFromUserDrive() {
  if (!accessToken) return [];

  const query = encodeURIComponent(
    "mimeType='application/json' and name contains '.json' and trashed=false"
  );

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime desc`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!response.ok) return [];
  const data = await response.json();
  return data.files || [];
}

/**
 * Delete project from Google Drive (user mode)
 */
export async function deleteProjectFromUserDrive(fileId) {
  if (!accessToken) throw new Error('Not signed in to Google Drive');

  await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}`,
    { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }
  );
}

/**
 * Save project to host Drive (via API route)
 */
export async function saveProjectToHostDrive(projectData, userId) {
  const response = await fetch('/api/drive', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectData, userId }),
  });

  if (!response.ok) throw new Error('Failed to save to host Drive');
  return response.json();
}

/**
 * Load projects from host Drive (via API route)
 */
export async function listProjectsFromHostDrive(userId) {
  const response = await fetch(`/api/drive?userId=${userId}`);
  if (!response.ok) return [];
  return response.json();
}

/**
 * Save project locally (IndexedDB fallback)
 */
export function saveProjectLocally(projectData) {
  try {
    const projects = JSON.parse(localStorage.getItem('srt_projects') || '{}');
    projects[projectData.projectId] = {
      ...projectData,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem('srt_projects', JSON.stringify(projects));
    return projectData.projectId;
  } catch (e) {
    console.error('Failed to save project locally:', e);
    throw e;
  }
}

/**
 * Load project from local storage
 */
export function loadProjectLocally(projectId) {
  try {
    const projects = JSON.parse(localStorage.getItem('srt_projects') || '{}');
    return projects[projectId] || null;
  } catch {
    return null;
  }
}

/**
 * List locally saved projects
 */
export function listLocalProjects() {
  try {
    const projects = JSON.parse(localStorage.getItem('srt_projects') || '{}');
    return Object.values(projects).sort(
      (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
    );
  } catch {
    return [];
  }
}

/**
 * Delete a locally saved project
 */
export function deleteLocalProject(projectId) {
  try {
    const projects = JSON.parse(localStorage.getItem('srt_projects') || '{}');
    delete projects[projectId];
    localStorage.setItem('srt_projects', JSON.stringify(projects));
  } catch (e) {
    console.error('Failed to delete local project:', e);
  }
}
