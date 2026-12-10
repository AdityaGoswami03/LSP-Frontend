import { RETRY_POLICY } from '../config/brand';
import { ApiError, request } from './apiClient';

const STORAGE_POSTS_KEY = 'lps_scheduled_posts';
const STORAGE_LOGS_KEY = 'lps_worker_logs';

/**
 * Generates a deterministic-format idempotency key so duplicate form
 * submissions or worker retries never create duplicate LinkedIn posts.
 */
export function generateIdempotencyKey() {
  const random = Math.random().toString(36).slice(2, 10);
  return `idem_libsol_${Date.now().toString(36)}_${random}`;
}

export function normalizePost(post) {
  if (!post) return null;

  let lastErrorMessage = null;
  let lastErrorMeta = null;

  if (typeof post.lastError === 'string') {
    lastErrorMessage = post.lastError;
  } else if (post.lastError && typeof post.lastError === 'object') {
    lastErrorMeta = post.lastError;
    lastErrorMessage = post.lastError.message || post.lastError.code || 'Publish error';
  }

  return {
    ...post,
    id: post._id || post.id,
    linkedinPostUrn: post.linkedinPostId || post.linkedinPostUrn || null,
    lastErrorMessage,
    lastErrorMeta,
    errorHistory: Array.isArray(post.errorHistory) ? post.errorHistory : [],
  };
}

export async function fetchPosts() {
  try {
    const data = await request('/posts');
    const posts = Array.isArray(data.posts) ? data.posts.map(normalizePost) : [];
    return { posts, logs: data.logs || [], mode: 'api' };
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    return {
      posts: readJson(STORAGE_POSTS_KEY, []),
      logs: readJson(STORAGE_LOGS_KEY, []),
      mode: 'sandbox',
    };
  }
}

export async function createScheduledPost({
  content,
  scheduledAt,
  idempotencyKey,
  simulateTempError = false,
}) {
  try {
    const data = await request('/posts', {
      method: 'POST',
      body: JSON.stringify({ content, scheduledAt, idempotencyKey, simulateTempError }),
    });
    return {
      post: normalizePost(data.post),
      deduplicated: Boolean(data.deduplicated),
      mode: 'api',
    };
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }

    const posts = readJson(STORAGE_POSTS_KEY, []);
    const duplicate = posts.find((p) => p.idempotencyKey === idempotencyKey);
    if (duplicate) {
      appendSandboxLog(
        'warn',
        `Duplicate-post protection triggered for key ${idempotencyKey}; returning existing job ${duplicate.id}.`
      );
      return { post: duplicate, deduplicated: true, mode: 'sandbox' };
    }

    const newPost = {
      id: `post_${Date.now().toString(36)}`,
      content: content.trim(),
      scheduledAt,
      status: 'scheduled',
      attempts: 0,
      maxAttempts: RETRY_POLICY.maxAttempts,
      nextRetryAt: null,
      idempotencyKey,
      linkedinPostUrn: null,
      lastErrorMessage: null,
      errorHistory: [],
      simulateTempError,
      createdAt: new Date().toISOString(),
    };

    const updated = [newPost, ...posts];
    writeJson(STORAGE_POSTS_KEY, updated);
    appendSandboxLog(
      'info',
      `Stored post ${newPost.id} (status=scheduled, runAt=${new Date(scheduledAt).toLocaleTimeString()}, idem=${idempotencyKey}).`
    );

    return { post: newPost, mode: 'sandbox' };
  }
}

export async function retryPostById(postId) {
  try {
    const data = await request(`/posts/${postId}/retry`, { method: 'POST' });
    return { post: normalizePost(data.post), mode: 'api' };
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }

    const posts = readJson(STORAGE_POSTS_KEY, []);
    const updated = posts.map((post) =>
      post.id === postId
        ? {
            ...post,
            status: 'scheduled',
            attempts: 0,
            lastErrorMessage: null,
            nextRetryAt: null,
            scheduledAt: new Date().toISOString(),
            simulateTempError: false,
          }
        : post
    );
    writeJson(STORAGE_POSTS_KEY, updated);
    appendSandboxLog('info', `Manual retry queued for ${postId} (idempotency preserved).`);
    return { post: updated.find((p) => p.id === postId), mode: 'sandbox' };
  }
}

