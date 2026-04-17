import { useState, useEffect } from 'react';
import DataTable from '../components/DataTable';
import { historyService } from '../services/api';
import { useBatch } from '../context/BatchContext';
import { useReportFilters } from '../context/ReportFilterContext';
import { formatCurrency, formatDate } from '../utils/format';

function History() {
  const [activeTab, setActiveTab] = useState('eggs');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const { selectedBatchId } = useBatch();
  const { getFilterParams } = useReportFilters();

  const tabs = [
    { id: 'eggs', label: 'Eggs', icon: '🥚' },
    { id: 'feed', label: 'Feed', icon: '🌾' },
    { id: 'husks', label: 'Husks', icon: '🌬️' },
    { id: 'treatments', label: 'Treatments', icon: '💊' },
    { id: 'expenses', label: 'Expenses', icon: '💸' },
    { id: 'birdSales', label: 'Bird Sales', icon: '🐔' }
  ];

  useEffect(() => {
    fetchData();
  }, [activeTab, selectedBatchId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const params = getFilterParams();
      let result;
      switch (activeTab) {
        case 'eggs':
          result = await historyService.getEggs(params);
          break;
        case 'feed':
          result = await historyService.getFeed(params);
          break;
        case 'husks':
          result = await historyService.getHusks(params);
          break;
        case 'treatments':
          result = await historyService.getTreatments(params);
          break;
        case 'expenses':
          result = await historyService.getExpenses(params);
          break;
        case 'birdSales':
          result = await historyService.getBirdSales(params);
          break;
        default:
          result = [];
      }
      setData(result || []);
    } catch (err) {
      console.error('Error fetching history data:', err);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const getSearchableFields = () => {
    switch (activeTab) {
      case 'eggs':
        return ['production_date', 'notes'];
      case 'feed':
        return ['feed_date', 'feed_type', 'supplier', 'notes'];
      case 'husks':
        return ['husks_date', 'notes'];
      case 'treatments':
        return ['treatment_date', 'name', 'notes'];
      case 'expenses':
        return ['expense_date', 'expense_type', 'description', 'notes'];
      case 'birdSales':
        return ['sale_date', 'buyer_name', 'notes'];
      default:
        return [];
    }
  };

  const filteredData = searchTerm
    ? data.filter(row => {
        const searchLower = searchTerm.toLowerCase();
        return getSearchableFields().some(field => {
          const value = row[field];
          if (value === null || value === undefined) return false;
          return String(value).toLowerCase().includes(searchLower);
        });
      })
    : data;

  const getColumns = () => {
    switch (activeTab) {
      case 'eggs':
        return [
          { key: 'production_date', title: 'Date', render: (r) => formatDate(r.production_date) },
          { key: 'eggs_collected', title: 'Collected' },
          { key: 'eggs_sold', title: 'Sold' },
          { key: 'broken_eggs', title: 'Broken' },
          { key: 'price_per_egg', title: 'Price/Egg', render: (r) => formatCurrency(r.price_per_egg || 0) },
          { key: 'total_revenue', title: 'Revenue', render: (r) => formatCurrency(r.total_revenue || 0) },
          { key: 'notes', title: 'Notes' }
        ];
      case 'feed':
        return [
          { key: 'feed_date', title: 'Date', render: (r) => formatDate(r.feed_date) },
          { key: 'feed_type', title: 'Feed Type' },
          { key: 'quantity_kg', title: 'Quantity (kg)' },
          { key: 'cost', title: 'Cost', render: (r) => formatCurrency(r.cost || 0) },
          { key: 'notes', title: 'Notes' }
        ];
      case 'husks':
        return [
          { key: 'husks_date', title: 'Date', render: (r) => formatDate(r.husks_date) },
          { key: 'quantity', title: 'Quantity (kg)' },
          { key: 'cost', title: 'Cost', render: (r) => formatCurrency(r.cost || 0) },
          { key: 'notes', title: 'Notes' }
        ];
      case 'treatments':
        return [
          { key: 'treatment_date', title: 'Date', render: (r) => formatDate(r.treatment_date) },
          { key: 'name', title: 'Treatment' },
          { key: 'cost', title: 'Cost', render: (r) => formatCurrency(r.cost || 0) },
          { key: 'notes', title: 'Notes' }
        ];
      case 'expenses':
        return [
          { key: 'expense_date', title: 'Date', render: (r) => formatDate(r.expense_date) },
          { key: 'expense_type', title: 'Category' },
          { key: 'description', title: 'Description' },
          { key: 'amount', title: 'Amount', render: (r) => formatCurrency(r.amount || 0) },
          { key: 'notes', title: 'Notes' }
        ];
      case 'birdSales':
        return [
          { key: 'sale_date', title: 'Date', render: (r) => formatDate(r.sale_date) },
          { key: 'number_sold', title: 'Number Sold' },
          { key: 'price_per_bird', title: 'Price/Bird', render: (r) => formatCurrency(r.price_per_bird || 0) },
          { key: 'total_revenue', title: 'Revenue', render: (r) => formatCurrency(r.total_revenue || 0) },
          { key: 'notes', title: 'Notes' }
        ];
      default:
        return [];
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>History</h1>
        <p>View detailed records across all categories</p>
      </div>

      <div className="tabs">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <span>{tab.icon}</span> {tab.label}
          </button>
        ))}
      </div>

      <div className="history-search">
        <input
          type="text"
          placeholder="Search within results..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="tab-content">
        {loading ? (
          <div className="loading">Loading...</div>
        ) : (
          <DataTable
            data={filteredData}
            columns={getColumns()}
            keyField="id"
            pageSize={10}
            sortable={true}
            emptyMessage={`No ${activeTab} records found`}
          />
        )}
      </div>
    </div>
  );
}

export default History;