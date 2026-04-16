const API_BASE = '/api';

const getToken = () => localStorage.getItem('token');
const getSelectedBatchId = () => localStorage.getItem('selectedBatchId') || null;

const withBatchId = (data) => {
  const batch_id = getSelectedBatchId();
  if (!batch_id) {
    throw new Error('BATCH_REQUIRED');
  }
  return { ...data, batch_id: parseInt(batch_id) };
};

const isAuthEndpoint = (url) => {
  return url.includes('/auth/login') || url.includes('/auth/register');
};

const handleResponse = async (response, url) => {
  if (response.status === 401) {
    const errorData = await response.json().catch(() => ({ message: 'Authentication failed' }));
    const message = errorData.message || 'Authentication failed';
    
    if (isAuthEndpoint(url)) {
      throw new Error(message);
    }
    
    const token = localStorage.getItem('token');
    if (token) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
    throw new Error('Session expired. Please login again.');
  }
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Request failed' }));
    const message = errorData.message || errorData.error || 'Request failed';
    
    if (errorData.error === 'BATCH_REQUIRED') {
      throw new Error('Please select a batch from the dropdown before saving data.');
    }
    if (errorData.error === 'INVALID_BATCH') {
      throw new Error('The selected batch no longer exists. Please refresh and select a valid batch.');
    }
    throw new Error(message);
  }
  return response.json();
};

const fetchWithAuth = (url, options = {}) => {
  const token = getToken();
  const headers = {
    ...options.headers,
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  return fetch(url, { ...options, headers }).then(res => handleResponse(res, url));
};

const buildQueryWithBatch = (params = {}) => {
  const batch_id = getSelectedBatchId();
  const queryParams = { ...params };
  if (batch_id) {
    queryParams.batch_id = batch_id;
  }
  return queryParams;
};

export const authService = {
  login: (credentials) => fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials)
  }).then(res => handleResponse(res, `${API_BASE}/auth/login`)),
  register: (data) => fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(res => handleResponse(res, `${API_BASE}/auth/register`))
};

export const birdService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/birds${query ? `?${query}` : ''}`);
  },
  getById: (id) => fetchWithAuth(`${API_BASE}/birds/${id}`),
  create: (data) => fetchWithAuth(`${API_BASE}/birds`, {
    method: 'POST',
    body: JSON.stringify(withBatchId(data))
  }),
  update: (id, data) => fetchWithAuth(`${API_BASE}/birds/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  delete: (id) => fetchWithAuth(`${API_BASE}/birds/${id}`, { method: 'DELETE' }),
  getSummary: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/birds/summary/current${query ? `?${query}` : ''}`);
  }
};

export const feedService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/feed${query ? `?${query}` : ''}`);
  },
  create: (data) => fetchWithAuth(`${API_BASE}/feed`, {
    method: 'POST',
    body: JSON.stringify(withBatchId(data))
  }),
  update: (id, data) => fetchWithAuth(`${API_BASE}/feed/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  delete: (id) => fetchWithAuth(`${API_BASE}/feed/${id}`, { method: 'DELETE' }),
  getTotals: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/feed/summary/totals${query ? `?${query}` : ''}`);
  }
};

export const vaccinationService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/treatments${query ? `?${query}` : ''}`);
  },
  create: (data) => fetchWithAuth(`${API_BASE}/treatments`, {
    method: 'POST',
    body: JSON.stringify(withBatchId(data))
  }),
  update: (id, data) => fetchWithAuth(`${API_BASE}/treatments/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  delete: (id) => fetchWithAuth(`${API_BASE}/treatments/${id}`, { method: 'DELETE' }),
  getTotals: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/treatments/summary/totals${query ? `?${query}` : ''}`);
  }
};

export const eggService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/eggs${query ? `?${query}` : ''}`);
  },
  create: (data) => fetchWithAuth(`${API_BASE}/eggs`, {
    method: 'POST',
    body: JSON.stringify(withBatchId(data))
  }),
  update: (id, data) => fetchWithAuth(`${API_BASE}/eggs/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  delete: (id) => fetchWithAuth(`${API_BASE}/eggs/${id}`, { method: 'DELETE' }),
  getTotals: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/eggs/summary/totals${query ? `?${query}` : ''}`);
  }
};

