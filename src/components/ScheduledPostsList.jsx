import { StatusBadge } from './StatusBadge';

export function ScheduledPostsList({ posts, onRetry, onDelete }) {
  return (
    <section className="card queue-card">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            <i class="fa-solid fa-truck-arrow-right"></i>
            Dispatch Queue &amp; Delivery Status</h2>
        </div>
        <span className="field-hint">{posts.length} post(s)</span>
      </div>

      <div className="card-body">
        {posts.length === 0 ? (
          <div className="empty-state">
            No scheduled LinkedIn posts yet. Compose a post on the left to enqueue a worker job.
          </div>
        ) : (
          <div className="queue-list">
            {posts.map((post) => {
              const errorText = post.lastErrorMessage;
              const canRetry = post.status === 'failed';
              const canDelete = post.status !== 'processing' && post.status !== 'published';

              return (
                <article key={post.id} className="queue-item">
                  <div className="queue-item-top">
                    <StatusBadge status={post.status} />
                    <span className="queue-item-time">
                      Scheduled: {new Date(post.scheduledAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="queue-item-content">{post.content}</p>

                  {errorText && (
                    <div className="alert alert-error" style={{ padding: '6px 10px', fontSize: 12 }}>
                      {errorText}
                      {post.lastErrorMeta?.statusCode ? ` (HTTP ${post.lastErrorMeta.statusCode})` : ''}
                    </div>
                  )}

                  <div className="queue-item-meta">
                    <div>
                      <span className="mono"></span> · Attempts: {post.attempts}/
                      {post.maxAttempts}
                      {post.errorHistory?.length > 0 && (
                        <> · Errors logged: {post.errorHistory.length}</>
                      )}

                    </div>

                    <div className="queue-item-actions">
                      {canRetry && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => onRetry(post.id)}
                        >
                          <i className="fa-solid fa-arrows-rotate" aria-hidden="true" />
                          Retry
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onDelete(post.id)}
                          title="Cancel & delete post from queue"
                        >
                          <i className="fa-regular fa-trash-can" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
