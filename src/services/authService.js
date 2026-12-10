import { BRAND } from '../config/brand';
import { ApiError, request } from './apiClient';

const STORAGE_SESSION_KEY = 'lps_session';
const STORAGE_TOKEN_KEY = 'lps_auth_token';
const STORAGE_LINKEDIN_KEY = 'lps_linkedin_connection';

const DEMO_USER = {
  id: 'usr_libsol_01',
  name: 'SocialOps Operator',
  email: 'ops@liberatingsolution.com',
  role: 'Growth & SocialOps Lead',
  organization: 'Liberating Solution',
};

export function normalizeConnection(conn, connected = true) {
  if (!conn) return null;
  const displayName = conn.accountLabel || conn.name || conn.email || 'LinkedIn Member';
  return {
    id: conn.id || conn._id,
    linkedinId: conn.linkedinId,
    connected: Boolean(connected),
    name: conn.name || displayName,
    accountName: displayName,
    personUrn: conn.personUrn || conn.memberUrn,
    memberUrn: conn.personUrn || conn.memberUrn,
    email: conn.email || '',
    avatarUrl: conn.avatarUrl || '',
    scopes: conn.scopes || [],
    tokenExpiresAt: conn.tokenExpiresAt || null,
    tokenStoredSecurely: true,
  };
}

function userFromConnection(connection) {
  return {
    id: connection.id || connection.linkedinId || 'li_user',
    name: connection.name || connection.accountName || 'LinkedIn Operator',
    email: connection.email || '',
    avatarUrl: connection.avatarUrl || '',
    role: 'LinkedIn OAuth Session',
    organization: 'Liberating Solution',
  };
}

function isSandboxToken(token) {
  return !token || token.startsWith('demo_jwt_');
}

/**
 * Handles LinkedIn OAuth redirect callbacks on page load:
 * - `?connected=true&token=<jwt>` from backend callback redirect
 * - `?oauth_error=<message>` from backend callback error redirect
 * - `/auth/linkedin/callback?code=...&state=...` when frontend origin is used as redirectUri
 */
export async function handleOAuthCallbackOnLoad() {
  const url = new URL(window.location.href);
  const params = url.searchParams;

  const oauthError = params.get('oauth_error') || params.get('error_description') || params.get('error');
  if (oauthError) {
    window.history.replaceState({}, '', '/');
    return { error: oauthError };
  }

  const connected = params.get('connected');
  const token = params.get('token');
  if (connected === 'true' && token) {
    localStorage.setItem(STORAGE_TOKEN_KEY, token);
    window.history.replaceState({}, '', '/');
    const status = await fetchAuthStatus();
    return { ...status, mode: 'api' };
  }

  const code = params.get('code');
  const state = params.get('state');
  if (code && state) {
    const query = new URLSearchParams({ code, state, mode: 'json' }).toString();
    const data = await request(`/auth/linkedin/callback?${query}`, { method: 'GET' });
    const connection = normalizeConnection(data.connection, data.connected);
    const user = userFromConnection(connection);
    saveSession(user, data.token);
    saveLinkedInConnection(connection);
    window.history.replaceState({}, '', '/');
    return { user, connection, mode: 'api' };
  }

  return null;
}

/**
 * Syncs current session & LinkedIn OAuth status from backend `/api/auth/status`.
 */
export async function fetchAuthStatus() {
  const token = localStorage.getItem(STORAGE_TOKEN_KEY);
  if (isSandboxToken(token)) {
    return null;
  }

  try {
    const data = await request('/auth/status', { method: 'GET' });
    const connection = normalizeConnection(data.connection, data.connected);
    const user = userFromConnection(connection);
    saveSession(user, token);
    saveLinkedInConnection(connection);
    return { user, connection, tokenExpired: Boolean(data.tokenExpired) };
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 404)) {
      localStorage.removeItem(STORAGE_TOKEN_KEY);
      localStorage.removeItem(STORAGE_LINKEDIN_KEY);
      return { unauthorized: true };
    }
    throw err;
  }
}

/**
 * Enters the scheduler workspace.
 * When backend is online, users authenticate via LinkedIn OAuth or Access Token,
 * or enter the workspace to configure LinkedIn OAuth in Step 1.
 */
export function enterOperatorWorkspace({ email } = {}) {
  const cleanEmail = email?.trim() || DEMO_USER.email;
  const user = {
    ...DEMO_USER,
    email: cleanEmail,
    name: email?.trim()
      ? cleanEmail.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      : DEMO_USER.name,
  };
  saveSession(user, localStorage.getItem(STORAGE_TOKEN_KEY) || `demo_jwt_${Date.now()}`);
  return { user };
}