export async function deletePostById(postId) {
  try {
    await request(`/posts/${postId}`, { method: 'DELETE' });
    return { mode: 'api' };
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }

    const posts = readJson(STORAGE_POSTS_KEY, []);
    writeJson(
      STORAGE_POSTS_KEY,
      posts.filter((p) => p.id !== postId)
    );
    appendSandboxLog('info', `Removed job ${postId} from queue.`);
    return { mode: 'sandbox' };
  }
}

export async function clearWorkerLogs(backendOnline) {
  if (backendOnline) {
    await request('/posts/logs', { method: 'DELETE' });
    return [];
  }
  return clearSandboxLogs();
}

/**
 * Local background worker tick used in Sandbox Demo mode so reviewers can
 * watch scheduled -> processing -> retry backoff -> published transitions live.
 */
export function runSandboxWorkerTick() {
  const posts = readJson(STORAGE_POSTS_KEY, []);
  const now = Date.now();
  let changed = false;

  const updated = posts.map((post) => {
    if (post.status === 'published' || post.status === 'failed') {
      return post;
    }

    const dueTime = post.nextRetryAt
      ? new Date(post.nextRetryAt).getTime()
      : new Date(post.scheduledAt).getTime();

    if (post.status === 'scheduled' && dueTime <= now) {
      changed = true;
      appendSandboxLog(
        'info',
        `Worker picked up ${post.id} (attempt ${post.attempts + 1}/${post.maxAttempts}). Status -> processing.`
      );
      return { ...post, status: 'processing' };
    }

    if (post.status === 'processing') {
      changed = true;
      const nextAttempt = post.attempts + 1;

      if (post.simulateTempError && nextAttempt <= 2) {
        const delaySec = RETRY_POLICY.backoffSeconds[nextAttempt - 1] || 5;
        const demoDelayMs = Math.min(delaySec * 1000, 8000);
        const retryAt = new Date(now + demoDelayMs).toISOString();
        appendSandboxLog(
          'warn',
          `LinkedIn 503 Temporary Error on ${post.id} (attempt ${nextAttempt}). Scheduling backoff retry in ${delaySec}s without creating duplicate.`
        );
        return {
          ...post,
          status: 'scheduled',
          attempts: nextAttempt,
          nextRetryAt: retryAt,
          lastErrorMessage: `HTTP 503 Service Unavailable (retry #${nextAttempt} scheduled with ${delaySec}s backoff)`,
        };
      }

      if (nextAttempt > post.maxAttempts) {
        appendSandboxLog('error', `Job ${post.id} exceeded max retries. Status -> failed.`);
        return {
          ...post,
          status: 'failed',
          attempts: nextAttempt,
          lastErrorMessage: 'Max retry attempts reached',
        };
      }

      const urn = `urn:li:share:${Math.floor(7100000000 + Math.random() * 900000000)}`;
      appendSandboxLog(
        'success',
        `Published ${post.id} to LinkedIn (${urn}) using idempotency key ${post.idempotencyKey}.`
      );
      return {
        ...post,
        status: 'published',
        attempts: nextAttempt,
        nextRetryAt: null,
        lastErrorMessage: null,
        linkedinPostUrn: urn,
        publishedAt: new Date().toISOString(),
      };
    }

    return post;
  });

  if (changed) {
    writeJson(STORAGE_POSTS_KEY, updated);
  }

  return {
    posts: updated,
    logs: readJson(STORAGE_LOGS_KEY, []),
  };
}

export function clearSandboxLogs() {
  writeJson(STORAGE_LOGS_KEY, []);
  return [];
}

function appendSandboxLog(level, message) {
  const logs = readJson(STORAGE_LOGS_KEY, []);
  const entry = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString(),
    level,
    message,
  };
  writeJson(STORAGE_LOGS_KEY, [entry, ...logs].slice(0, 50));
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
