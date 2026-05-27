/**
 * Gemini API Client
 * 
 * Handles translation requests to Google Gemini API.
 */

import { SYSTEM_PROMPT, USER_PROMPT_TEMPLATE } from '@/config/translation';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * Error types for classification
 */
export const ERROR_TYPES = {
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
  RATE_LIMITED: 'RATE_LIMITED',
  NETWORK_ERROR: 'NETWORK_ERROR',
  INVALID_RESPONSE: 'INVALID_RESPONSE',
  AUTH_ERROR: 'AUTH_ERROR',
  SERVER_ERROR: 'SERVER_ERROR',
  UNKNOWN: 'UNKNOWN',
};

/**
 * Classify an API error
 */
function classifyError(error, status) {
  if (!status && error.message?.includes('fetch')) {
    return ERROR_TYPES.NETWORK_ERROR;
  }
  
  switch (status) {
    case 429:
      // Check if it's quota exceeded vs rate limited
      if (error.message?.toLowerCase().includes('quota')) {
        return ERROR_TYPES.QUOTA_EXCEEDED;
      }
      return ERROR_TYPES.RATE_LIMITED;
    case 401:
    case 403:
      if (error.message?.toLowerCase().includes('quota')) {
        return ERROR_TYPES.QUOTA_EXCEEDED;
      }
      return ERROR_TYPES.AUTH_ERROR;
    case 500:
    case 502:
    case 503:
      return ERROR_TYPES.SERVER_ERROR;
    default:
      return ERROR_TYPES.UNKNOWN;
  }
}

/**
 * Make a single API call to Gemini
 */
async function callGeminiAPI(apiKey, model, blocks) {
  const url = `${GEMINI_API_BASE}/${model}:generateContent?key=${apiKey}`;
  
  const body = {
    contents: [
      {
        role: 'user',
        parts: [{ text: USER_PROMPT_TEMPLATE(blocks) }],
      },
    ],
    systemInstruction: {
      parts: [{ text: SYSTEM_PROMPT }],
    },
    generationConfig: {
      temperature: 0.3,
      topP: 0.8,
      responseMimeType: 'application/json',
    },
  };

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw {
      type: ERROR_TYPES.NETWORK_ERROR,
      message: 'Network error: Could not connect to Gemini API',
      original: err,
    };
  }

  if (!response.ok) {
    let errorBody;
    try {
      errorBody = await response.json();
    } catch {
      errorBody = { error: { message: `HTTP ${response.status}` } };
    }
    
    const errorMessage = errorBody?.error?.message || `HTTP ${response.status}`;
    const errorType = classifyError({ message: errorMessage }, response.status);
    
    throw {
      type: errorType,
      message: errorMessage,
      status: response.status,
    };
  }

  const data = await response.json();
  
  // Extract the text response
  const textContent = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  
  if (!textContent) {
    throw {
      type: ERROR_TYPES.INVALID_RESPONSE,
      message: 'Empty response from Gemini API',
    };
  }

  // Parse the JSON response
  try {
    // Clean up the response (remove markdown code blocks if present)
    let cleaned = textContent.trim();
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.slice(7);
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.slice(3);
    }
    if (cleaned.endsWith('```')) {
      cleaned = cleaned.slice(0, -3);
    }
    cleaned = cleaned.trim();

    const parsed = JSON.parse(cleaned);
    
    if (!Array.isArray(parsed)) {
      throw new Error('Response is not an array');
    }
    
    return parsed;
  } catch (parseErr) {
    throw {
      type: ERROR_TYPES.INVALID_RESPONSE,
      message: `Failed to parse Gemini response as JSON: ${parseErr.message}`,
      rawResponse: textContent,
    };
  }
}

/**
 * Translate a batch of subtitle blocks with retry logic
 * @param {string} apiKey 
 * @param {string} model 
 * @param {Array} blocks - blocks to translate
 * @param {number} maxRetries
 * @returns {Array} translated blocks [{id, text}]
 */
export async function translateBatch(apiKey, model, blocks, maxRetries = 3) {
  let lastError;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const result = await callGeminiAPI(apiKey, model, blocks);
      return result;
    } catch (error) {
      lastError = error;
      
      // Don't retry on these errors
      if (
        error.type === ERROR_TYPES.QUOTA_EXCEEDED ||
        error.type === ERROR_TYPES.AUTH_ERROR
      ) {
        throw error;
      }
      
      // Retry with exponential backoff for retriable errors
      if (attempt < maxRetries - 1) {
        const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError;
}

/**
 * Translate a single subtitle block
 */
export async function translateSingleBlock(apiKey, model, block) {
  const result = await translateBatch(apiKey, model, [block]);
  return result[0];
}
