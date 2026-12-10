import { useState } from 'react';
import { generateIdempotencyKey } from '../services/postService';

const MAX_CHARS = 3000;


function toLocalDateTimeValue(date) {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

function getInitials(name) {
  return (name || 'LI')
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function PostComposer({
  linkedIn,
  user,
  linkedInConnected,
  submitting,
  onSchedule,
}) {
  const [content, setContent] = useState('');
  const [scheduledFor, setScheduledFor] = useState(() =>
    toLocalDateTimeValue(new Date(Date.now() + 2 * 60 * 1000))
  );
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey());
  const [simulateTempError, setSimulateTempError] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState('');
  const [feedback, setFeedback] = useState(null);

  const authorName =
    linkedIn?.name || linkedIn?.accountName || user?.name || 'LinkedIn Member';
  const authorAvatarUrl = linkedIn?.avatarUrl || user?.avatarUrl || '';
  const showAvatarImage = Boolean(authorAvatarUrl && failedAvatarUrl !== authorAvatarUrl);
  const authorInitials = getInitials(authorName);

  const charCount = content.length;
  const isOverLimit = charCount > MAX_CHARS;

  function applyQuickOffset(seconds) {
    setScheduledFor(toLocalDateTimeValue(new Date(Date.now() + seconds * 1000)));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!content.trim() || isOverLimit) return;

    setFeedback(null);
    try {
      const isoDate = new Date(scheduledFor).toISOString();
      const result = await onSchedule({
        content,
        scheduledAt: isoDate,
        idempotencyKey,
        simulateTempError,
      });

      setFeedback({
        type: 'success',
        message: result.deduplicated
          ? 'Duplicate-post guard prevented a duplicate job.'
          : 'Post persisted to schedule queue. Background worker will publish at the scheduled time.',
      });
      setContent('');
      setIdempotencyKey(generateIdempotencyKey());
      setSimulateTempError(false);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Unable to schedule post.',
      });
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            <i className="fa-regular fa-clock" aria-hidden="true" />
            Schedule LinkedIn Post
          </h2>

        </div>
      </div>

      <form className="card-body stack" style={{ gap: 16 }} onSubmit={handleSubmit}>
        {feedback && (
          <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            {feedback.message}
          </div>
        )}

        <label className="field">
          <span className="field-label">
            <span>Post Content</span>
            <span className={`char-counter ${charCount > MAX_CHARS * 0.9 ? 'warn' : ''}`}>
              {charCount} / {MAX_CHARS}
            </span>
          </span>
          <textarea
            className="textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your LinkedIn update, announcement, or client case study..."
            required
          />
        </label>

        <div className="field">
          <span className="field-label">
            <span>Scheduled Publish Date &amp; Time</span>
            <span className="field-hint">Local timezone ({Intl.DateTimeFormat().resolvedOptions().timeZone})</span>
          </span>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ flex: '1 1 220px' }}
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              required
            />
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => applyQuickOffset(5)}
              title="Set time to 5 seconds from now to watch worker publish immediately"
            >
              In 5 sec (Demo)
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => applyQuickOffset(60)}
            >
              +1 min
            </button>
          </div>
        </div>

        {/* <div className="idempotency-bar">
          <span>
            <strong>Duplicate-Post Protection:</strong>{' '}
            <code className="mono">{idempotencyKey}</code>
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setIdempotencyKey(generateIdempotencyKey())}
          >
            Regenerate
          </button>
        </div> */}

        {/* <label className="toggle-switch-row">
          <input
            type="checkbox"
            checked={simulateTempError}
            onChange={(e) => setSimulateTempError(e.target.checked)}
          />
          <span>
            Simulate temporary LinkedIn 503 error (demonstrates{' '}
            {backendOnline ? 'BullMQ ' : ''}exponential backoff retries without duplicates)
          </span>
        </label> */}

        {content.trim() && (
          <div className="linkedin-preview">
            <div className="linkedin-preview-head">
              <div className="linkedin-preview-avatar">
                {showAvatarImage ? (
                  <img
                    src={authorAvatarUrl}
                    alt={authorName}
                    className="linkedin-preview-avatar-img"
                    onError={() => setFailedAvatarUrl(authorAvatarUrl)}
                  />
                ) : (
                  authorInitials
                )}
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{authorName}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  LinkedIn Feed Preview · Scheduled for{' '}
                  {new Date(scheduledFor).toLocaleString()}
                </div>
              </div>
            </div>
            <div className="linkedin-preview-body">{content}</div>
          </div>
        )}

        <div className="composer-footer">
          <span className="field-hint">
            {linkedInConnected
              ? 'Ready to dispatch via connected LinkedIn OAuth app.'
              : 'Connect LinkedIn OAuth above first to enable scheduling.'}
          </span>
          <button
            type="submit"
            className="btn btn-linkedin"
            disabled={!linkedInConnected || submitting || isOverLimit || !content.trim()}
          >
            <i className="fa-regular fa-paper-plane" aria-hidden="true" />
            {submitting ? 'Queuing Job...' : 'Schedule LinkedIn Post'}
          </button>

        </div>
      </form>
    </section>
  );
}
