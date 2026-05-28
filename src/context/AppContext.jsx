'use client';

import { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import { getDefaultModel } from '@/config/models';
import { QUICK_MODE_DEFAULTS } from '@/config/translation';
import { loadKeysFromStorage, saveKeysToStorage } from '@/utils/apiKeyPool';

const AppContext = createContext(null);

const initialState = {
  // Theme
  theme: 'dark',
  
  // API Keys
  apiKeys: [],
  
  // Provider & Model
  provider: 'gemini',
  model: getDefaultModel().model.id,
  
  // Translation settings
  translationMode: 'quick', // 'quick' or 'advanced'
  rpm: QUICK_MODE_DEFAULTS.rpm,
  batchSize: QUICK_MODE_DEFAULTS.batchSize,
  concurrency: QUICK_MODE_DEFAULTS.concurrency,
  keyStrategy: QUICK_MODE_DEFAULTS.keyStrategy,
  stripStyles: false,
  
  // Custom model
  customEndpoint: '',
  customApiKey: '',
  
  // Storage
  storageMode: 'local', // 'host', 'user', 'local'
  
  // App mode
  appMode: null, // 'review' or 'batch'
  
  // Settings modal
  settingsOpen: false,
  
  // Initialized flag
  initialized: false,
};

function appReducer(state, action) {
  switch (action.type) {
    case 'SET_THEME':
      return { ...state, theme: action.payload };
    case 'TOGGLE_THEME':
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' };
    case 'SET_API_KEYS':
      return { ...state, apiKeys: action.payload };
    case 'ADD_API_KEY':
      return { ...state, apiKeys: [...state.apiKeys, action.payload] };
    case 'REMOVE_API_KEY':
      return {
        ...state,
        apiKeys: state.apiKeys.filter((_, i) => i !== action.payload),
      };
    case 'SET_PROVIDER':
      return { ...state, provider: action.payload };
    case 'SET_MODEL':
      return { ...state, model: action.payload };
    case 'SET_TRANSLATION_MODE':
      return { ...state, translationMode: action.payload };
    case 'SET_RPM':
      return { ...state, rpm: action.payload };
    case 'SET_BATCH_SIZE':
      return { ...state, batchSize: action.payload };
    case 'SET_CONCURRENCY':
      return { ...state, concurrency: action.payload };
    case 'SET_KEY_STRATEGY':
      return { ...state, keyStrategy: action.payload };
    case 'SET_STRIP_STYLES':
      return { ...state, stripStyles: action.payload };
    case 'SET_CUSTOM_ENDPOINT':
      return { ...state, customEndpoint: action.payload };
    case 'SET_CUSTOM_API_KEY':
      return { ...state, customApiKey: action.payload };
    case 'SET_STORAGE_MODE':
      return { ...state, storageMode: action.payload };
    case 'SET_APP_MODE':
      return { ...state, appMode: action.payload };
    case 'TOGGLE_SETTINGS':
      return { ...state, settingsOpen: !state.settingsOpen };
    case 'CLOSE_SETTINGS':
      return { ...state, settingsOpen: false };
    case 'INITIALIZE':
      return { ...state, ...action.payload, initialized: true };
    case 'RESET_APP_MODE':
      return { ...state, appMode: null };
    default:
      return state;
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  const initializeApp = useCallback(() => {
    try {
      const savedTheme = localStorage.getItem('srt_theme') || 'dark';
      const savedApiKeys = loadKeysFromStorage();
      const savedProvider = localStorage.getItem('srt_provider') || 'gemini';
      const savedModel = localStorage.getItem('srt_model') || getDefaultModel().model.id;
      const savedRpm = parseInt(localStorage.getItem('srt_rpm')) || QUICK_MODE_DEFAULTS.rpm;
      const savedBatchSize = parseInt(localStorage.getItem('srt_batch_size')) || QUICK_MODE_DEFAULTS.batchSize;
      const savedConcurrency = parseInt(localStorage.getItem('srt_concurrency')) || QUICK_MODE_DEFAULTS.concurrency;
      const savedKeyStrategy = localStorage.getItem('srt_key_strategy') || QUICK_MODE_DEFAULTS.keyStrategy;
      const savedCustomEndpoint = localStorage.getItem('srt_custom_endpoint') || '';
      const savedCustomApiKey = localStorage.getItem('srt_custom_api_key') || '';
      const savedStorageMode = localStorage.getItem('srt_storage_mode') || 'local';
      const savedStripStyles = localStorage.getItem('srt_strip_styles') === 'true';

      dispatch({
        type: 'INITIALIZE',
        payload: {
          theme: savedTheme,
          apiKeys: savedApiKeys,
          provider: savedProvider,
          model: savedModel,
          rpm: savedRpm,
          batchSize: savedBatchSize,
          concurrency: savedConcurrency,
          keyStrategy: savedKeyStrategy,
          customEndpoint: savedCustomEndpoint,
          customApiKey: savedCustomApiKey,
          storageMode: savedStorageMode,
          stripStyles: savedStripStyles,
        },
      });
    } catch {
      dispatch({ type: 'INITIALIZE', payload: {} });
    }
  }, []);

  // Load settings from localStorage on mount and pageshow (bfcache/navigation)
  useEffect(() => {
    initializeApp();

    const handlePageShow = (e) => {
      initializeApp();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('pageshow', handlePageShow);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('pageshow', handlePageShow);
      }
    };
  }, [initializeApp]);

  // Persist settings to localStorage on change
  useEffect(() => {
    if (!state.initialized) return;
    
    try {
      localStorage.setItem('srt_theme', state.theme);
      saveKeysToStorage(state.apiKeys);
      localStorage.setItem('srt_provider', state.provider);
      localStorage.setItem('srt_model', state.model);
      localStorage.setItem('srt_rpm', String(state.rpm));
      localStorage.setItem('srt_batch_size', String(state.batchSize));
      localStorage.setItem('srt_concurrency', String(state.concurrency));
      localStorage.setItem('srt_key_strategy', state.keyStrategy);
      localStorage.setItem('srt_custom_endpoint', state.customEndpoint);
      localStorage.setItem('srt_custom_api_key', state.customApiKey);
      localStorage.setItem('srt_storage_mode', state.storageMode);
      localStorage.setItem('srt_strip_styles', String(state.stripStyles));
    } catch (e) {
      console.error('Failed to persist settings:', e);
    }
  }, [state]);

  // Apply theme to document
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', state.theme);
    }
  }, [state.theme]);

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
