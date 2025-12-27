/**
 * Client-side caching utility with TTL
 * Uses localStorage to cache API responses with expiration
 */

const CACHE_PREFIX = 'atmos_cache_';
const DEFAULT_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Get cached value
 * @param {String} key - Cache key
 * @returns {Object|null} Cached value or null if expired/missing
 */
export function getCache(key) {
  try {
    const item = localStorage.getItem(CACHE_PREFIX + key);
    if (!item) return null;

    const { value, expiry } = JSON.parse(item);
    
    // Check if expired
    if (Date.now() > expiry) {
      localStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }

    return value;
  } catch (error) {
    console.error('Cache get error:', error);
    return null;
  }
}

/**
 * Set cached value
 * @param {String} key - Cache key
 * @param {Object} value - Value to cache
 * @param {Number} ttlMs - Time to live in milliseconds (default: 5 min)
 */
export function setCache(key, value, ttlMs = DEFAULT_TTL) {
  try {
    const item = {
      value,
      expiry: Date.now() + ttlMs
    };
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(item));
  } catch (error) {
    console.error('Cache set error:', error);
    // If storage is full, try to clear old entries
    if (error.name === 'QuotaExceededError') {
      clearOldCache();
      try {
        localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({
          value,
          expiry: Date.now() + ttlMs
        }));
      } catch (retryError) {
        console.warn('Cache still full after cleanup');
      }
    }
  }
}

/**
 * Delete cached value
 * @param {String} key - Cache key
 */
export function deleteCache(key) {
  try {
    localStorage.removeItem(CACHE_PREFIX + key);
  } catch (error) {
    console.error('Cache delete error:', error);
  }
}

/**
 * Clear all expired cache entries
 */
function clearOldCache() {
  try {
    const keys = Object.keys(localStorage);
    const now = Date.now();
    let cleared = 0;

    keys.forEach(key => {
      if (key.startsWith(CACHE_PREFIX)) {
        try {
          const item = JSON.parse(localStorage.getItem(key));
          if (item && item.expiry && now > item.expiry) {
            localStorage.removeItem(key);
            cleared++;
          }
        } catch (e) {
          // Invalid cache entry, remove it
          localStorage.removeItem(key);
          cleared++;
        }
      }
    });

    if (cleared > 0) {
      console.log(`Cleared ${cleared} expired cache entries`);
    }
  } catch (error) {
    console.error('Cache cleanup error:', error);
  }
}

/**
 * Clear all cache entries
 */
export function clearAllCache() {
  try {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith(CACHE_PREFIX)) {
        localStorage.removeItem(key);
      }
    });
  } catch (error) {
    console.error('Clear all cache error:', error);
  }
}

// Clean up expired entries on load
if (typeof window !== 'undefined') {
  clearOldCache();
}