export const birdSalesService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/bird-sales${query ? `?${query}` : ''}`);
  },
  create: (data) => fetchWithAuth(`${API_BASE}/bird-sales`, {
    method: 'POST',
    body: JSON.stringify(withBatchId(data))
  }),
  update: (id, data) => fetchWithAuth(`${API_BASE}/bird-sales/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  delete: (id) => fetchWithAuth(`${API_BASE}/bird-sales/${id}`, { method: 'DELETE' }),
  getTotals: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/bird-sales/summary/totals${query ? `?${query}` : ''}`);
  }
};

export const huskService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/husks${query ? `?${query}` : ''}`);
  },
  create: (data) => fetchWithAuth(`${API_BASE}/husks`, {
    method: 'POST',
    body: JSON.stringify(withBatchId(data))
  }),
  update: (id, data) => fetchWithAuth(`${API_BASE}/husks/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  delete: (id) => fetchWithAuth(`${API_BASE}/husks/${id}`, { method: 'DELETE' }),
  getTotals: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/husks/summary/totals${query ? `?${query}` : ''}`);
  }
};

export const expenseService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/expenses${query ? `?${query}` : ''}`);
  },
  create: (data) => fetchWithAuth(`${API_BASE}/expenses`, {
    method: 'POST',
    body: JSON.stringify(withBatchId(data))
  }),
  update: (id, data) => fetchWithAuth(`${API_BASE}/expenses/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  delete: (id) => fetchWithAuth(`${API_BASE}/expenses/${id}`, { method: 'DELETE' }),
  getTotals: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/expenses/summary/totals${query ? `?${query}` : ''}`);
  }
};

export const analyticsService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/analytics${query ? `?${query}` : ''}`);
  },
  getBatches: () => fetchWithAuth(`${API_BASE}/analytics/batches`),
  getBatch: (batchId) => fetchWithAuth(`${API_BASE}/analytics/batch/${batchId}`),
  getMortality: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/analytics/mortality${query ? `?${query}` : ''}`);
  },
  getProductivity: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/analytics/productivity${query ? `?${query}` : ''}`);
  },
  getSickBirds: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/analytics/sick-birds${query ? `?${query}` : ''}`);
  },
  getEggsTrend: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/analytics/eggs-trend${query ? `?${query}` : ''}`);
  },
  getExpensesTrend: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/analytics/expenses-trend${query ? `?${query}` : ''}`);
  },
  getProfitTrend: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/analytics/profit-trend${query ? `?${query}` : ''}`);
  }
};

export const financialService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/financial${query ? `?${query}` : ''}`);
  },
  getRevenue: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/financial/revenue${query ? `?${query}` : ''}`);
  },
  getExpenses: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/financial/expenses${query ? `?${query}` : ''}`);
  },
  getProfitLoss: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/financial/profit-loss${query ? `?${query}` : ''}`);
  }
};

export const recommendationsService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/recommendations${query ? `?${query}` : ''}`);
  },
  getBatches: () => fetchWithAuth(`${API_BASE}/recommendations/batches`),
  getText: (params = {}) => {
    const token = getToken();
    const batch_id = getSelectedBatchId();
    const query = new URLSearchParams({ ...params, ...(batch_id ? { batch_id } : {}) }).toString();
    return fetch(`${API_BASE}/recommendations/text${query ? `?${query}` : ''}`, {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    }).then(res => {
      if (res.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
        throw new Error('Session expired. Please login again.');
      }
      return res.text();
    });
  }
};

export const alertsService = {
  getAll: () => fetchWithAuth(`${API_BASE}/alerts`)
};

export const batchService = {
  getAll: () => fetchWithAuth(`${API_BASE}/batches`),
  getById: (id) => fetchWithAuth(`${API_BASE}/batches/${id}`),
  create: (data) => fetchWithAuth(`${API_BASE}/batches`, {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  update: (id, data) => fetchWithAuth(`${API_BASE}/batches/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  delete: (id) => fetchWithAuth(`${API_BASE}/batches/${id}`, { method: 'DELETE' })
};

export const historyService = {
  getEggs: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/history/eggs${query ? `?${query}` : ''}`);
  },
  getFeed: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/history/feed${query ? `?${query}` : ''}`);
  },
  getHusks: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/history/husks${query ? `?${query}` : ''}`);
  },
  getTreatments: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/history/treatments${query ? `?${query}` : ''}`);
  },
  getExpenses: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/history/expenses${query ? `?${query}` : ''}`);
  },
  getBirdSales: (params = {}) => {
    const query = new URLSearchParams(buildQueryWithBatch(params)).toString();
    return fetchWithAuth(`${API_BASE}/history/bird-sales${query ? `?${query}` : ''}`);
  }
};
