import { useState, useEffect, useCallback } from 'react';
import API from '../api/api';
import { getCache, setCache } from '../utils/cache';

/**
 * Custom hook for fetching data with retry logic and caching
 * 
 * Features:
 * - Exponential backoff retry (1s, 2s, 4s)
 * - localStorage caching with TTL
 * - Fallback to cached data on failure
 * - Loading and error states
 * 
 * @param {String} url - API endpoint
 * @param {Object} options - Configuration
 * @param {Object} options.params - Query parameters
 * @param {Number} options.maxRetries - Max retry attempts (default: 3)
 * @param {Number} options.cacheTTL - Cache TTL in ms (default: 5 min)
 * @param {Boolean} options.useCache - Enable caching (default: true)
 * @param {Boolean} options.enabled - Enable fetching (default: true)
 * @returns {Object} { data, loading, error, retry, isCached }
 */
export default function useFetchWithRetry(url, options = {}) {
  const {
    params = {},
    maxRetries = 3,
    cacheTTL = 5 * 60 * 1000, // 5 minutes
    useCache = true,
    enabled = true
  } = options;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isCached, setIsCached] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  // Generate cache key from URL and params
  const cacheKey = useCallback(() => {
    const paramStr = JSON.stringify(params);
    return `${url}:${paramStr}`;
  }, [url, params]);

  // Fetch function with retry logic
  const fetchData = useCallback(async (attempt = 0, useCached = true) => {
    if (!enabled) return;

    const key = cacheKey();

    // Try cache first (only on first attempt)
    if (useCached && useCache && attempt === 0) {
      const cached = getCache(key);
      if (cached) {
        setData(cached);
        setIsCached(true);
        setError(null);
        // Still fetch in background to update cache
        fetchData(0, false).catch(() => {});
        return;
      }
    }

    setLoading(true);
    setError(null);
    setIsCached(false);

    try {
      const response = await API.get(url, { params });
      const responseData = response.data;

      // Cache successful response
      if (useCache) {
        setCache(key, responseData, cacheTTL);
      }

      setData(responseData);
      setRetryCount(0);
      setError(null);
    } catch (err) {
      const isLastAttempt = attempt >= maxRetries;

      // On final failure, try cache as fallback
      if (isLastAttempt && useCache) {
        const cached = getCache(key);
        if (cached) {
          setData(cached);
          setIsCached(true);
          setError({
            message: 'Using cached data. Connection to server failed.',
            originalError: err,
            cached: true
          });
          setLoading(false);
          return;
        }
      }

      if (isLastAttempt) {
        // Final failure
        setError({
          message: err.response?.data?.message || err.message || 'Failed to load data',
          status: err.response?.status,
          originalError: err
        });
        setData(null);
      } else {
        // Retry with exponential backoff
        const delay = Math.pow(2, attempt) * 1000; // 1s, 2s, 4s
        setRetryCount(attempt + 1);
        
        setTimeout(() => {
          fetchData(attempt + 1, false);
        }, delay);
        return; // Don't set loading to false yet
      }
    } finally {
      setLoading(false);
    }
  }, [url, params, maxRetries, cacheTTL, useCache, enabled, cacheKey]);

  // Serialize params for dependency array
  const paramsString = JSON.stringify(params);

  // Initial fetch
  useEffect(() => {
    fetchData(0, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, paramsString, enabled]); // Re-fetch if URL or params change

  // Manual retry function
  const retry = useCallback(() => {
    setRetryCount(0);
    fetchData(0, false); // Don't use cache on manual retry
  }, [fetchData]);

  return {
    data,
    loading,
    error,
    retry,
    isCached,
    retryCount
  };
}

