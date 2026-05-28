/**
 * Translation Provider
 * 
 * Orchestrates translation with concurrency control, key rotation,
 * and progress reporting.
 */

import { translateBatch as geminiTranslateBatch, ERROR_TYPES } from './geminiClient';
import { ApiKeyPool, KEY_STRATEGY } from './apiKeyPool';

/**
 * Semaphore for concurrency control
 */
class Semaphore {
  constructor(max) {
    this.max = max;
    this.current = 0;
    this.queue = [];
  }

  async acquire() {
    if (this.current < this.max) {
      this.current++;
      return;
    }
    return new Promise(resolve => this.queue.push(resolve));
  }

  release() {
    this.current--;
    if (this.queue.length > 0) {
      this.current++;
      const next = this.queue.shift();
      next();
    }
  }
}

/**
 * Split an array into chunks of a given size
 */
function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

/**
 * Wait for a specified duration
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Create a translation provider
 * 
 * @param {Object} config
 * @param {string[]} config.apiKeys - Array of API keys
 * @param {string} config.model - Model ID
 * @param {string} config.provider - Provider type ('gemini' or 'custom')
 * @param {number} config.batchSize - Blocks per batch
 * @param {number} config.rpm - Requests per minute per key
 * @param {number} config.concurrency - Max concurrent requests
 * @param {string} config.keyStrategy - 'parallel' or 'sequential'
 * @param {Function} config.onProgress - Progress callback
 * @param {Function} config.onError - Error callback
 * @param {Function} config.onBatchComplete - Batch completion callback
 * @param {Function} config.onKeySwitch - Key switch callback (sequential mode)
 * @param {AbortSignal} config.signal - AbortController signal for cancellation
 * @returns {Object} Provider with translate methods
 */
