import { useCallback, useEffect, useState } from 'react';
import {
  clearWorkerLogs,
  createScheduledPost,
  deletePostById,
  fetchPosts,
  retryPostById,
  runSandboxWorkerTick,
} from '../services/postService';

export function useScheduler(enabled, backendOnline) {
  const [posts, setPosts] = useState([]);
  const [logs, setLogs] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!enabled) {
      setPosts([]);
      setLogs([]);
      return;
    }
    try {
      const data = await fetchPosts();
      setPosts(data.posts);
      setLogs(data.logs);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load scheduled posts.');
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let active = true;

    fetchPosts()
      .then((data) => {
        if (!active) return;
        setPosts(data.posts);
        setLogs(data.logs);
        setError('');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load scheduled posts.');
      });

    return () => {
      active = false;
    };
  }, [enabled]);

  // Poll backend or run local sandbox worker tick every 2.5 seconds
  useEffect(() => {
    if (!enabled) return undefined;

    const timer = setInterval(async () => {
      if (backendOnline) {
        try {
          const data = await fetchPosts();
          setPosts(data.posts);
          setLogs(data.logs);
        } catch {
          // Keep last known view on transient polling hiccup
        }
      } else {
        const snapshot = runSandboxWorkerTick();
        setPosts(snapshot.posts);
        setLogs(snapshot.logs);
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [enabled, backendOnline]);

  async function schedulePost(payload) {
    setSubmitting(true);
    setError('');
    try {
      const res = await createScheduledPost(payload);
      await refresh();
      return res;
    } catch (err) {
      setError(err.message || 'Failed to schedule post.');
      throw err;
    } finally {
      setSubmitting(false);
    }
  }

  async function retryPost(postId) {
    setError('');
    try {
      await retryPostById(postId);
      await refresh();
    } catch (err) {
      setError(err.message || 'Failed to retry post.');
    }
  }

  async function removePost(postId) {
    setError('');
    try {
      await deletePostById(postId);
      await refresh();
    } catch (err) {
      setError(err.message || 'Failed to remove post.');
    }
  }

  async function clearLogs() {
    setError('');
    try {
      const cleared = await clearWorkerLogs(backendOnline);
      setLogs(cleared);
    } catch (err) {
      setError(err.message || 'Failed to clear logs.');
    }
  }

  const visiblePosts = enabled ? posts : [];
  const visibleLogs = enabled ? logs : [];

  const stats = {
    total: visiblePosts.length,
    scheduled: visiblePosts.filter((p) => p.status === 'scheduled').length,
    processing: visiblePosts.filter((p) => p.status === 'processing').length,
    published: visiblePosts.filter((p) => p.status === 'published').length,
    failed: visiblePosts.filter((p) => p.status === 'failed').length,
  };

  return {
    posts: visiblePosts,
    logs: visibleLogs,
    stats,
    submitting,
    error,
    setError,
    schedulePost,
    retryPost,
    removePost,
    clearLogs,
    refresh,
  };
}
