import axios from 'axios';

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  timeout: 10000 // 10 second timeout
});

// Request interceptor: attach JWT token
API.interceptors.request.use(
  config => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  error => {
    return Promise.reject(error);
  }
);

// Response interceptor: normalize errors and handle auth
API.interceptors.response.use(
  response => response,
  error => {
    // Handle 401 - unauthorized (token expired/invalid)
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
      return Promise.reject({
        ok: false,
        message: 'Session expired. Please login again.',
        code: 401
      });
    }

    // Handle 429 - rate limit
    if (error.response?.status === 429) {
      return Promise.reject({
        ok: false,
        message: error.response?.data?.message || 'Too many requests. Please try again later.',
        code: 429,
        retryAfter: error.response?.headers['retry-after']
      });
    }

    // Handle network errors
    if (!error.response) {
      return Promise.reject({
        ok: false,
        message: 'Network error. Please check your connection.',
        code: 'NETWORK_ERROR',
        originalError: error
      });
    }

    // Normalize error response
    const normalizedError = {
      ok: false,
      message: error.response?.data?.message || 
               error.response?.data?.error || 
               error.message || 
               'An error occurred',
      code: error.response?.status || 'UNKNOWN',
      status: error.response?.status,
      data: error.response?.data,
      originalError: error
    };

    return Promise.reject(normalizedError);
  }
);

export default API;

