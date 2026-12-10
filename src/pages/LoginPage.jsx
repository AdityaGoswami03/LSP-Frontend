import { useState } from 'react';
import { Navbar } from '../components/Navbar';
import { BRAND } from '../config/brand';

export function LoginPage({
  loading,
  error,
  onEnterWorkspace,
  onLinkedInLogin,
  onConnectWithToken,
}) {
  const [showTokenForm, setShowTokenForm] = useState(false);
  const [accessToken, setAccessToken] = useState('');
  const [localError, setLocalError] = useState('');

  async function handleTokenSubmit(e) {
    e.preventDefault();
    setLocalError('');
    try {
      await onConnectWithToken({ accessToken });
    } catch (err) {
      setLocalError(err.message || 'Invalid LinkedIn access token.');
    }
  }

  const displayError = localError || error;

  return (
    <div className="app-shell">
      <Navbar />

      <div className="login-layout">
        <main className="login-form-panel">
          <section className="card login-card">
            <div className="login-card-header">
              <h2>Operator Sign In</h2>
              <p>Access the {BRAND.companyName} LinkedIn Post Scheduler</p>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 16,
                fontSize: 12,
                color: 'var(--text-muted)',
              }}
            >
            </div>

            {displayError && (
              <div className="alert alert-error" style={{ marginBottom: 16 }}>
                {displayError}
              </div>
            )}

            <button
              type="button"
              className="btn btn-linkedin"
              style={{ width: '100%' }}
              disabled={loading}
              onClick={onLinkedInLogin}
            >
              <i className="fa-brands fa-linkedin" aria-hidden="true" />
              {loading ? 'Connecting to LinkedIn...' : 'Continue with LinkedIn OAuth'}
            </button>

            <div className="divider-row">or connect with access token / credentials</div>

            <div className="stack" style={{ gap: 10 }}>
              <button
                type="button"
                className="btn btn-outline"
                style={{ width: '100%' }}
                onClick={() => setShowTokenForm((v) => !v)}
              >
                {showTokenForm ? 'Hide Access Token Form' : 'Use LinkedIn OAuth Access Token'}
              </button>

              {showTokenForm && (
                <form className="login-form" onSubmit={handleTokenSubmit}>
                  <label className="field">
                    <span className="field-label">LinkedIn Access Token</span>
                    <input
                      className="input mono"
                      type="password"
                      value={accessToken}
                      onChange={(e) => setAccessToken(e.target.value)}
                      placeholder="Paste OAuth 2.0 Bearer access token"
                      required
                    />
                  </label>
                  <button type="submit" className="btn btn-primary" disabled={loading || !accessToken.trim()}>
                    {loading ? 'Verifying Token...' : 'Verify & Open Scheduler'}
                  </button>
                </form>
              )}
            </div>

            <div className="demo-helper">
              <span>Enter Dummy OAuth keys or explore UI?</span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onEnterWorkspace({ email: 'ops@liberatingsolution.com' })}
              >
                Dummy Workspace
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
