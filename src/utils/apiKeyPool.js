/**
 * API Key Pool Manager
 * 
 * Manages multiple API keys with two strategies:
 * - Parallel: Round-robin across ALL keys for max speed
 * - Sequential: One key at a time, auto-failover for endurance
 */

export const KEY_STATUS = {
  ACTIVE: 'active',
  EXHAUSTED: 'exhausted', // daily quota hit
  INVALID: 'invalid',     // permanently bad key
};

export const KEY_STRATEGY = {
  PARALLEL: 'parallel',
  SEQUENTIAL: 'sequential',
};

export class ApiKeyPool {
  constructor(keys = [], strategy = KEY_STRATEGY.PARALLEL) {
    this.keys = keys.map(key => ({
      key,
      status: KEY_STATUS.ACTIVE,
      requestTimestamps: [], // sliding window for RPM tracking
      totalRequests: 0,
      errorCount: 0,
    }));
    this.strategy = strategy;
    this.currentIndex = 0; // for round-robin (parallel) and current key (sequential)
  }

  /**
   * Set the key usage strategy
   */
  setStrategy(strategy) {
    this.strategy = strategy;
    this.currentIndex = 0;
  }

  /**
   * Get the next available key based on strategy
   * @param {number} rpm - RPM limit per key
   * @returns {{ key: string, index: number } | null}
   */
  getNextKey(rpm = 15) {
    const activeKeys = this.keys.filter(k => k.status === KEY_STATUS.ACTIVE);
    if (activeKeys.length === 0) return null;

    if (this.strategy === KEY_STRATEGY.PARALLEL) {
      return this._getParallelKey(rpm);
    } else {
      return this._getSequentialKey(rpm);
    }
  }

  /**
   * Parallel: Round-robin across all active keys
   */
  _getParallelKey(rpm) {
    const startIndex = this.currentIndex;
    let attempts = 0;

    while (attempts < this.keys.length) {
      const entry = this.keys[this.currentIndex];
      this.currentIndex = (this.currentIndex + 1) % this.keys.length;
      attempts++;

      if (entry.status !== KEY_STATUS.ACTIVE) continue;
      if (this._isRateLimited(entry, rpm)) continue;

      return { key: entry.key, index: this.keys.indexOf(entry) };
    }

    // All keys rate-limited, return the one with the shortest wait
    const activeKeys = this.keys.filter(k => k.status === KEY_STATUS.ACTIVE);
    if (activeKeys.length === 0) return null;

    // Return first active key (caller should wait)
    const entry = activeKeys[0];
    return { key: entry.key, index: this.keys.indexOf(entry), rateLimited: true };
  }

  /**
   * Sequential: Use current key until exhausted, then move to next
   */
  _getSequentialKey(rpm) {
    // Find the current active key starting from currentIndex
    for (let i = 0; i < this.keys.length; i++) {
      const idx = (this.currentIndex + i) % this.keys.length;
      const entry = this.keys[idx];

      if (entry.status !== KEY_STATUS.ACTIVE) continue;

      // Update currentIndex to this key
      this.currentIndex = idx;

      if (this._isRateLimited(entry, rpm)) {
        return { key: entry.key, index: idx, rateLimited: true };
      }

      return { key: entry.key, index: idx };
    }

    return null; // all keys exhausted or invalid
  }

  /**
   * Check if a key is rate-limited based on sliding window
   */
  _isRateLimited(entry, rpm) {
    const now = Date.now();
    const windowMs = 60000; // 1 minute
    
    // Clean old timestamps
    entry.requestTimestamps = entry.requestTimestamps.filter(
      ts => now - ts < windowMs
    );

    return entry.requestTimestamps.length >= rpm;
  }

  /**
   * Get time to wait until a key is available (in ms)
   */
  getWaitTime(rpm) {
    const activeKeys = this.keys.filter(k => k.status === KEY_STATUS.ACTIVE);
    if (activeKeys.length === 0) return Infinity;

    const now = Date.now();
    let minWait = Infinity;

    const keysToCheck = this.strategy === KEY_STRATEGY.SEQUENTIAL
      ? [this.keys[this.currentIndex]].filter(k => k?.status === KEY_STATUS.ACTIVE)
      : activeKeys;

    for (const entry of keysToCheck) {
      if (entry.requestTimestamps.length < rpm) return 0;

      const oldestInWindow = entry.requestTimestamps[0];
      const waitTime = 60000 - (now - oldestInWindow);
      minWait = Math.min(minWait, waitTime);
    }

    return Math.max(0, minWait);
  }

