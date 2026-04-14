import React, { useState, useEffect } from 'react';
import { recommendationsService } from '../services/api';
import { useBatch } from '../context/BatchContext';
import { formatCurrency, formatDate } from '../utils/format';

function Recommendations() {
  const { selectedBatchId, getSelectedBatch } = useBatch();
  const [recommendations, setRecommendations] = useState(null);
  const [textReport, setTextReport] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [view, setView] = useState('json');

  useEffect(() => {
    loadRecommendations();
  }, [selectedBatchId]);

  const loadRecommendations = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [jsonData, textData] = await Promise.all([
        recommendationsService.getAll(),
        recommendationsService.getText()
      ]);
      
      setRecommendations(jsonData);
      setTextReport(textData);
    } catch (err) {
      setError('Failed to load recommendations. Make sure the backend is running.');
      console.error('Recommendations error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner"></div>
        <p>Loading recommendations...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-error">
        <p>{error}</p>
        <button onClick={loadRecommendations} className="btn btn-primary">Retry</button>
      </div>
    );
  }

  const getPriorityClass = (priority) => {
    switch (priority) {
      case 'high': return 'high';
      case 'medium': return 'medium';
      default: return 'low';
    }
  };

  const stats = recommendations?.current_stats || {};
  const recs = recommendations?.recommendations || [];
  const selectedBatch = getSelectedBatch();

  return (
    <div>
      <div className="page-header">
        <h1>Recommendations {selectedBatch ? `- ${selectedBatch.name}` : ''}</h1>
        <p>AI-powered insights for your poultry farm</p>
      </div>

      <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
        <div className={`stat-card ${recommendations?.high_priority_count > 0 ? 'alert' : ''}`}>
          <h3>High Priority</h3>
          <div className={`stat-value ${recommendations?.high_priority_count > 0 ? 'warning' : ''}`}>
            {recommendations?.high_priority_count || 0}
          </div>
          <div className="stat-detail">Requires attention</div>
        </div>
        <div className="stat-card">
          <h3>Total Recommendations</h3>
          <div className="stat-value">{recommendations?.recommendations_count || 0}</div>
          <div className="stat-detail">Based on your data</div>
        </div>
        <div className="stat-card highlight-revenue">
          <h3>Current Birds</h3>
          <div className="stat-value">{stats.current_birds || 0}</div>
          <div className="stat-detail">Total tracked</div>
        </div>
        <div className={`stat-card ${parseFloat(stats.profit || 0) >= 0 ? 'highlight-profit' : 'highlight-loss'}`}>
          <h3>Net Profit</h3>
          <div className="stat-value">{parseFloat(stats.profit || 0) >= 0 ? '+' : ''}{stats.profit || 0}</div>
          <div className="stat-detail">Margin: {stats.profit_margin || 0}%</div>
        </div>
      </div>

      <div className="form-tabs">
        <button className={view === 'json' ? 'active' : ''} onClick={() => setView('json')}>Structured View</button>
        <button className={view === 'text' ? 'active' : ''} onClick={() => setView('text')}>Text Report</button>
      </div>

      {view === 'json' && (
        <div>
          <div className="section">
            <h2>Current Statistics</h2>
            <div className="metrics-grid">
              <div className="metric-card">
                <span className="metric-label">Mortality Rate</span>
                <span className="metric-value">{stats.mortality_rate || '0%'}</span>
              </div>
              <div className="metric-card">
                <span className="metric-label">Productivity/Bird</span>
                <span className="metric-value">{stats.productivity_per_bird || 0}</span>
              </div>
              <div className="metric-card">
                <span className="metric-label">Total Eggs</span>
                <span className="metric-value">{stats.total_eggs || 0}</span>
              </div>
              <div className="metric-card">
                <span className="metric-label">Revenue</span>
                <span className="metric-value">{formatCurrency(stats.total_revenue)}</span>
              </div>
            </div>
          </div>

          <div className="section">
            <h2>Recommendations ({recs.length})</h2>
            {recs.length === 0 ? (
              <div className="empty-state">
                <p>No recommendations at this time. Your farm is performing well!</p>
              </div>
            ) : (
              <div className="recommendations-list">
                {recs.map((rec, idx) => (
                  <div key={idx} className={`recommendation-card ${getPriorityClass(rec.priority)}`}>
                    <div className="rec-header">
                      <span className={`badge ${getPriorityClass(rec.priority)}`}>
                        {rec.priority?.toUpperCase() || 'LOW'}
                      </span>
                      <span className="rec-category">{rec.category?.toUpperCase() || 'GENERAL'}</span>
                    </div>
                    <h3>{rec.title}</h3>
                    <p className="rec-insight">{rec.insight}</p>
                    {rec.suggestion && (
                      <p className="rec-suggestion">
                        <strong>Suggestion:</strong> {rec.suggestion}
                      </p>
                    )}
                    {rec.action && (
                      <p className="rec-action">
                        <strong>Action:</strong> {rec.action}
                      </p>
                    )}
                    {rec.bird_recommendation && (
                      <p className="rec-birds">
                        <strong>Birds:</strong> {rec.bird_recommendation}
                      </p>
                    )}
                    {rec.calculation && (
                      <div className="rec-calculation">
                        <p><strong>Bird Count Calculation:</strong></p>
                        <ul>
                          <li>Current production: {rec.calculation.current_production}</li>
                          <li>Current rate: {rec.calculation.current_rate}</li>
                          <li>Ideal target: {rec.calculation.ideal_target}</li>
                          <li>Ideal birds needed: {rec.calculation.ideal_birds_needed}</li>
                          <li><strong>Birds to add: {rec.calculation.birds_to_add}</strong></li>
                          <li>{rec.calculation.recommendation}</li>
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {view === 'text' && (
        <div className="section">
          <h2>Text Report</h2>
          <pre className="text-report">{textReport}</pre>
        </div>
      )}
    </div>
  );
}

export default Recommendations;
