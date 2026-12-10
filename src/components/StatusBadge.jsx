import { POST_STATUS } from '../config/brand';

export function StatusBadge({ status }) {
  const meta = POST_STATUS[status] || POST_STATUS.scheduled;

  return (
    <span className={`status-pill status-${meta.tone}`} title={meta.description}>
      <span className="status-dot" />
      {meta.label}
    </span>
  );
}

