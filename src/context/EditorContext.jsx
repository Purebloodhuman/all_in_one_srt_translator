'use client';

import { createContext, useContext, useReducer, useCallback } from 'react';
import { renumberBlocks, createEmptyBlock } from '@/utils/srtParser';

const EditorContext = createContext(null);

/**
 * File state shape:
 * {
 *   id: string (uuid),
 *   filename: string,
 *   originalBlocks: Array,     // English blocks
 *   translatedBlocks: Array,   // Myanmar blocks (initially empty)
 *   status: 'uploaded' | 'translating' | 'translated' | 'error',
 *   translationProgress: { completed: 0, total: 0, percentage: 0 },
 *   blockStatuses: Map<blockId, 'pending' | 'translating' | 'translated' | 'failed' | 'skipped'>,
 *   selectedBlocks: Set<blockId>,
 * }
 */

const initialState = {
  files: [],         // Array of file states
  activeFileId: null, // Currently active file tab
  undoStack: [],
  redoStack: [],
};

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function editorReducer(state, action) {
  switch (action.type) {
    case 'ADD_FILES': {
      const newFiles = action.payload.map(file => ({
        id: generateId(),
        filename: file.filename,
        originalBlocks: file.blocks,
        translatedBlocks: [],
        status: 'uploaded',
        translationProgress: { completed: 0, total: file.blocks.length, percentage: 0 },
        blockStatuses: {},
        selectedBlocks: [],
      }));

      const files = [...state.files, ...newFiles];
      return {
        ...state,
        files,
        activeFileId: state.activeFileId || files[0]?.id,
      };
    }

    case 'REMOVE_FILE': {
      const files = state.files.filter(f => f.id !== action.payload);
      const activeFileId = state.activeFileId === action.payload
        ? files[0]?.id || null
        : state.activeFileId;
      return { ...state, files, activeFileId };
    }

    case 'SET_ACTIVE_FILE':
      return { ...state, activeFileId: action.payload };

    case 'UPDATE_ORIGINAL_BLOCK': {
      const { fileId, blockId, changes } = action.payload;
      return {
        ...state,
        files: state.files.map(f => {
          if (f.id !== fileId) return f;
          return {
            ...f,
            originalBlocks: f.originalBlocks.map(b =>
              b.id === blockId ? { ...b, ...changes } : b
            ),
          };
        }),
      };
    }

    case 'UPDATE_TRANSLATED_BLOCK': {
      const { fileId, blockId, changes } = action.payload;
      return {
        ...state,
        files: state.files.map(f => {
          if (f.id !== fileId) return f;
          return {
            ...f,
            translatedBlocks: f.translatedBlocks.map(b =>
              b.id === blockId ? { ...b, ...changes } : b
            ),
          };
        }),
      };
    }

    case 'SET_TRANSLATED_BLOCKS': {
      const { fileId, blocks } = action.payload;
      return {
        ...state,
        files: state.files.map(f => {
          if (f.id !== fileId) return f;
          return { ...f, translatedBlocks: blocks };
        }),
      };
    }

    case 'APPLY_TRANSLATIONS': {
      const { fileId, translations } = action.payload; // translations: Map<id, text>
      return {
        ...state,
        files: state.files.map(f => {
          if (f.id !== fileId) return f;
          
          // Build translated blocks from original blocks
          let translatedBlocks = f.translatedBlocks.length > 0
            ? [...f.translatedBlocks]
            : f.originalBlocks.map(b => ({ ...b, text: '' }));

          const blockStatuses = { ...f.blockStatuses };

          for (const [id, text] of translations) {
            const idx = translatedBlocks.findIndex(b => b.id === id);
            if (idx !== -1) {
              translatedBlocks[idx] = { ...translatedBlocks[idx], text };
              blockStatuses[id] = 'translated';
            }
          }

          const completed = Object.values(blockStatuses).filter(s => s === 'translated').length;

          return {
            ...f,
            translatedBlocks,
            blockStatuses,
            translationProgress: {
              completed,
              total: f.originalBlocks.length,
              percentage: Math.round((completed / f.originalBlocks.length) * 100),
            },
          };
        }),
      };
    }

    case 'SET_FILE_STATUS': {
      const { fileId, status } = action.payload;
      return {
        ...state,
        files: state.files.map(f =>
          f.id === fileId ? { ...f, status } : f
        ),
      };
    }

    case 'SET_BLOCK_STATUS': {
      const { fileId, blockId, status } = action.payload;
      return {
        ...state,
        files: state.files.map(f => {
          if (f.id !== fileId) return f;
          return {
            ...f,
            blockStatuses: { ...f.blockStatuses, [blockId]: status },
          };
        }),
      };
    }

    case 'SET_BLOCK_STATUSES_BULK': {
      const { fileId, statuses } = action.payload; // statuses: { blockId: status }
      return {
        ...state,
        files: state.files.map(f => {
          if (f.id !== fileId) return f;
          return {
            ...f,
            blockStatuses: { ...f.blockStatuses, ...statuses },
          };
        }),
      };
    }

    case 'UPDATE_TRANSLATION_PROGRESS': {
      const { fileId, progress } = action.payload;
      return {
        ...state,
        files: state.files.map(f =>
          f.id === fileId ? { ...f, translationProgress: { ...f.translationProgress, ...progress } } : f
        ),
      };
    }

    case 'TOGGLE_BLOCK_SELECTION': {
      const { fileId, blockId } = action.payload;
      return {
        ...state,
        files: state.files.map(f => {
          if (f.id !== fileId) return f;
          const selected = f.selectedBlocks.includes(blockId)
            ? f.selectedBlocks.filter(id => id !== blockId)
            : [...f.selectedBlocks, blockId];
          return { ...f, selectedBlocks: selected };
        }),
      };
    }

    case 'SELECT_ALL_BLOCKS': {
      const { fileId } = action.payload;
      return {
        ...state,
        files: state.files.map(f => {
          if (f.id !== fileId) return f;
          return { ...f, selectedBlocks: f.originalBlocks.map(b => b.id) };
        }),
      };
    }

    case 'DESELECT_ALL_BLOCKS': {
      const { fileId } = action.payload;
      return {
        ...state,
        files: state.files.map(f =>
          f.id === fileId ? { ...f, selectedBlocks: [] } : f
        ),
      };
    }

    case 'ADD_BLOCK': {
      const { fileId, afterBlockId } = action.payload;
      return {
        ...state,
        files: state.files.map(f => {
          if (f.id !== fileId) return f;
          const idx = f.originalBlocks.findIndex(b => b.id === afterBlockId);
          const prevBlock = f.originalBlocks[idx];
          const newBlock = createEmptyBlock(
            0,
            prevBlock ? prevBlock.endMs : 0,
            prevBlock ? prevBlock.endMs + 2000 : 2000
          );
          
          const newOriginal = [...f.originalBlocks];
          newOriginal.splice(idx + 1, 0, newBlock);
          
          const newTranslated = [...f.translatedBlocks];
          if (newTranslated.length > 0) {
            newTranslated.splice(idx + 1, 0, { ...newBlock });
          }
          
          return {
            ...f,
            originalBlocks: renumberBlocks(newOriginal),
            translatedBlocks: newTranslated.length > 0 ? renumberBlocks(newTranslated) : [],
          };
        }),
      };
    }

    case 'DELETE_BLOCKS': {
      const { fileId, blockIds } = action.payload;
      return {
        ...state,
        files: state.files.map(f => {
          if (f.id !== fileId) return f;
          const idSet = new Set(blockIds);
          return {
            ...f,
            originalBlocks: renumberBlocks(f.originalBlocks.filter(b => !idSet.has(b.id))),
            translatedBlocks: f.translatedBlocks.length > 0
              ? renumberBlocks(f.translatedBlocks.filter(b => !idSet.has(b.id)))
              : [],
            selectedBlocks: f.selectedBlocks.filter(id => !idSet.has(id)),
          };
        }),
      };
    }

    case 'CLEAR_ALL':
      return { ...initialState };

    case 'LOAD_PROJECT': {
      return {
        ...state,
        files: action.payload.files,
        activeFileId: action.payload.files[0]?.id || null,
      };
    }

    default:
      return state;
  }
}

export function EditorProvider({ children }) {
  const [state, dispatch] = useReducer(editorReducer, initialState);

  const getActiveFile = useCallback(() => {
    return state.files.find(f => f.id === state.activeFileId) || null;
  }, [state.files, state.activeFileId]);

  return (
    <EditorContext.Provider value={{ state, dispatch, getActiveFile }}>
      {children}
    </EditorContext.Provider>
  );
}

export function useEditor() {
  const context = useContext(EditorContext);
  if (!context) {
    throw new Error('useEditor must be used within EditorProvider');
  }
  return context;
}
