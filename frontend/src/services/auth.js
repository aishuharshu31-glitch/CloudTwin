/**
 * Optional Cognito Hosted UI Authorization Code + PKCE client.
 * Tokens stay in module memory (never localStorage, URLs, or Vite env variables).
 */
let accessToken = null;
let expiresAt = 0;

export function getCognitoConfig() {
  const domain = import.meta.env.VITE_COGNITO_DOMAIN?.trim();
  const clientId = import.meta.env.VITE_COGNITO_APP_CLIENT_ID?.trim();
  const redirectUri = import.meta.env.VITE_COGNITO_REDIRECT_URI?.trim();
  const logoutUri = import.meta.env.VITE_COGNITO_LOGOUT_URI?.trim();
  if (![domain, clientId, redirectUri, logoutUri].some(Boolean)) return null;
  if (![domain, clientId, redirectUri, logoutUri].every(Boolean)) {
    throw new Error('Cognito sign-in configuration is incomplete. Set domain, app client ID, callback URL, and sign-out URL.');
  }
  const parsedDomain = new URL(domain);
  if (parsedDomain.protocol !== 'https:' && parsedDomain.hostname !== 'localhost') {
    throw new Error('Cognito domain must use HTTPS.');
  }
  return { domain: domain.replace(/\/$/, ''), clientId, redirectUri, logoutUri };
}

function randomUrlSafe(bytes = 32) {
  const values = crypto.getRandomValues(new Uint8Array(bytes));
  let binary = '';
  values.forEach((value) => { binary += String.fromCharCode(value); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function pkceChallenge(verifier) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  let binary = '';
  new Uint8Array(digest).forEach((value) => { binary += String.fromCharCode(value); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function hasAccessToken() {
  return Boolean(accessToken && expiresAt > Date.now() + 30_000);
}

export function getAccessToken() {
  return hasAccessToken() ? accessToken : null;
}

export async function beginCognitoLogin() {
  const config = getCognitoConfig();
  if (!config) throw new Error('Cognito sign-in is not configured.');
  const verifier = randomUrlSafe(48);
  const state = randomUrlSafe(32);
  sessionStorage.setItem('cloudtwin.pkce.verifier', verifier);
  sessionStorage.setItem('cloudtwin.pkce.state', state);
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope: 'openid email',
    state,
    code_challenge_method: 'S256',
    code_challenge: await pkceChallenge(verifier),
  });
  window.location.assign(`${config.domain}/oauth2/authorize?${params.toString()}`);
}

/** Completes an OAuth callback; returns true only when a callback was handled. */
export async function completeCognitoCallback() {
  const currentUrl = new URL(window.location.href);
  const code = currentUrl.searchParams.get('code');
  const oauthError = currentUrl.searchParams.get('error');
  if (!code && !oauthError) return false;

  const config = getCognitoConfig();
  if (!config) throw new Error('Received a sign-in callback but Cognito is not configured.');
  if (oauthError) {
    const description = currentUrl.searchParams.get('error_description');
    window.history.replaceState({}, document.title, currentUrl.pathname);
    throw new Error(description || 'Cognito sign-in was not completed.');
  }

  const expectedState = sessionStorage.getItem('cloudtwin.pkce.state');
  const verifier = sessionStorage.getItem('cloudtwin.pkce.verifier');
  sessionStorage.removeItem('cloudtwin.pkce.state');
  sessionStorage.removeItem('cloudtwin.pkce.verifier');
  if (!expectedState || currentUrl.searchParams.get('state') !== expectedState || !verifier) {
    window.history.replaceState({}, document.title, currentUrl.pathname);
    throw new Error('Sign-in state verification failed. Please try again.');
  }

  window.history.replaceState({}, document.title, currentUrl.pathname);
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: config.clientId,
    code,
    redirect_uri: config.redirectUri,
    code_verifier: verifier,
  });
  const response = await fetch(`${config.domain}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!response.ok) throw new Error('Cognito could not exchange the sign-in code. Check the app client callback settings.');
  const result = await response.json();
  if (!result.access_token || result.token_type?.toLowerCase() !== 'bearer') {
    throw new Error('Cognito did not return a usable access token.');
  }
  accessToken = result.access_token;
  expiresAt = Date.now() + Math.max(0, Number(result.expires_in || 0)) * 1000;
  return true;
}

export function clearCognitoSession() {
  accessToken = null;
  expiresAt = 0;
}

export function beginCognitoLogout() {
  const config = getCognitoConfig();
  clearCognitoSession();
  if (!config) return;
  const params = new URLSearchParams({ client_id: config.clientId, logout_uri: config.logoutUri });
  window.location.assign(`${config.domain}/logout?${params.toString()}`);
}
