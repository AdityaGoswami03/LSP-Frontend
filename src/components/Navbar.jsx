import { BRAND } from '../config/brand';

export function Navbar({ user, backendOnline, backendHealth, onLogout }) {
  const initials = (user?.name || 'LS')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const isDegraded = backendOnline && backendHealth && !backendHealth.healthy;

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <a
          className="navbar-brand"
          href={BRAND.websiteUrl}
          target="_blank"
          rel="noreferrer"
          title="Visit Liberating Solution"
        >
          <img
            src={BRAND.logoWhitePath}
            alt={BRAND.companyName}
            className="navbar-logo"
          />
          <span className="navbar-divider" aria-hidden="true" />
          <div className="navbar-service">
            <span className="navbar-service-title">
              {BRAND.serviceName}
            </span>
          </div>
        </a>

        {user && (
          <div className="navbar-actions">
            <div className="user-pill">
              <span className="user-avatar">{initials}</span>
              <span>{user.name}</span>
            </div>

            <button type="button" className="btn btn-nav-logout" onClick={onLogout}>
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

