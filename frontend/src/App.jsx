import React, { useState, useEffect } from 'react';
import { BrowserRouter, Route, Link, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BatchProvider, useBatch } from './context/BatchContext';
import Dashboard from './pages/Dashboard';
import InputForms from './pages/InputForms';
import Reports from './pages/Reports';
import Recommendations from './pages/Recommendations';
import Login from './pages/Login';
import AlertBanner from './components/AlertBanner';
import './styles/index.css';

function BatchSelector({ onNavigate }) {
  const { batches, selectedBatchId, selectBatch, loading } = useBatch();

  if (loading) return null;

  // A farm with no flocks needs to be told so *and* told where to make one.
  // This was a bare label, so a new account read "select a flock above" on
  // every form with nothing to select and no route to the form that creates
  // one — which is buried in the last tab of Input Forms.
  if (batches.length === 0) {
    return (
      <div className="batch-selector">
        <label>No flocks yet</label>
        <Link to="/input?tab=batch" className="batch-selector-cta" onClick={onNavigate}>
          Create your first flock
        </Link>
      </div>
    );
  }

  return (
    <div className="batch-selector">
      <label>Select Flock:</label>
      <select
        value={selectedBatchId || ''}
        onChange={(e) => selectBatch(e.target.value || null)}
      >
        <option value="">All flocks</option>
        {batches.map(batch => (
          <option key={batch.id} value={batch.id}>
            {batch.name}{batch.status === 'closed' ? ' (closed)' : ''}
          </option>
        ))}
      </select>
    </div>
  );
}

function Navigation({ sidebarOpen, setSidebarOpen }) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const links = [
    { path: '/', label: 'Dashboard', icon: '📊' },
    { path: '/input', label: 'Input Forms', icon: '📝' },
    { path: '/reports', label: 'Reports', icon: '📈' },
    { path: '/recommendations', label: 'Recommendations', icon: '💡' }
  ];

  return (
    <>
      <button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
        {sidebarOpen ? '✕' : '☰'}
      </button>
      <nav className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="nav-header">
          <h2>🐔 Kayunga</h2>
          <BatchSelector onNavigate={() => setSidebarOpen(false)} />
        </div>
        <ul className="nav-links">
          {links.map(link => (
            <li key={link.path}>
              <Link 
                to={link.path} 
                className={location.pathname === link.path ? 'active' : ''}
                onClick={() => setSidebarOpen(false)}
              >
                <span className="nav-icon">{link.icon}</span>
                <span className="nav-label">{link.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="nav-footer">
          <div className="nav-user">{user?.name || 'User'}</div>
          <button className="btn-logout" onClick={logout}>
            Logout
          </button>
        </div>
      </nav>
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}
    </>
  );
}

function AppContent() {
  const { user, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <>
      <Navigation sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      <main className={`main-content ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <AlertBanner />
        <Route exact path="/" component={Dashboard} />
        <Route path="/input" component={InputForms} />
        <Route path="/reports" component={Reports} />
        <Route path="/recommendations" component={Recommendations} />
      </main>
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <BatchProvider>
        <BrowserRouter>
          <div className="app-container">
            <AppContent />
          </div>
        </BrowserRouter>
      </BatchProvider>
    </AuthProvider>
  );
}

export default App;