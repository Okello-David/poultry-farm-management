import { useState, useEffect } from 'react';
import { LineChart } from './Charts';
import { analyticsService } from '../services/api';
import { useReportFilters } from '../context/ReportFilterContext';

const ProfitChart = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { getFilterParams } = useReportFilters();

  useEffect(() => {
    fetchData();
  }, [getFilterParams()]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const params = getFilterParams();
      const result = await analyticsService.getProfitTrend(params);
      const chartData = result.map(item => ({
        name: item.date,
        revenue: item.revenue,
        expenses: item.expenses,
        profit: item.profit
      }));
      setData(chartData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={styles.container}>
        <h3 style={styles.title}>Profit Trend</h3>
        <div style={styles.loading}>Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.container}>
        <h3 style={styles.title}>Profit Trend</h3>
        <div style={styles.error}>Error: {error}</div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div style={styles.container}>
        <h3 style={styles.title}>Profit Trend</h3>
        <div style={styles.noData}>No data available</div>
      </div>
    );
  }

  return (
    <LineChart
      data={data}
      dataKey={['revenue', 'expenses', 'profit']}
      xAxisKey="name"
      title="Profit Trend"
      yAxisLabel="Amount ($)"
      colors={['#10b981', '#ef4444', '#3b82f6']}
      height={250}
    />
  );
};

const styles = {
  container: {
    width: '100%',
    padding: '16px',
    backgroundColor: '#fff',
    borderRadius: '8px',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
  },
  title: {
    margin: '0 0 16px 0',
    fontSize: '18px',
    fontWeight: '600',
    color: '#1f2937'
  },
  loading: {
    padding: '40px',
    textAlign: 'center',
    color: '#6b7280'
  },
  error: {
    padding: '40px',
    textAlign: 'center',
    color: '#dc2626'
  },
  noData: {
    padding: '40px',
    textAlign: 'center',
    color: '#6b7280'
  }
};

export default ProfitChart;