import axios from 'axios';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/$/, '');
const apiBaseUrl = import.meta.env.DEV ? '/api' : (configuredApiUrl || '/api');
const api = axios.create({ baseURL: apiBaseUrl });

export function assetUrl(url) {
  if (!url || /^(https?:|data:|blob:)/i.test(url)) return url;
  const origin = apiBaseUrl.startsWith('http') ? apiBaseUrl.replace(/\/api$/, '') : '';
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
}

export const tokenStore = {
  get: () => localStorage.getItem('tm_token') || sessionStorage.getItem('tm_token'),
  set: (token, remember) => {
    tokenStore.clear();
    (remember ? localStorage : sessionStorage).setItem('tm_token', token);
  },
  clear: () => {
    localStorage.removeItem('tm_token');
    sessionStorage.removeItem('tm_token');
  },
};

api.interceptors.request.use((config) => {
  const t = tokenStore.get();
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    // An expired or invalid session sends the user back to Login. A failed login attempt must not redirect.
    if (err.response?.status === 401 && !err.config.url.includes('/auth/login')) {
      tokenStore.clear();
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }
    return Promise.reject(err);
  }
);

export const errorMessage = (err) => {
  if (!err.response) return 'Cannot reach the server. Check your connection and try again.';
  const d = err.response.data;
  return d?.details?.[0]?.message || d?.message || 'Something went wrong. Please try again.';
};

// Download a protected file (e.g. CSV) through axios so the auth header is sent.
export async function downloadFile(url, params, fallbackName) {
  const res = await api.get(url, { params, responseType: 'blob' });
  const name = /filename="?([^"]+)"?/.exec(res.headers['content-disposition'] || '')?.[1] || fallbackName;
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
  URL.revokeObjectURL(href);
}

export async function uploadFile(file) {
  const body = new FormData();
  body.append('file', file);
  const { data } = await api.post('/uploads', body);
  return data; // { url, name }
}

export default api;
