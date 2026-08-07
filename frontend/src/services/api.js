const API_BASE = '/api';

const getToken = () => localStorage.getItem('token');

const isAuthEndpoint = (url) =>
  url.includes('/auth/login') || url.includes('/auth/register');

const handleResponse = async (response, url) => {
  if (response.status === 401) {
    const errorData = await response.json().catch(() => ({ message: 'Authentication failed' }));
    const message = errorData.message || 'Authentication failed';

    // On the login form a 401 is "wrong password", not an expired session.
    if (isAuthEndpoint(url)) {
      throw new Error(message);
    }

    if (localStorage.getItem('token')) {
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

    // Server-side codes the UI can act on rather than just display.
    const error = new Error(message);
    error.status = response.status;
    error.code = errorData.error;
    error.details = errorData.details;
    throw error;
  }

  return response.json();
};

const fetchWithAuth = (url, options = {}) => {
  const token = getToken();
  const headers = { ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';

  return fetch(url, { ...options, headers }).then(res => handleResponse(res, url));
};

// Drops empty values so `?batch_id=` never reaches the server, where it would
// be rejected as a malformed id rather than read as "all flocks".
const qs = (params = {}) => {
  const entries = Object.entries(params).filter(
    ([, value]) => value !== undefined && value !== null && value !== ''
  );
  if (entries.length === 0) return '';
  return `?${new URLSearchParams(Object.fromEntries(entries)).toString()}`;
};

/**
 * One CRUD client per resource.
 *
 * There used to be eight of these written out by hand, identical apart from the
 * path, plus a `getTotals` on each pointing at a summary endpoint that no
 * longer exists. They also read the selected flock out of localStorage
 * themselves and threw when nothing was selected — which made "all flocks" an
 * error, and meant the service layer and BatchContext were two separate
 * sources of truth for the same value.
 *
 * These take scope from their caller. BatchContext owns the selection.
 */
const resource = (path) => ({
  list: (params = {}) => fetchWithAuth(`${API_BASE}${path}${qs(params)}`),
  get: (id) => fetchWithAuth(`${API_BASE}${path}/${id}`),
  create: (body) => fetchWithAuth(`${API_BASE}${path}`, {
    method: 'POST',
    body: JSON.stringify(body)
  }),
  update: (id, body) => fetchWithAuth(`${API_BASE}${path}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body)
  }),
  remove: (id) => fetchWithAuth(`${API_BASE}${path}/${id}`, { method: 'DELETE' })
});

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

// --- Records ----------------------------------------------------------------

export const batchService = resource('/batches');
export const birdEventService = resource('/bird-events');
export const healthService = resource('/health-observations');
export const saleService = resource('/sales');

// batch_id is nullable on costs: rent and a water pump belong to the farm, not
// to any one flock.
export const costService = resource('/costs');

export const eggService = {
  ...resource('/egg-collections'),
  // Oldest-first, ready to chart. The list endpoint is newest-first, and
  // rendering that directly is why the dashboard chart read backwards in time.
  series: (params = {}) => fetchWithAuth(`${API_BASE}/egg-collections/series${qs(params)}`)
};

// --- Reference --------------------------------------------------------------

export const breedService = {
  list: () => fetchWithAuth(`${API_BASE}/breeds`),
  standards: (id) => fetchWithAuth(`${API_BASE}/breeds/${id}/standards`)
};

export const costCategoryService = {
  list: () => fetchWithAuth(`${API_BASE}/cost-categories`),
  create: (body) => fetchWithAuth(`${API_BASE}/cost-categories`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
};

export const contactService = {
  list: () => fetchWithAuth(`${API_BASE}/contacts`),
  create: (body) => fetchWithAuth(`${API_BASE}/contacts`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
};

export const settingsService = {
  get: () => fetchWithAuth(`${API_BASE}/settings`),
  update: (body) => fetchWithAuth(`${API_BASE}/settings`, {
    method: 'PUT',
    body: JSON.stringify(body)
  })
};

export const farmService = {
  list: () => fetchWithAuth(`${API_BASE}/farms`)
};

// --- Reporting --------------------------------------------------------------
//
// One call each. The old API split these across /analytics/mortality,
// /analytics/productivity, /financial/revenue, /financial/profit-loss and
// others, each re-running most of the same aggregation to return a slice of
// it. Everything they returned is in these responses.

export const analyticsService = {
  get: (params = {}) => fetchWithAuth(`${API_BASE}/analytics${qs(params)}`)
};

export const financialService = {
  get: (params = {}) => fetchWithAuth(`${API_BASE}/financial${qs(params)}`)
};

export const recommendationsService = {
  get: (params = {}) => fetchWithAuth(`${API_BASE}/recommendations${qs(params)}`)
};

export const alertsService = {
  list: () => fetchWithAuth(`${API_BASE}/alerts`),
  acknowledge: (id) => fetchWithAuth(`${API_BASE}/alerts/${id}/acknowledge`, { method: 'POST' })
};
