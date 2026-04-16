import { useState, useMemo } from 'react';

const DataTable = ({ 
  data = [], 
  columns = [], 
  keyField = 'id',
  pageSize = 10,
  sortable = true,
  emptyMessage = 'No data available'
}) => {
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [currentPage, setCurrentPage] = useState(1);

  const sortedData = useMemo(() => {
    if (!sortConfig.key) return data;
    
    return [...data].sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];
      
      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;
      
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
      }
      
      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();
      return sortConfig.direction === 'asc' 
        ? aStr.localeCompare(bStr) 
        : bStr.localeCompare(aStr);
    });
  }, [data, sortConfig]);

  const totalPages = Math.ceil(sortedData.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedData = sortedData.slice(startIndex, startIndex + pageSize);

  const handleSort = (key) => {
    if (!sortable) return;
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
    setCurrentPage(1);
  };

  const renderCell = (row, column) => {
    if (column.render) {
      return column.render(row);
    }
    return row[column.key] ?? '-';
  };

  if (!data || data.length === 0) {
    return (
      <div style={styles.empty}>
        {emptyMessage}
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.tableWrapper}>
        <table style={styles.table}>
          <thead>
            <tr>
              {columns.map((col, idx) => (
                <th 
                  key={idx} 
                  style={{ ...styles.th, ...col.thStyle }}
                  onClick={() => sortable && col.sortable !== false && handleSort(col.key)}
                >
                  <div style={styles.thContent}>
                    {col.title}
                    {sortable && col.sortable !== false && sortConfig.key === col.key && (
                      <span style={styles.sortIcon}>
                        {sortConfig.direction === 'asc' ? ' ▲' : ' ▼'}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginatedData.map((row, rowIdx) => (
              <tr key={row[keyField] || rowIdx} style={styles.tr}>
                {columns.map((col, colIdx) => (
                  <td key={colIdx} style={{ ...styles.td, ...col.tdStyle }}>
                    {renderCell(row, col)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div style={styles.pagination}>
          <span style={styles.pageInfo}>
            Showing {startIndex + 1} to {Math.min(startIndex + pageSize, sortedData.length)} of {sortedData.length} entries
          </span>
          <div style={styles.pageButtons}>
            <button
              style={{ ...styles.pageBtn, ...(currentPage === 1 ? styles.pageBtnDisabled : {}) }}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (currentPage <= 3) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = currentPage - 2 + i;
              }
              return (
                <button
                  key={pageNum}
                  style={{ 
                    ...styles.pageBtn,
                    ...(currentPage === pageNum ? styles.pageBtnActive : {})
                  }}
                  onClick={() => setCurrentPage(pageNum)}
                >
                  {pageNum}
                </button>
              );
            })}
            <button
              style={{ ...styles.pageBtn, ...(currentPage === totalPages ? styles.pageBtnDisabled : {}) }}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  container: {
    width: '100%',
    overflow: 'hidden'
  },
  tableWrapper: {
    overflowX: 'auto'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    minWidth: '600px'
  },
  th: {
    backgroundColor: '#f8fafc',
    padding: '12px 16px',
    textAlign: 'left',
    fontWeight: '600',
    fontSize: '14px',
    color: '#475569',
    borderBottom: '2px solid #e2e8f0',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    userSelect: 'none'
  },
  thContent: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px'
  },
  sortIcon: {
    fontSize: '10px',
    color: '#3b82f6'
  },
  tr: {
    borderBottom: '1px solid #f1f5f9'
  },
  td: {
    padding: '12px 16px',
    fontSize: '14px',
    color: '#334155'
  },
  empty: {
    padding: '40px',
    textAlign: 'center',
    color: '#64748b',
    backgroundColor: '#f8fafc',
    borderRadius: '8px'
  },
  pagination: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px',
    flexWrap: 'wrap',
    gap: '10px'
  },
  pageInfo: {
    fontSize: '14px',
    color: '#64748b'
  },
  pageButtons: {
    display: 'flex',
    gap: '4px'
  },
  pageBtn: {
    padding: '6px 12px',
    fontSize: '14px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#fff',
    color: '#475569',
    borderRadius: '4px',
    cursor: 'pointer',
    transition: 'all 0.2s'
  },
  pageBtnActive: {
    backgroundColor: '#3b82f6',
    color: '#fff',
    borderColor: '#3b82f6'
  },
  pageBtnDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed'
  }
};

export default DataTable;