/**
 * Central API Client for Classroom Examination Monitoring System
 * Handles base URLs, JWT injection, RFC 7807 problem details parsing, and auth expiration.
 */

export const getApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;
  if (envUrl && envUrl.trim() !== '') {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location) {
    const host = window.location.hostname || 'localhost';
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    return `${protocol}//${host}:8000`;
  }
  return 'https://localhost:8000';
};

export const getWsBaseUrl = () => {
  const envWs = import.meta.env.VITE_WS_BASE_URL;
  if (envWs && envWs.trim() !== '') {
    return envWs.trim().replace(/\/+$/, '');
  }
  const envApi = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;
  if (envApi && envApi.trim() !== '') {
    return envApi
      .trim()
      .replace(/\/+$/, '')
      .replace(/^https:\/\//i, 'wss://')
      .replace(/^http:\/\//i, 'ws://');
  }
  if (typeof window !== 'undefined' && window.location) {
    const host = window.location.hostname || 'localhost';
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${host}:8000`;
  }
  return 'wss://localhost:8000';
};

const API_BASE_URL = getApiBaseUrl();

class ApiClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  getToken() {
    return localStorage.getItem('token');
  }

  setToken(token) {
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
  }

  clearAuth() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    const token = this.getToken();
    if (token && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      ...options,
      headers,
    };

    try {
      const response = await fetch(url, config);

      // Handle 204 No Content
      if (response.status === 204) {
        return null;
      }

      const contentType = response.headers.get('content-type') || '';
      let data = null;

      if (contentType.includes('application/json') || contentType.includes('application/problem+json')) {
        data = await response.json();
      } else {
        const text = await response.text();
        data = { message: text };
      }

      if (!response.ok) {
        // Handle Token Expiration or Invalid Token
        if (response.status === 401) {
          const detail = (data?.detail || '').toLowerCase();
          if (detail.includes('expired') || detail.includes('invalid') || detail.includes('credentials')) {
            this.clearAuth();
            window.dispatchEvent(new CustomEvent('auth:expired', { detail: data?.detail || 'Session expired' }));
          }
        }

        // Build structured error preserving RFC 7807 properties
        const error = new Error(
          data?.detail || data?.title || data?.message || `HTTP error ${response.status}: ${response.statusText}`
        );
        error.status = response.status;
        error.data = data;
        error.problem = data; // RFC 7807 problem object
        throw error;
      }

      return data;
    } catch (err) {
      if (!err.status && err.name === 'TypeError' && err.message.includes('fetch')) {
        const netErr = new Error('Network error: Unable to reach monitoring backend server.');
        netErr.status = 0;
        throw netErr;
      }
      throw err;
    }
  }

  get(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'GET' });
  }

  post(endpoint, body, options = {}) {
    return this.request(endpoint, {
      ...options,
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  patch(endpoint, body, options = {}) {
    return this.request(endpoint, {
      ...options,
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  put(endpoint, body, options = {}) {
    return this.request(endpoint, {
      ...options,
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  delete(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'DELETE' });
  }
}

export const api = new ApiClient(API_BASE_URL);
export default api;
