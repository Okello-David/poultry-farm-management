import React, { useState } from 'react';
import { BrowserRouter, Route, Link, useLocation } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import InputForms from './pages/InputForms';
import Reports from './pages/Reports';
import Recommendations from './pages/Recommendations';
import './styles/index.css';

function Navigation({ sidebarOpen, setSidebarOpen }) {
  const location = useLocation();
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
      </nav>
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}
    </>
  );
}

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <BrowserRouter>
      <div className="app-container">
        <Navigation sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
        <main className={`main-content ${sidebarOpen ? 'sidebar-open' : ''}`}>
          <Route exact path="/" component={Dashboard} />
          <Route path="/input" component={InputForms} />
          <Route path="/reports" component={Reports} />
          <Route path="/recommendations" component={Recommendations} />
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
