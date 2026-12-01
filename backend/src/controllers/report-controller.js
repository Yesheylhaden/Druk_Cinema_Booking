import { sendJson } from '../utils/http.js';

export function getReports(response, store) {
  const data = store.read();
  const confirmed = data.bookings.filter(booking => booking.status === 'Confirmed');
  const confirmedRevenue = confirmed.reduce((sum, booking) => sum + Number(booking.amount || 0), 0);
  const ticketsSold = confirmed.reduce((sum, booking) => sum + Number(booking.tickets || 0), 0);
  const moviePerformance = data.movies.map(movie => {
    const rows = data.bookings.filter(booking => booking.movieId === movie.id);
    const paid = rows.filter(booking => booking.status === 'Confirmed');
    return {
      movieId: movie.id,
      title: movie.title,
      status: movie.status,
      bookings: rows.length,
      ticketsSold: paid.reduce((sum, booking) => sum + Number(booking.tickets || 0), 0),
      confirmedRevenue: paid.reduce((sum, booking) => sum + Number(booking.amount || 0), 0)
    };
  }).sort((a, b) => b.confirmedRevenue - a.confirmedRevenue || b.bookings - a.bookings);

  const groups = new Map();
  for (const booking of data.bookings) {
    const rawDate = booking.date || booking.createdAt;
    const key = typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate.slice(0, 10) : 'Undated';
    const group = groups.get(key) || { period: key, bookings: 0, confirmedRevenue: 0, ticketsSold: 0 };
    group.bookings++;
    if (booking.status === 'Confirmed') {
      group.confirmedRevenue += Number(booking.amount || 0);
      group.ticketsSold += Number(booking.tickets || 0);
    }
    groups.set(key, group);
  }

  const statusTotals = {};
  for (const booking of data.bookings) statusTotals[booking.status || 'Unknown'] = (statusTotals[booking.status || 'Unknown'] || 0) + 1;
  sendJson(response, 200, {
    summary: {
      bookingCount: data.bookings.length,
      confirmedRevenue,
      ticketsSold,
      averageBookingValue: confirmed.length ? Math.round(confirmedRevenue / confirmed.length) : 0
    },
    moviePerformance,
    statusTotals,
    bookingGroups: [...groups.values()].sort((a, b) => a.period === 'Undated' ? 1 : b.period === 'Undated' ? -1 : a.period.localeCompare(b.period)),
  });
}
