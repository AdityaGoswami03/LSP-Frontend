export function WorkerLogsCard({ logs, onClear }) {
  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            <i class="fa-solid fa-rectangle-list"></i>
            Execution Logs
          </h2>
        </div>

        {logs.length > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>
            Clear Logs
          </button>
        )}
      </div>

      <div className="card-body">
        <div className="logs-console" role="log" aria-live="polite">
          {logs.length === 0 ? (
            <div style={{ color: '#94a3b8' }}>
              [worker] Waiting for scheduled jobs...
            </div>
          ) : (
            logs.map((entry) => (
              <div key={entry.id} className="log-line">
                <span className="log-ts">[{entry.timestamp}]</span>
                <span className={`log-level-${entry.level || 'info'}`}>
                  [{String(entry.level || 'info').toUpperCase()}]
                </span>
                <span>{entry.message}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

