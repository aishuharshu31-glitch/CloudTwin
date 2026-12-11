/**
 * CloudTwin Frontend API Client
 * Interfaces with FastAPI backend at /api
 */

const BASE_URL = '/api';

export async function fetchHealth() {
  const res = await fetch(`${BASE_URL}/health`);
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}

export async function fetchCloudStatus() {
  const res = await fetch(`${BASE_URL}/cloud/status`);
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}

export async function fetchDashboard() {
  const res = await fetch(`${BASE_URL}/dashboard`);
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}

export async function runSimulation(config) {
  const res = await fetch(`${BASE_URL}/simulation/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}

export async function recommendArchitecture(requirements) {
  const res = await fetch(`${BASE_URL}/architecture/recommend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requirements),
  });
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}

export async function evaluateAutoScaling(scalingParams) {
  const res = await fetch(`${BASE_URL}/scaling/recommend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(scalingParams),
  });
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}

export async function estimateCost(costParams) {
  const res = await fetch(`${BASE_URL}/cost/estimate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(costParams),
  });
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}

export async function simulateFailure(failureParams) {
  const res = await fetch(`${BASE_URL}/failure/simulate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(failureParams),
  });
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}

export async function analyzeMigration(migrationParams) {
  const res = await fetch(`${BASE_URL}/migration/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(migrationParams),
  });
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}

export async function fetchHistory(module = null) {
  const url = module ? `${BASE_URL}/history?module=${module}` : `${BASE_URL}/history`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}

export async function fetchHistoryDetail(module, id) {
  const res = await fetch(`${BASE_URL}/history/${module}/${id}`);
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}

export async function deleteHistoryItem(module, id) {
  const res = await fetch(`${BASE_URL}/history/${module}/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
}
