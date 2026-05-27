/**
 * Custom Model Client (Stub)
 * 
 * Interface for custom GPU-hosted translation models.
 * Implement your model's API format here.
 */

import { ERROR_TYPES } from './geminiClient';

/**
 * Translate a batch using a custom model endpoint
 * 
 * @param {string} endpoint - Your model's API URL
 * @param {string} apiKey - API key (if required)
 * @param {Array} blocks - Subtitle blocks to translate
 * @returns {Array} Translated blocks [{id, text}]
 */
export async function translateBatch(endpoint, apiKey, blocks) {
  if (!endpoint) {
    throw {
      type: ERROR_TYPES.UNKNOWN,
      message: 'Custom model endpoint not configured. Go to Settings to add your model endpoint.',
    };
  }

  const headers = {
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  // Adapt this request body to match your model's expected format
  const body = {
    texts: blocks.map(b => ({ id: b.id, text: b.text })),
    source_lang: 'en',
    target_lang: 'my', // Myanmar
  };

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw {
      type: ERROR_TYPES.NETWORK_ERROR,
      message: `Failed to connect to custom model at ${endpoint}`,
      original: err,
    };
  }

  if (!response.ok) {
    throw {
      type: response.status === 429 ? ERROR_TYPES.RATE_LIMITED : ERROR_TYPES.SERVER_ERROR,
      message: `Custom model returned HTTP ${response.status}`,
      status: response.status,
    };
  }

  const data = await response.json();

  // Adapt this to match your model's response format
  // Expected: array of { id, text } or { translations: [...] }
  if (Array.isArray(data)) {
    return data;
  } else if (data.translations) {
    return data.translations;
  } else {
    throw {
      type: ERROR_TYPES.INVALID_RESPONSE,
      message: 'Unexpected response format from custom model',
    };
  }
}

export async function translateSingleBlock(endpoint, apiKey, block) {
  const result = await translateBatch(endpoint, apiKey, [block]);
  return result[0];
}
