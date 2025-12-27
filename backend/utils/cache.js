/**
 * Caching utility with Redis fallback to in-memory LRU cache
 * 
 * If REDIS_URL is set, uses Redis for distributed caching.
 * Otherwise, falls back to in-memory Map with TTL (LRU-like behavior).
 */

let redisClient = null;
const memoryCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes default

// Try to initialize Redis
try {
  if (process.env.REDIS_URL) {
    const redis = require('redis');
    redisClient = redis.createClient({ url: process.env.REDIS_URL });
    redisClient.on('error', (err) => {
      console.warn('Redis connection error, falling back to in-memory cache:', err.message);
      redisClient = null;
    });
    redisClient.connect().catch(() => {
      console.warn('Redis connection failed, using in-memory cache');
      redisClient = null;
    });
  }
} catch (err) {
  console.warn('Redis not available, using in-memory cache:', err.message);
}

/**
 * Get cached value
 * @param {String} key - Cache key
 * @returns {Promise<Object|null>} Cached value or null
 */
async function get(key) {
  try {
    if (redisClient) {
      const value = await redisClient.get(key);
      return value ? JSON.parse(value) : null;
    } else {
      // In-memory cache
      const item = memoryCache.get(key);
      if (item && item.expiry > Date.now()) {
        return item.value;
      }
      // Clean up expired item
      if (item) {
        memoryCache.delete(key);
      }
      return null;
    }
  } catch (error) {
    console.error('Cache get error:', error);
    return null;
  }
}

/**
 * Set cached value
 * @param {String} key - Cache key
 * @param {Object} value - Value to cache
 * @param {Number} ttlSeconds - Time to live in seconds (default: 300 = 5 min)
 */
async function set(key, value, ttlSeconds = 300) {
  try {
    if (redisClient) {
      await redisClient.setEx(key, ttlSeconds, JSON.stringify(value));
    } else {
      // In-memory cache with TTL
      memoryCache.set(key, {
        value,
        expiry: Date.now() + (ttlSeconds * 1000)
      });
      
      // Clean up old entries if cache gets too large (simple LRU)
      if (memoryCache.size > 1000) {
        const entries = Array.from(memoryCache.entries());
        entries.sort((a, b) => a[1].expiry - b[1].expiry);
        // Remove oldest 100 entries
        for (let i = 0; i < 100; i++) {
          memoryCache.delete(entries[i][0]);
        }
      }
    }
  } catch (error) {
    console.error('Cache set error:', error);
  }
}

/**
 * Delete cached value
 * @param {String} key - Cache key
 */
async function del(key) {
  try {
    if (redisClient) {
      await redisClient.del(key);
    } else {
      memoryCache.delete(key);
    }
  } catch (error) {
    console.error('Cache delete error:', error);
  }
}

module.exports = { get, set, del };

