import React, { useState, useEffect } from 'react';
import { BrowserRouter, Route, Link, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BatchProvider, useBatch } from './context/BatchContext';
import { ReportFilterProvider } from './context/ReportFilterContext';
import Dashboard from './pages/Dashboard';
import InputForms from './pages/InputForms';
import Reports from './pages/Reports';
import Recommendations from './pages/Recommendations';
import Login from './pages/Login';
import History from './pages/History';
import './styles/index.css';

function BatchSelector() {
  const { batches, selectedBatchId, selectBatch, loading } = useBatch();

  if (loading || batches.length === 0) {
    return null;
  }

  return (
    <div className="batch-selector">
      <label>Select Batch:</label>
      <select 
        value={selectedBatchId || ''} 
        onChange={(e) => selectBatch(e.target.value || null)}
      >
        <option value="">-- Select --</option>
        {batches.map(batch => (
          <option key={batch.id} value={batch.id}>{batch.name}</option>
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
    { path: '/history', label: 'History', icon: '📜' },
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
          <BatchSelector />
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
        <Route exact path="/" component={Dashboard} />
        <Route path="/input" component={InputForms} />
        <Route path="/history" component={History} />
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
        <ReportFilterProvider>
          <BrowserRouter>
            <div className="app-container">
              <AppContent />
            </div>
          </BrowserRouter>
        </ReportFilterProvider>
      </BatchProvider>
    </AuthProvider>
  );
}

export default App;