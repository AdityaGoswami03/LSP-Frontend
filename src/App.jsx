import { useAuth } from './hooks/useAuth';
import { LoginPage } from './pages/LoginPage';
import { SchedulerPage } from './pages/SchedulerPage';
import './styles/app.css';

function App() {
  const {
    user,
    linkedIn,
    backendOnline,
    backendHealth,
    loading,
    error,
    enterWorkspace,
    loginWithLinkedIn,
    connectLinkedIn,
    disconnectLinkedIn,
    logout,
  } = useAuth();

  if (!user) {
    return (
      <LoginPage
        loading={loading}
        error={error}
        backendOnline={backendOnline}
        onEnterWorkspace={enterWorkspace}
        onLinkedInLogin={loginWithLinkedIn}
        onConnectWithToken={(payload) => connectLinkedIn({ mode: 'token', ...payload })}
      />
    );
  }

  return (
    <SchedulerPage
      user={user}
      linkedIn={linkedIn}
      backendOnline={backendOnline}
      backendHealth={backendHealth}
      authLoading={loading}
      authError={error}
      onConnectLinkedIn={connectLinkedIn}
      onDisconnectLinkedIn={disconnectLinkedIn}
      onLogout={logout}
    />
  );
}

export default App;