  /**
   * Record a request for a specific key
   */
  recordRequest(keyIndex) {
    if (this.keys[keyIndex]) {
      this.keys[keyIndex].requestTimestamps.push(Date.now());
      this.keys[keyIndex].totalRequests++;
    }
  }

  /**
   * Mark a key as quota-exceeded
   */
  markExhausted(keyIndex) {
    if (this.keys[keyIndex]) {
      this.keys[keyIndex].status = KEY_STATUS.EXHAUSTED;
      this.keys[keyIndex].errorCount++;
      
      // In sequential mode, advance to next key
      if (this.strategy === KEY_STRATEGY.SEQUENTIAL) {
        this._advanceToNextActive();
      }
    }
  }

  /**
   * Mark a key as permanently invalid
   */
  markInvalid(keyIndex) {
    if (this.keys[keyIndex]) {
      this.keys[keyIndex].status = KEY_STATUS.INVALID;
      
      if (this.strategy === KEY_STRATEGY.SEQUENTIAL) {
        this._advanceToNextActive();
      }
    }
  }

  /**
   * Advance currentIndex to the next active key (for sequential mode)
   */
  _advanceToNextActive() {
    for (let i = 1; i <= this.keys.length; i++) {
      const idx = (this.currentIndex + i) % this.keys.length;
      if (this.keys[idx].status === KEY_STATUS.ACTIVE) {
        this.currentIndex = idx;
        return true;
      }
    }
    return false; // no active keys remaining
  }

  /**
   * Reset all exhausted keys to active (e.g., for a new day)
   */
  resetAll() {
    this.keys.forEach(entry => {
      if (entry.status === KEY_STATUS.EXHAUSTED) {
        entry.status = KEY_STATUS.ACTIVE;
        entry.requestTimestamps = [];
      }
    });
    this.currentIndex = 0;
  }

  /**
   * Get pool status for UI display
   */
  getStatus() {
    const total = this.keys.length;
    const active = this.keys.filter(k => k.status === KEY_STATUS.ACTIVE).length;
    const exhausted = this.keys.filter(k => k.status === KEY_STATUS.EXHAUSTED).length;
    const invalid = this.keys.filter(k => k.status === KEY_STATUS.INVALID).length;

    return {
      total,
      active,
      exhausted,
      invalid,
      strategy: this.strategy,
      currentKeyIndex: this.currentIndex,
      keys: this.keys.map((k, i) => ({
        index: i,
        status: k.status,
        maskedKey: maskApiKey(k.key),
        totalRequests: k.totalRequests,
        recentRequests: k.requestTimestamps.filter(ts => Date.now() - ts < 60000).length,
      })),
    };
  }

  /**
   * Get count of usable keys
   */
  getActiveCount() {
    return this.keys.filter(k => k.status === KEY_STATUS.ACTIVE).length;
  }

  /**
   * Check if all keys are exhausted
   */
  isAllExhausted() {
    return this.getActiveCount() === 0 && this.keys.length > 0;
  }

  /**
   * Add a new key to the pool
   */
  addKey(key) {
    this.keys.push({
      key,
      status: KEY_STATUS.ACTIVE,
      requestTimestamps: [],
      totalRequests: 0,
      errorCount: 0,
    });
  }

  /**
   * Remove a key from the pool by index
   */
  removeKey(keyIndex) {
    this.keys.splice(keyIndex, 1);
    if (this.currentIndex >= this.keys.length) {
      this.currentIndex = 0;
    }
  }
}

/**
 * Mask an API key for display (e.g., "AIza...x4Qk")
 */
export function maskApiKey(key) {
  if (!key || key.length < 8) return '****';
  return key.substring(0, 4) + '...' + key.substring(key.length - 4);
}

/**
 * Save API keys to localStorage
 */
export function saveKeysToStorage(keys) {
  try {
    localStorage.setItem('srt_api_keys', JSON.stringify(keys));
  } catch (e) {
    console.error('Failed to save API keys:', e);
  }
}

/**
 * Load API keys from localStorage
 */
export function loadKeysFromStorage() {
  try {
    const stored = localStorage.getItem('srt_api_keys');
    return stored ? JSON.parse(stored) : [];
  } catch (e) {
    console.error('Failed to load API keys:', e);
    return [];
  }
}
