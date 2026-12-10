import { Navbar } from '../components/Navbar';
import { PostComposer } from '../components/PostComposer';
import { ScheduledPostsList } from '../components/ScheduledPostsList';
import { WorkerLogsCard } from '../components/WorkerLogsCard';
import { useScheduler } from '../hooks/useScheduler';

export function SchedulerPage({
  user,
  linkedIn,
  backendOnline,
  backendHealth,
  authError,
  onLogout,
}) {
  const schedulerEnabled = !backendOnline || Boolean(linkedIn?.connected);
  const {
    posts,
    logs,
    stats,
    submitting,
    error,
    schedulePost,
    retryPost,
    removePost,
    clearLogs,
    refresh,
  } = useScheduler(schedulerEnabled, backendOnline);

  const combinedError = error || authError;

  return (
    <div className="app-shell">
      <Navbar
        user={user}
        backendOnline={backendOnline}
        backendHealth={backendHealth}
        onLogout={onLogout}
      />

      <main className="page-container">
        <div className="page-header">
          <div>
            <h1>LinkedIn Post Scheduler</h1>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={refresh}
            disabled={!schedulerEnabled}
          >
            Refresh Queue
          </button>
        </div>

        {backendOnline && backendHealth && !backendHealth.healthy && (
          <div className="alert alert-error">
            Backend API is reachable, but dependencies are degraded (MongoDB:{' '}
            <strong>{backendHealth.database}</strong>, Redis:{' '}
            <strong>{backendHealth.redis}</strong>). Ensure Docker Redis and MongoDB are running so
            scheduled jobs can be queued and published.
          </div>
        )}

        {combinedError && <div className="alert alert-error">{combinedError}</div>}

        <section className="stats-strip" aria-label="Queue summary">
          <div className="card stat-card">
            <div>
              <div className="stat-label">Scheduled</div>
              <div className="stat-value">{stats.scheduled}</div>
            </div>
            <span className="status-pill status-scheduled">Queued</span>
          </div>

          <div className="card stat-card">
            <div>
              <div className="stat-label">Processing</div>
              <div className="stat-value">{stats.processing}</div>
            </div>
            <span className="status-pill status-processing">Active</span>
          </div>

          <div className="card stat-card">
            <div>
              <div className="stat-label">Published</div>
              <div className="stat-value">{stats.published}</div>
            </div>
            <span className="status-pill status-published">Done</span>
          </div>

          <div className="card stat-card">
            <div>
              <div className="stat-label">Failed</div>
              <div className="stat-value">{stats.failed}</div>
            </div>
            <span className="status-pill status-failed">Attention</span>
          </div>
        </section>


        <div className="scheduler-grid">
          <PostComposer
            linkedIn={linkedIn}
            user={user}
            linkedInConnected={Boolean(linkedIn?.connected)}
            backendOnline={backendOnline}
            submitting={submitting}
            onSchedule={schedulePost}
          />

          <div className="queue-column">
            <ScheduledPostsList
              posts={posts}
              onRetry={retryPost}
              onDelete={removePost}
            />
          </div>
        </div>

        <WorkerLogsCard logs={logs} onClear={clearLogs} />
      </main>
    </div>
  );
}
