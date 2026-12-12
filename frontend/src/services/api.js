import { getAccessToken } from './auth';

/**
 * CloudTwin API client.
 *
 * Set VITE_API_BASE_URL to the backend origin plus `/api` for a deployed frontend,
 * for example `https://api.example.invalid/api`. Local development defaults to
 * same-origin `/api`, which Vite proxies to FastAPI on 127.0.0.1:8000.
 */
const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
export const API_BASE_URL = (configuredBaseUrl || '/api').replace(/\/+$/, '');
export const isRemoteApi = API_BASE_URL.startsWith('https://');

async function request(path, options = {}) {
  let response;
  try {
    const accessToken = getAccessToken();
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Network request failed';
    throw new Error(`CloudTwin API is unreachable at ${API_BASE_URL}. Check the backend URL and network connection. (${detail})`);
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text().catch(() => '');

  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('cloudtwin:auth-required'));
    const detail = typeof payload === 'string'
      ? payload
      : payload?.detail || payload?.message || response.statusText;
    throw new Error(`CloudTwin API request failed (${response.status}): ${detail || 'Unexpected response'}`);
  }
  return payload;
}

function post(path, value) {
  return request(path, { method: 'POST', body: JSON.stringify(value) });
}

export const fetchHealth = () => request('/health');
export const fetchCloudStatus = () => request('/cloud/status');
export const fetchDashboard = () => request('/dashboard');
export const runSimulation = (config) => post('/simulation/run', config);
export const recommendArchitecture = (requirements) => post('/architecture/recommend', requirements);
export const evaluateAutoScaling = (scalingParams) => post('/scaling/recommend', scalingParams);
export const estimateCost = (costParams) => post('/cost/estimate', costParams);
export const simulateFailure = (failureParams) => post('/failure/simulate', failureParams);
export const analyzeMigration = (migrationParams) => post('/migration/analyze', migrationParams);

export function fetchHistory(module = null) {
  const query = module ? `?${new URLSearchParams({ module })}` : '';
  return request(`/history${query}`);
}

export const fetchHistoryDetail = (module, id) =>
  request(`/history/${encodeURIComponent(module)}/${encodeURIComponent(id)}`);

export const deleteHistoryItem = (module, id) =>
  request(`/history/${encodeURIComponent(module)}/${encodeURIComponent(id)}`, { method: 'DELETE' });
