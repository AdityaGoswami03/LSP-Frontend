import { useState } from 'react';
import { BRAND } from '../config/brand';

export function LinkedInConnectCard({
  linkedIn,
  backendOnline,
  loading,
  onConnect,
  onDisconnect,
}) {
  const defaultCallbackUri = `${BRAND.apiBaseUrl.replace(/\/api$/, '')}/api/auth/linkedin/callback`;
  const [activePanel, setActivePanel] = useState(null); // null | 'oauth' | 'token'
  const [clientId, setClientId] = useState(linkedIn?.clientId || '');
  const [clientSecret, setClientSecret] = useState('');
  const [accountName, setAccountName] = useState(linkedIn?.accountName || 'Liberating Solution Official');
  const [redirectUri, setRedirectUri] = useState(defaultCallbackUri);
  const [accessToken, setAccessToken] = useState('');
  const [refreshToken, setRefreshToken] = useState('');
  const [formError, setFormError] = useState('');

  async function handleOAuthSubmit(e) {
    e.preventDefault();
    setFormError('');
    try {
      await onConnect({
        mode: 'custom_oauth',
        clientId,
        clientSecret,
        redirectUri,
        accountName,
      });
      setActivePanel(null);
      setClientSecret('');
    } catch (err) {
      setFormError(err.message || 'Failed to initiate LinkedIn OAuth.');
    }
  }

  async function handleTokenSubmit(e) {
    e.preventDefault();
    setFormError('');
    try {
      await onConnect({
        mode: 'token',
        accessToken,
        refreshToken: refreshToken || undefined,
        accountName,
      });
      setActivePanel(null);
      setAccessToken('');
      setRefreshToken('');
    } catch (err) {
      setFormError(err.message || 'Failed to verify LinkedIn access token.');
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            <i className="fa-brands fa-linkedin" aria-hidden="true" />
            1. LinkedIn OAuth Connection
          </h2>
          <p className="card-subtitle">
            OAuth 2.0 credentials &amp; AES-256-GCM encrypted token vault for automated publishing
          </p>
        </div>
        <span className={`status-pill ${linkedIn?.connected ? 'status-published' : 'status-failed'}`}>
          <span className="status-dot" />
          {linkedIn?.connected ? 'Connected' : 'Not Connected'}
        </span>
      </div>

      <div className="card-body">
        {formError && (
          <div className="alert alert-error" style={{ marginBottom: 12 }}>
            {formError}
          </div>
        )}

        <div className="oauth-row">
          <div className="oauth-identity">
            <div className="oauth-badge">
              <i className="fa-brands fa-linkedin fa-lg" aria-hidden="true" />
            </div>
            <div className="oauth-meta">
              <strong>
                {linkedIn?.connected ? linkedIn.accountName : 'No LinkedIn Account Connected'}
              </strong>
              <span>
                {linkedIn?.connected
                  ? `URN: ${linkedIn.memberUrn} · Scopes: ${(linkedIn.scopes || []).join(', ')}`
                  : backendOnline
                    ? 'Connect via LinkedIn OAuth 2.0, custom OAuth keys, or an access token'
                    : 'Connect a demo LinkedIn profile to test scheduling in Local Sandbox'}
              </span>
            </div>
          </div>

          <div className="queue-item-actions">
            {linkedIn?.connected ? (
              <>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setActivePanel((p) => (p === 'oauth' ? null : 'oauth'))}
                >
                  {activePanel === 'oauth' ? 'Hide OAuth Form' : 'Update OAuth'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setActivePanel((p) => (p === 'token' ? null : 'token'))}
                >
                  {activePanel === 'token' ? 'Hide Token Form' : 'Update Token'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onDisconnect}
                >
                  Disconnect
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-linkedin btn-sm"
                  disabled={loading}
                  onClick={() => onConnect({ mode: 'oauth', accountName })}
                >
                  <i className="fa-brands fa-linkedin" aria-hidden="true" />
                  Connect with LinkedIn OAuth
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setActivePanel((p) => (p === 'oauth' ? null : 'oauth'))}
                >
                  {activePanel === 'oauth' ? 'Hide OAuth Keys' : 'Enter OAuth Keys'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setActivePanel((p) => (p === 'token' ? null : 'token'))}
                >
                  {activePanel === 'token' ? 'Hide Token' : 'Paste Access Token'}
                </button>
              </>
            )}
          </div>
        </div>

        {linkedIn?.connected && (
          <div className="token-vault-note">
            <i className="fa-solid fa-shield-halved" aria-hidden="true" />
            <span>
              Access &amp; refresh tokens encrypted with AES-256-GCM in MongoDB (LSP-db)
              {linkedIn.tokenExpiresAt
                ? ` · Expires ${new Date(linkedIn.tokenExpiresAt).toLocaleDateString()}`
                : ''}
              .
            </span>
          </div>
        )}

        {activePanel === 'oauth' && (
          <form onSubmit={handleOAuthSubmit} className="oauth-credentials-grid">
            <label className="field">
              <span className="field-label">Account / Page Label</span>
              <input
                className="input"
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Liberating Solution Official"
              />
            </label>

            <label className="field">
              <span className="field-label">LinkedIn Client ID</span>
              <input
                className="input mono"
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="e.g. 78abc123xyz"
                required
              />
            </label>

            <label className="field">
              <span className="field-label">LinkedIn Client Secret</span>
              <input
                className="input mono"
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder="••••••••••••"
                required
              />
            </label>

            <label className="field">
              <span className="field-label">OAuth Redirect URI</span>
              <input
                className="input mono"
                type="text"
                value={redirectUri}
                onChange={(e) => setRedirectUri(e.target.value)}
                required
              />
            </label>

            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setActivePanel(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
                {loading ? 'Redirecting...' : 'Authorize via LinkedIn'}
              </button>
            </div>
          </form>
        )}

        {activePanel === 'token' && (
          <form onSubmit={handleTokenSubmit} className="oauth-credentials-grid">
            <label className="field">
              <span className="field-label">Account Label (Optional)</span>
              <input
                className="input"
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Personal / Company Profile"
              />
            </label>

            <label className="field">
              <span className="field-label">LinkedIn OAuth Access Token</span>
              <input
                className="input mono"
                type="password"
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                placeholder="AQV..."
                required
              />
            </label>

            <label className="field" style={{ gridColumn: '1 / -1' }}>
              <span className="field-label">Refresh Token (Optional)</span>
              <input
                className="input mono"
                type="password"
                value={refreshToken}
                onChange={(e) => setRefreshToken(e.target.value)}
                placeholder="Optional OAuth refresh token"
              />
            </label>

            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setActivePanel(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
                {loading ? 'Verifying...' : 'Verify & Store Encrypted Token'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

