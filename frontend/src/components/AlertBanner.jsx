import { useState, useEffect } from 'react';
import { alertsService } from '../services/api';

const AlertBanner = () => {
  const [alerts, setAlerts] = useState({ alerts: [], hasAlerts: false });
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchAlerts = async () => {
    try {
      const data = await alertsService.getAll();
      setAlerts(data);
    } catch (error) {
      console.error('Failed to fetch alerts:', error);
    }
  };

  const dismissAlert = (index) => {
    const newAlerts = [...alerts.alerts];
    newAlerts.splice(index, 1);
    setAlerts({
      ...alerts,
      alerts: newAlerts,
      hasAlerts: newAlerts.length > 0
    });
  };

  const getSeverityStyles = (severity) => {
    if (severity === 'critical') {
      return {
        background: '#dc2626',
        border: '#b91c1c',
        icon: '⚠️'
      };
    }
    return {
      background: '#ea580c',
      border: '#c2410c',
      icon: '⚡'
    };
  };

  if (!alerts.hasAlerts || !isVisible) {
    return null;
  }

  return (
    <div style={styles.container}>
      {alerts.alerts.map((alert, index) => {
        const styles = getSeverityStyles(alert.severity);
        return (
          <div
            key={`${alert.type}-${index}`}
            style={{
              ...styles.alert,
              background: styles.background,
              borderLeft: `5px solid ${styles.border}`
            }}
          >
            <div style={styles.alertContent}>
              <span style={styles.icon}>{styles.icon}</span>
              <div style={styles.textContent}>
                <strong style={styles.title}>{alert.title}</strong>
                <span style={styles.message}>{alert.message}</span>
                {alert.value && (
                  <span style={styles.value}>
                    Current: {alert.value}% | Threshold: {alert.threshold}%
                  </span>
                )}
              </div>
              <button
                onClick={() => dismissAlert(index)}
                style={styles.dismissBtn}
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
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    padding: '10px',
    background: '#1a1a1a'
  },
  alert: {
    borderRadius: '4px',
    marginBottom: '8px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
    animation: 'slideIn 0.3s ease-out'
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
    opacity: 0.7,
    transition: 'opacity 0.2s'
  }
};

export default AlertBanner;
