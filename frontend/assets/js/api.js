// The standalone dashboard and its API are served by the same Node process.
const API_BASE_URL = '/api';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
      signal: AbortSignal.timeout(10000)
    });
  } catch {
    throw new Error('Cannot reach the API. Start the Node server with npm start.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The request failed');
  return data;
}

export const api = {
  getMovies: () => request('/movies'),
  createMovie: movie => request('/movies', { method: 'POST', body: JSON.stringify(movie) }),
  updateMovie: (id, changes) => request(`/movies/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(changes) }),
  getBookings: () => request('/bookings'),
  getShowtimes: () => request('/showtimes'),
  getDashboard: () => request('/dashboard'),
  getAdmins: () => request('/admins'),
  createAdmin: account => request('/admins', { method: 'POST', body: JSON.stringify(account) }),
  updateAdmin: (id, changes) => request(`/admins/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(changes) }),
  deleteAdmin: id => request(`/admins/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getReports: () => request('/reports')
};
