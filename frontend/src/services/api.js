const API_BASE = '/api';

const handleResponse = async (response) => {
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || 'Request failed');
  }
  return response.json();
};

export const birdService = {
  getAll: () => fetch(`${API_BASE}/birds`).then(handleResponse),
  getById: (id) => fetch(`${API_BASE}/birds/${id}`).then(handleResponse),
  create: (data) => fetch(`${API_BASE}/birds`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(handleResponse),
  update: (id, data) => fetch(`${API_BASE}/birds/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(handleResponse),
  delete: (id) => fetch(`${API_BASE}/birds/${id}`, { method: 'DELETE' }).then(handleResponse),
  getSummary: () => fetch(`${API_BASE}/birds/summary/current`).then(handleResponse)
};

export const feedService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE}/feed${query ? `?${query}` : ''}`).then(handleResponse);
  },
  create: (data) => fetch(`${API_BASE}/feed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(handleResponse),
  update: (id, data) => fetch(`${API_BASE}/feed/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(handleResponse),
  delete: (id) => fetch(`${API_BASE}/feed/${id}`, { method: 'DELETE' }).then(handleResponse),
  getTotals: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE}/feed/summary/totals${query ? `?${query}` : ''}`).then(handleResponse);
  }
};

export const vaccinationService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE}/vaccinations${query ? `?${query}` : ''}`).then(handleResponse);
  },
  create: (data) => fetch(`${API_BASE}/vaccinations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(handleResponse),
  update: (id, data) => fetch(`${API_BASE}/vaccinations/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(handleResponse),
  delete: (id) => fetch(`${API_BASE}/vaccinations/${id}`, { method: 'DELETE' }).then(handleResponse),
  getTotals: () => fetch(`${API_BASE}/vaccinations/summary/totals`).then(handleResponse)
};

export const eggService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE}/eggs${query ? `?${query}` : ''}`).then(handleResponse);
  },
  create: (data) => fetch(`${API_BASE}/eggs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(handleResponse),
  update: (id, data) => fetch(`${API_BASE}/eggs/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(handleResponse),
  delete: (id) => fetch(`${API_BASE}/eggs/${id}`, { method: 'DELETE' }).then(handleResponse),
  getTotals: () => fetch(`${API_BASE}/eggs/summary/totals`).then(handleResponse)
};

export const birdSalesService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE}/bird-sales${query ? `?${query}` : ''}`).then(handleResponse);
  },
  create: (data) => fetch(`${API_BASE}/bird-sales`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(handleResponse),
  update: (id, data) => fetch(`${API_BASE}/bird-sales/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(handleResponse),
  delete: (id) => fetch(`${API_BASE}/bird-sales/${id}`, { method: 'DELETE' }).then(handleResponse),
  getTotals: () => fetch(`${API_BASE}/bird-sales/summary/totals`).then(handleResponse)
};

export const analyticsService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE}/analytics${query ? `?${query}` : ''}`).then(handleResponse);
  },
  getMortality: () => fetch(`${API_BASE}/analytics/mortality`).then(handleResponse),
  getProductivity: () => fetch(`${API_BASE}/analytics/productivity`).then(handleResponse),
  getSickBirds: () => fetch(`${API_BASE}/analytics/sick-birds`).then(handleResponse)
};

export const financialService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE}/financial${query ? `?${query}` : ''}`).then(handleResponse);
  },
  getRevenue: () => fetch(`${API_BASE}/financial/revenue`).then(handleResponse),
  getExpenses: () => fetch(`${API_BASE}/financial/expenses`).then(handleResponse),
  getProfitLoss: () => fetch(`${API_BASE}/financial/profit-loss`).then(handleResponse)
};

export const recommendationsService = {
  getAll: () => fetch(`${API_BASE}/recommendations`).then(handleResponse),
  getText: () => fetch(`${API_BASE}/recommendations/text`).then(res => res.text())
};
