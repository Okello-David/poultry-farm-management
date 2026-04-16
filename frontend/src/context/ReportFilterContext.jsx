import { useState, createContext, useContext } from 'react';
import { useBatch } from '../context/BatchContext';

const ReportFilterContext = createContext(null);

export function ReportFilterProvider({ children }) {
  const { batches } = useBatch();
  const [filters, setFilters] = useState({
    batch_id: '',
    start_date: '',
    end_date: ''
  });

  const updateFilter = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    setFilters({
      batch_id: '',
      start_date: '',
      end_date: ''
    });
  };

  const getFilterParams = () => {
    const params = {};
    if (filters.batch_id) params.batch_id = filters.batch_id;
    if (filters.start_date) params.start_date = filters.start_date;
    if (filters.end_date) params.end_date = filters.end_date;
    return params;
  };

  return (
    <ReportFilterContext.Provider value={{
      filters,
      updateFilter,
      clearFilters,
      getFilterParams,
      batches
    }}>
      {children}
    </ReportFilterContext.Provider>
  );
}

export function useReportFilters() {
  const context = useContext(ReportFilterContext);
  if (!context) {
    throw new Error('useReportFilters must be used within ReportFilterProvider');
  }
  return context;
}

export function ReportFilters({ showBatch = true, compact = false }) {
  const { filters, updateFilter, clearFilters, batches } = useReportFilters();

  return (
    <div className={`report-filters ${compact ? 'compact' : ''}`}>
      {showBatch && (
        <div className="filter-group">
          <label>Batch</label>
          <select
            value={filters.batch_id}
            onChange={(e) => updateFilter('batch_id', e.target.value)}
          >
            <option value="">All Batches</option>
            {batches.map(batch => (
              <option key={batch.id} value={batch.id}>{batch.name}</option>
            ))}
          </select>
        </div>
      )}
      <div className="filter-group">
        <label>Start Date</label>
        <input
          type="date"
          value={filters.start_date}
          onChange={(e) => updateFilter('start_date', e.target.value)}
        />
      </div>
      <div className="filter-group">
        <label>End Date</label>
        <input
          type="date"
          value={filters.end_date}
          onChange={(e) => updateFilter('end_date', e.target.value)}
        />
      </div>
      <button className="btn-clear" onClick={clearFilters}>
        Clear
      </button>
    </div>
  );
}