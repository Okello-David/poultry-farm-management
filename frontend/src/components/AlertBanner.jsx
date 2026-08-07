import { useState, useEffect } from 'react';
import { alertsService } from '../services/api';
import { useAuth } from '../context/AuthContext';

// Alerts carry a type and a message from the server; the human-readable heading
// belongs to the client, which is the only side that knows how the app words
// things.
const ALERT_TITLES = {
  mortality: 'Losses above your threshold',
  sick: 'Sick birds in the flock',
  underproduction: 'Laying below the breed standard',
  production_drop: 'Egg collection is falling'
};

// Five minutes, not thirty seconds. Each poll re-evaluates every active flock
// server-side, and alerts are deduplicated per day, so polling harder buys
// nothing and costs a full analytics pass per open tab.
const POLL_INTERVAL_MS = 5 * 60 * 1000;

const SEVERITY = {
  critical: { background: '#dc2626', border: '#b91c1c', icon: '⚠️' },
  warning: { background: '#ea580c', border: '#c2410c', icon: '⚡' },
  info: { background: '#2563eb', border: '#1d4ed8', icon: 'ℹ️' }
};

const AlertBanner = () => {
  const [alerts, setAlerts] = useState([]);
  const { token } = useAuth();

  useEffect(() => {
    if (!token) {
      setAlerts([]);
      return;
    }

    fetchAlerts();
    const interval = setInterval(fetchAlerts, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [token]);

  const fetchAlerts = async () => {
    try {
      const data = await alertsService.list();
      setAlerts(data.alerts || []);
    } catch (error) {
      console.error('Failed to fetch alerts:', error);
    }
  };

  // Acknowledgement is recorded server-side. Dismissing used to only splice
  // local state, so the same alert reappeared on the next poll — the alerts
  // table exists precisely so a dismissal sticks.
  const dismissAlert = async (id) => {
    setAlerts(current => current.filter(alert => alert.id !== id));
    try {
      await alertsService.acknowledge(id);
    } catch (error) {
      console.error('Failed to acknowledge alert:', error);
      fetchAlerts();
    }
  };

  if (alerts.length === 0) return null;

  return (
    <div style={styles.container}>
      {alerts.map(alert => {
        const severity = SEVERITY[alert.severity] || SEVERITY.warning;
        return (
          <div
            key={alert.id}
            style={{
              ...styles.alert,
              background: severity.background,
              borderLeft: `5px solid ${severity.border}`
            }}
          >
            <div style={styles.alertContent}>
              <span style={styles.icon}>{severity.icon}</span>
              <div style={styles.textContent}>
                <strong style={styles.title}>
                  {ALERT_TITLES[alert.alert_type] || alert.alert_type}
                </strong>
                <span style={styles.message}>{alert.message}</span>
                {alert.value != null && alert.threshold != null && (
                  <span style={styles.value}>
                    Current: {alert.value}% | Threshold: {alert.threshold}%
                  </span>
                )}
              </div>
              <button
                onClick={() => dismissAlert(alert.id)}
                style={styles.dismissBtn}
                title="Dismiss this alert"
              >
                ✕
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const styles = {
  container: {
    padding: '10px 0',
    marginBottom: '0.5rem'
  },
  alert: {
    borderRadius: '4px',
    marginBottom: '8px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
  },
  alertContent: {
    display: 'flex',
    alignItems: 'center',
    padding: '12px 16px',
    gap: '12px'
  },
  icon: {
    fontSize: '24px',
    minWidth: '30px'
  },
  textContent: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    gap: '2px'
  },
  title: {
    color: '#fff',
    fontSize: '14px',
    fontWeight: 'bold'
  },
  message: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: '13px'
  },
  value: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: '12px',
    marginTop: '4px'
  },
  dismissBtn: {
    background: 'transparent',
    border: 'none',
    color: '#fff',
    fontSize: '18px',
    cursor: 'pointer',
    padding: '4px 8px',
    opacity: 0.7
  }
};

export default AlertBanner;