/**
 * Initiates LinkedIn OAuth 2.0 flow via backend (`/api/auth/linkedin?mode=json`).
 * Falls back to local sandbox mode only when the backend server is unreachable.
 */
export async function loginWithLinkedInOAuth() {
  try {
    const redirectTo = encodeURIComponent(window.location.origin);
    const data = await request(`/auth/linkedin?mode=json&redirectTo=${redirectTo}`, {
      method: 'GET',
    });
    if (data?.authUrl) {
      window.location.href = data.authUrl;
      return { redirecting: true };
    }
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    // Backend server offline: activate local sandbox demo connection
  }

  saveSession(DEMO_USER, `demo_jwt_${Date.now()}`);
  const connection = saveLinkedInConnection({
    connected: true,
    accountName: 'Liberating Solution Official',
    memberUrn: 'urn:li:organization:libsol-2011',
    clientId: '78xlibsol92oauth',
    scopes: ['openid', 'profile', 'w_member_social'],
    tokenStoredSecurely: true,
    connectedAt: new Date().toISOString(),
  });
  return { user: DEMO_USER, connection, mode: 'sandbox' };
}

/**
 * Connects LinkedIn via:
 * 1) Access token (`POST /api/auth/linkedin/token`), OR
 * 2) Custom OAuth App Credentials (`POST /api/auth/linkedin/oauth-start`), OR
 * 3) Default backend OAuth App (`GET /api/auth/linkedin?mode=json`).
 */
export async function connectLinkedInAccount({
  mode = 'oauth',
  accessToken,
  refreshToken,
  expiresIn,
  clientId,
  clientSecret,
  redirectUri,
  accountName,
}) {
  try {
    if (mode === 'token') {
      const data = await request('/auth/linkedin/token', {
        method: 'POST',
        body: JSON.stringify({
          accessToken: accessToken?.trim(),
          refreshToken: refreshToken?.trim() || undefined,
          expiresIn: expiresIn || undefined,
          accountName: accountName?.trim() || undefined,
        }),
      });
      const connection = normalizeConnection(data.connection, data.connected);
      const user = userFromConnection(connection);
      saveSession(user, data.token);
      saveLinkedInConnection(connection);
      return { user, connection, mode: 'api' };
    }

    if (mode === 'custom_oauth' || (clientId && clientSecret)) {
      const data = await request('/auth/linkedin/oauth-start', {
        method: 'POST',
        body: JSON.stringify({
          clientId: clientId?.trim(),
          clientSecret: clientSecret?.trim(),
          redirectUri:
            redirectUri?.trim() ||
            `${BRAND.apiBaseUrl.replace(/\/api$/, '')}/api/auth/linkedin/callback`,
          accountName: accountName?.trim() || undefined,
          redirectTo: window.location.origin,
        }),
      });
      if (data?.authUrl) {
        window.location.href = data.authUrl;
        return { redirecting: true };
      }
    }

    return await loginWithLinkedInOAuth();
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }

    // Backend server offline: local sandbox connection
    const connection = saveLinkedInConnection({
      connected: true,
      accountName: accountName?.trim() || 'Liberating Solution Official',
      memberUrn: 'urn:li:person:libsol_operator',
      clientId: clientId?.trim() || '78xlibsol92oauth',
      redirectUri: redirectUri?.trim() || `${window.location.origin}/auth/linkedin/callback`,
      scopes: ['openid', 'profile', 'w_member_social'],
      tokenStoredSecurely: true,
      connectedAt: new Date().toISOString(),
    });
    return { connection, mode: 'sandbox' };
  }
}

export async function disconnectLinkedInAccount() {
  try {
    await request('/auth/logout', { method: 'POST' });
  } catch {
    // Clear local state regardless
  }
  localStorage.removeItem(STORAGE_LINKEDIN_KEY);
  const token = localStorage.getItem(STORAGE_TOKEN_KEY);
  if (!isSandboxToken(token)) {
    localStorage.removeItem(STORAGE_TOKEN_KEY);
  }
}

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getStoredLinkedInConnection() {
  try {
    const raw = localStorage.getItem(STORAGE_LINKEDIN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function logoutSession() {
  request('/auth/logout', { method: 'POST' }).catch(() => {});
  localStorage.removeItem(STORAGE_SESSION_KEY);
  localStorage.removeItem(STORAGE_TOKEN_KEY);
  localStorage.removeItem(STORAGE_LINKEDIN_KEY);
}

function saveSession(user, token) {
  localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(user));
  if (token) {
    localStorage.setItem(STORAGE_TOKEN_KEY, token);
  }
}

function saveLinkedInConnection(connection) {
  localStorage.setItem(STORAGE_LINKEDIN_KEY, JSON.stringify(connection));
  return connection;
}
