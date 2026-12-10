import { useEffect, useState } from 'react';
import { checkBackendHealth } from '../services/apiClient';
import {
  connectLinkedInAccount,
  disconnectLinkedInAccount,
  enterOperatorWorkspace,
  fetchAuthStatus,
  getStoredLinkedInConnection,
  getStoredSession,
  handleOAuthCallbackOnLoad,
  loginWithLinkedInOAuth,
  logoutSession,
} from '../services/authService';

export function useAuth() {
  const [user, setUser] = useState(() => getStoredSession());
  const [linkedIn, setLinkedIn] = useState(() => getStoredLinkedInConnection());
  const [backendHealth, setBackendHealth] = useState({
    reachable: false,
    healthy: false,
    database: 'unknown',
    redis: 'unknown',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      const health = await checkBackendHealth();
      if (!mounted) return;
      setBackendHealth(health);

      if (health.reachable) {
        try {
          const callbackResult = await handleOAuthCallbackOnLoad();
          if (!mounted) return;

          if (callbackResult?.error) {
            setError(`LinkedIn OAuth error: ${callbackResult.error}`);
            return;
          }

          if (callbackResult?.user) {
            setUser(callbackResult.user);
            setLinkedIn(callbackResult.connection);
            return;
          }

          const status = await fetchAuthStatus();
          if (!mounted) return;

          if (status?.unauthorized) {
            setLinkedIn(null);
          } else if (status?.user) {
            setUser(status.user);
            setLinkedIn(status.connection);
          }
        } catch (err) {
          if (mounted) {
            setError(err.message || 'Could not verify LinkedIn session.');
          }
        }
      }
    }

    initialize();
    return () => {
      mounted = false;
    };
  }, []);

  function enterWorkspace(credentials) {
    setError('');
    const result = enterOperatorWorkspace(credentials);
    setUser(result.user);
    return result;
  }

  async function loginWithLinkedIn() {
    setLoading(true);
    setError('');
    try {
      const result = await loginWithLinkedInOAuth();
      if (!result.redirecting) {
        setUser(result.user);
        setLinkedIn(result.connection);
      }
      return result;
    } catch (err) {
      setError(err.message || 'LinkedIn OAuth failed.');
      throw err;
    } finally {
      setLoading(false);
    }
  }

  async function connectLinkedIn(payload) {
    setLoading(true);
    setError('');
    try {
      const result = await connectLinkedInAccount(payload);
      if (!result.redirecting) {
        if (result.user) setUser(result.user);
        setLinkedIn(result.connection);
      }
      return result;
    } catch (err) {
      setError(err.message || 'Failed to connect LinkedIn account.');
      throw err;
    } finally {
      setLoading(false);
    }
  }

  async function disconnectLinkedIn() {
    await disconnectLinkedInAccount();
    setLinkedIn(null);
  }

  function logout() {
    logoutSession();
    setUser(null);
    setLinkedIn(null);
  }

  return {
    user,
    linkedIn,
    backendOnline: backendHealth.reachable,
    backendHealth,
    loading,
    error,
    setError,
    enterWorkspace,
    loginWithLinkedIn,
    connectLinkedIn,
    disconnectLinkedIn,
    logout,
  };
}