export function createTranslationProvider(config) {
  const {
    apiKeys = [],
    model,
    provider = 'gemini',
    batchSize = 50,
    rpm = 15,
    concurrency = 5,
    keyStrategy = KEY_STRATEGY.PARALLEL,
    onProgress,
    onError,
    onBatchComplete,
    onKeySwitch,
    signal,
  } = config;

  const keyPool = new ApiKeyPool(apiKeys, keyStrategy);
  const semaphore = new Semaphore(concurrency);
  
  let totalBlocks = 0;
  let completedBlocks = 0;
  let failedBatches = [];
  let startTime = null;

  /**
   * Wait until a key is available (respecting RPM)
   */
  async function waitForKey() {
    let waitTime = keyPool.getWaitTime(rpm);
    while (waitTime > 0) {
      if (signal?.aborted) throw new Error('Translation cancelled');
      
      onProgress?.({
        type: 'waiting',
        message: `Rate limited — waiting ${Math.ceil(waitTime / 1000)}s...`,
        completedBlocks,
        totalBlocks,
      });
      
      await sleep(Math.min(waitTime, 1000));
      waitTime = keyPool.getWaitTime(rpm);
    }
  }

  /**
   * Translate a single batch with key management
   */
  async function translateOneBatch(blocks, batchIndex, totalBatches) {
    if (signal?.aborted) throw new Error('Translation cancelled');
    
    await semaphore.acquire();
    
    try {
      const maxRetries = 5;
      let attempt = 0;
      let lastError = null;
      
      while (attempt <= maxRetries) {
        if (signal?.aborted) throw new Error('Translation cancelled');
        
        await waitForKey();
        
        const keyInfo = keyPool.getNextKey(rpm);
        if (!keyInfo) {
          throw {
            type: ERROR_TYPES.QUOTA_EXCEEDED,
            message: 'All API keys exhausted. Please add more keys or wait until quota resets.',
          };
        }

        // Record the request timestamp to enforce RPM spacing!
        keyPool.recordRequest(keyInfo.index);
        
        onProgress?.({
          type: 'translating',
          message: `Translating batch ${batchIndex + 1} of ${totalBatches}...${attempt > 0 ? ` (Retry ${attempt}/${maxRetries})` : ''}`,
          completedBlocks,
          totalBlocks,
          currentBatch: batchIndex + 1,
          totalBatches,
          keyStatus: keyPool.getStatus(),
        });

        try {
          let result;
          if (provider === 'gemini') {
            result = await geminiTranslateBatch(keyInfo.key, model, blocks);
          } else {
            throw new Error('Custom provider not yet configured');
          }

          completedBlocks += blocks.length;
          
          onBatchComplete?.({
            batchIndex,
            result,
            completedBlocks,
            totalBlocks,
          });

          onProgress?.({
            type: 'progress',
            completedBlocks,
            totalBlocks,
            percentage: Math.round((completedBlocks / totalBlocks) * 100),
            eta: getETA(),
          });

          return { batchIndex, result, success: true };

        } catch (error) {
          lastError = error;

          if (error.message === 'Translation cancelled' || signal?.aborted) {
            throw error;
          }

          // Key-specific quota/auth errors should immediately mark the key and rotate/fail
          if (error.type === ERROR_TYPES.QUOTA_EXCEEDED) {
            keyPool.markExhausted(keyInfo.index);
            const status = keyPool.getStatus();
            if (status.active > 0) {
              onKeySwitch?.({
                exhaustedKeyIndex: keyInfo.index,
                remainingKeys: status.active,
                message: `Key ${keyInfo.index + 1} quota reached. Switching to next key... (${status.active} keys remaining)`,
              });
              // Continue to next attempt using the next active key
              attempt++;
              continue;
            } else {
              throw error; // All keys exhausted, bubble up
            }
          }

          if (error.type === ERROR_TYPES.AUTH_ERROR) {
            keyPool.markInvalid(keyInfo.index);
            const status = keyPool.getStatus();
            if (status.active > 0) {
              attempt++;
              continue;
            } else {
              throw error;
            }
          }

          // Other errors (INVALID_RESPONSE, RATE_LIMITED, NETWORK_ERROR, SERVER_ERROR)
          onError?.({
            type: error.type || ERROR_TYPES.UNKNOWN,
            message: `Batch ${batchIndex + 1} attempt ${attempt + 1} failed: ${error.message}`,
            batchIndex,
            blocksAffected: blocks.length,
            isRetry: true,
          });

          attempt++;
          if (attempt <= maxRetries) {
            // Apply exponential backoff delay before retrying (max 8 seconds)
            const delay = Math.min(1000 * Math.pow(2, attempt - 1), 8000);
            await sleep(delay);
          }
        }
      }

      // If we exit the loop, all attempts failed
      failedBatches.push({ batchIndex, blocks, error: lastError });
      onError?.({
        type: lastError.type || ERROR_TYPES.UNKNOWN,
        message: lastError.message || 'Unknown error occurred',
        batchIndex,
        blocksAffected: blocks.length,
      });

      return { batchIndex, error: lastError, success: false };

    } finally {
      semaphore.release();
    }
  }

  /**
   * Calculate estimated time remaining
   */
  function getETA() {
    if (!startTime || completedBlocks === 0) return null;
    
    const elapsed = Date.now() - startTime;
    const blocksPerMs = completedBlocks / elapsed;
    const remainingBlocks = totalBlocks - completedBlocks;
    const etaMs = remainingBlocks / blocksPerMs;
    
    return Math.round(etaMs / 1000); // seconds
  }

  return {
    /**
     * Translate all blocks in a file
     * @param {Array} blocks - All subtitle blocks
     * @returns {Object} { results: Map<id, translatedText>, failed: Array }
     */
    async translateAll(blocks) {
      totalBlocks = blocks.length;
      completedBlocks = 0;
      failedBatches = [];
      startTime = Date.now();

      const batches = chunkArray(blocks, batchSize);
      const results = new Map();

      onProgress?.({
        type: 'start',
        message: `Starting translation: ${blocks.length} blocks in ${batches.length} batches`,
        totalBlocks,
        totalBatches: batches.length,
        keyStatus: keyPool.getStatus(),
      });

      // Process batches with concurrency control
      const batchPromises = batches.map((batch, index) =>
        translateOneBatch(batch, index, batches.length)
      );

      const batchResults = await Promise.allSettled(batchPromises);

      // Collect results
      for (const settled of batchResults) {
        if (settled.status === 'fulfilled' && settled.value.success) {
          for (const item of settled.value.result) {
            results.set(item.id, item.text);
          }
        }
      }

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

      onProgress?.({
        type: 'complete',
        message: `Translation complete! ${results.size}/${totalBlocks} blocks translated in ${elapsed}s`,
        completedBlocks: results.size,
        totalBlocks,
        percentage: Math.round((results.size / totalBlocks) * 100),
        failedBatches: failedBatches.length,
      });

      return {
        results,
        failed: failedBatches,
        stats: {
          total: totalBlocks,
          translated: results.size,
          failed: totalBlocks - results.size,
          elapsed: parseFloat(elapsed),
          keyStatus: keyPool.getStatus(),
        },
      };
    },

    /**
     * Retry failed batches
     */
    async retryFailed() {
      if (failedBatches.length === 0) return { results: new Map(), failed: [] };
      
      const toRetry = [...failedBatches];
      failedBatches = [];
      
      const results = new Map();
      
      for (const { blocks, batchIndex } of toRetry) {
        const result = await translateOneBatch(blocks, batchIndex, toRetry.length);
        if (result.success) {
          for (const item of result.result) {
            results.set(item.id, item.text);
          }
        }
      }
      
      return { results, failed: failedBatches };
    },

    /**
     * Translate specific blocks (for re-translation)
     */
    async translateSelected(blocks) {
      totalBlocks = blocks.length;
      completedBlocks = 0;
      failedBatches = [];
      startTime = Date.now();

      const batches = chunkArray(blocks, batchSize);
      const results = new Map();

      for (let i = 0; i < batches.length; i++) {
        const result = await translateOneBatch(batches[i], i, batches.length);
        if (result.success) {
          for (const item of result.result) {
            results.set(item.id, item.text);
          }
        }
      }

      return { results, failed: failedBatches };
    },

    /**
     * Get current key pool status
     */
    getKeyStatus() {
      return keyPool.getStatus();
    },

    /**
     * Cancel translation (use AbortController)
     */
    cancel() {
      // Signal should be from AbortController passed in config
    },
  };
}
