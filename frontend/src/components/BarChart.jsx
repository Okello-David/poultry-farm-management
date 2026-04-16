import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell
} from 'recharts';

const BarChart = ({
  data,
  dataKey,
  xAxisKey = 'name',
  title,
  colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'],
  xAxisLabel,
  yAxisLabel,
  height = 300,
  showGrid = true,
  showLegend = true,
  showTooltip = true,
  layout = 'vertical',
  stacked = false
}) => {
  const bars = Array.isArray(dataKey) ? dataKey : [dataKey];
  
  const getBarColor = (entry, index) => {
    if (typeof colors === 'function') {
      return colors(entry, index);
    }
    if (Array.isArray(colors)) {
      return colors[index % colors.length];
    }
    return colors;
  };

  return (
    <div style={styles.container}>
      {title && <h3 style={styles.title}>{title}</h3>}
      <ResponsiveContainer width="100%" height={height}>
        <RechartsBarChart
          data={data}
          layout={layout}
          margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
        >
          {showGrid && <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />}
          {layout === 'horizontal' ? (
            <>
              <XAxis
                dataKey={xAxisKey}
                tick={{ fontSize: 12 }}
                tickLine={{ stroke: '#9ca3af' }}
                axisLine={{ stroke: '#9ca3af' }}
                label={xAxisLabel ? { value: xAxisLabel, position: 'bottom', offset: 0 } : undefined}
              />
              <YAxis
                tick={{ fontSize: 12 }}
                tickLine={{ stroke: '#9ca3af' }}
                axisLine={{ stroke: '#9ca3af' }}
                label={yAxisLabel ? { value: yAxisLabel, angle: -90, position: 'insideLeft' } : undefined}
              />
            </>
          ) : (
            <>
              <XAxis
                type="number"
                tick={{ fontSize: 12 }}
                tickLine={{ stroke: '#9ca3af' }}
                axisLine={{ stroke: '#9ca3af' }}
              />
              <YAxis
                dataKey={xAxisKey}
                type="category"
                tick={{ fontSize: 12 }}
                tickLine={{ stroke: '#9ca3af' }}
                axisLine={{ stroke: '#9ca3af' }}
                width={100}
              />
            </>
          )}
          {showTooltip && <Tooltip contentStyle={styles.tooltip} />}
          {showLegend && <Legend />}
          {bars.map((key, index) => (
            <Bar
              key={key}
              dataKey={key}
              fill={Array.isArray(colors) ? colors[index % colors.length] : colors}
              stackId={stacked ? 'stack' : undefined}
            >
              {Array.isArray(colors) && data.map((entry, i) => (
                <Cell key={`cell-${i}`} fill={colors[i % colors.length]} />
              ))}
            </Bar>
          ))}
        </RechartsBarChart>
      </ResponsiveContainer>
    </div>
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
  tooltip: {
    backgroundColor: '#fff',
    border: '1px solid #e5e7eb',
    borderRadius: '6px',
    padding: '10px',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)'
  }
};

export default BarChart;