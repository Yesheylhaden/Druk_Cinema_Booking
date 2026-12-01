import { api } from './api.js';

const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));
const money = value => `Nu. ${Number(value || 0).toLocaleString('en-US')}`;
const roles = ['Super Admin', 'Admin', 'Manager', 'Staff'];
const pageContent = {
  overview: ['Dashboard overview', 'Booking and movie summaries with clearly marked illustrative charts.'],
  movies: ['Movie library', 'Search, filter, add movies, and update their listing status.'],
  showtimes: ['Showtime schedule', 'Review the sample schedule. Showtimes are read-only here.'],
  bookings: ['Cinema bookings', 'Search and export booking records. Booking records are read-only.'],
  admins: ['Admin management', 'Manage stored dashboard account records and roles.'],
  reports: ['Reports & analytics', 'Booking totals and performance summaries from stored dashboard data.']
};

let movies = [];
let bookings = [];
let showtimes = [];
let dashboard;
let accounts = [];
let reports;
let currentPage = 'overview';
let toastTimer;

function notify(message) {
  $('#toast').textContent = message;
  $('#toast').style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').style.display = 'none'; }, 5000);
}

function requestError(error) {
  notify(error instanceof Error ? error.message : 'The request failed. Please try again.');
}

function renderBookingTable(rows) {
  if (!rows.length) return '<p class="empty">No bookings found.</p>';
  return `<table>
    <thead><tr><th scope="col">Booking ID</th><th scope="col">Customer</th><th scope="col">Movie</th><th scope="col">Tickets</th><th scope="col">Amount</th><th scope="col">Status</th></tr></thead>
    <tbody>${rows.map(booking => {
      const initials = String(booking.customer || '?').split(' ').map(word => word[0]).slice(0, 2).join('');
      return `<tr>
        <td>#${escapeHtml(booking.id)}</td>
        <td><div class="customer"><span class="initials" aria-hidden="true">${escapeHtml(initials)}</span>${escapeHtml(booking.customer)}</div></td>
        <td>${escapeHtml(booking.movieTitle)}</td>
        <td>${Number(booking.tickets || 0)}</td>
        <td>${money(booking.amount)}</td>
        <td><span class="badge ${booking.status === 'Pending' ? 'pending' : ''}">${escapeHtml(booking.status)}</span></td>
      </tr>`;
    }).join('')}</tbody>
  </table>`;
}

function renderStats() {
  if (!dashboard) return;
  const summary = dashboard.summary;
  const values = [summary.bookingCount, money(summary.confirmedRevenue), summary.ticketsSold, summary.moviesShowing];
  const labels = ['Total bookings', 'Confirmed revenue', 'Tickets sold', 'Movies now showing'];
  const notes = ['All booking statuses', 'Confirmed bookings only', 'Confirmed bookings only', 'From the movie library'];
  $('#stats').innerHTML = labels.map((label, index) => `<article class="stat">
    <div class="stat-label">${label}<span class="stat-icon" aria-hidden="true">${['▤', '↗', '▣', '◉'][index]}</span></div>
    <strong>${escapeHtml(values[index])}</strong><small>${notes[index]}</small>
  </article>`).join('');

  const figures = dashboard.demoFigures;
  const total = figures.revenue.reduce((sum, item) => sum + item.amount, 0);
  $('#demo-revenue-total').innerHTML = `${money(total)} <span>DEMO DATA</span>`;
  const max = Math.max(...figures.revenue.map(item => item.amount), 1);
  $('#demo-chart').innerHTML = `<div class="demo-bars">${figures.revenue.map(item => `<div class="demo-bar-column"><div class="demo-bar" style="--bar-height:${Math.max(8, Math.round(item.amount / max * 100))}%" title="${escapeHtml(item.day)}: ${money(item.amount)}"></div><span>${escapeHtml(item.day.slice(0, 3))}</span></div>`).join('')}</div>`;
  const occupancy = Math.max(0, Math.min(100, Number(figures.occupancy)));
  $('#demo-occupancy').style.background = `conic-gradient(from 220deg,var(--orange) 0deg,var(--gold) ${occupancy * 3.6}deg,#2a2929 ${occupancy * 3.6}deg)`;
  $('#demo-occupancy strong').innerHTML = `${occupancy}<span>%</span>`;
  $('#occupancy-occupied').textContent = `${occupancy}%`;
  $('#occupancy-available').textContent = `${100 - occupancy}%`;
}

function renderMoviePreview() {
  const showing = movies.filter(movie => movie.status === 'Now showing').slice(0, 3);
  $('#movie-preview').innerHTML = showing.map((movie, index) => `<div class="movie-row">
      <div class="poster p${index % 3}" aria-hidden="true">${escapeHtml(movie.title)}</div>
      <div><h3>${escapeHtml(movie.title)}</h3><p>${escapeHtml(movie.genre)} · ${Number(movie.runtime)} min</p></div>
      <span class="badge">Now showing</span>
    </div>`).join('') || '<p class="empty">No movies are marked now showing.</p>';
}

function setPageHeading(page) {
  currentPage = pageContent[page] ? page : 'overview';
  if (location.hash !== `#${currentPage}`) location.hash = currentPage;
  $('#overview').hidden = currentPage !== 'overview';
  $('#management').hidden = currentPage === 'overview';
  $('#add-movie').hidden = currentPage !== 'movies';
  document.querySelectorAll('[data-page]').forEach(button => {
    const selected = button.dataset.page === currentPage;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-current', selected ? 'page' : 'false');
  });
  $('#crumb').textContent = currentPage === 'admins' ? 'Admin management' : currentPage === 'reports' ? 'Reports & analytics' : currentPage[0].toUpperCase() + currentPage.slice(1);
  $('#page-title').innerHTML = `${pageContent[currentPage][0]}<span>.</span>`;
  $('#subtitle').textContent = pageContent[currentPage][1];
  $('#sidebar').classList.remove('open');
  $('#menu').setAttribute('aria-expanded', 'false');
}

function navigate(page) {
  setPageHeading(page);
  if (currentPage === 'overview') return;
  const panel = $('#management');
  panel.innerHTML = '<p class="empty" role="status">Loading section…</p>';
  if (currentPage === 'movies') renderMovies();
  if (currentPage === 'bookings') renderBookings();
  if (currentPage === 'showtimes') renderShowtimes();
  if (currentPage === 'admins') renderAdmins();
  if (currentPage === 'reports') renderReports();
}

function renderMovies() {
  $('#management').innerHTML = `
    <div class="management-tools"><label class="search-label">Search movies<input id="movie-search" type="search" aria-label="Search movies" placeholder="Search movie titles"></label>
      <label>Status filter<select id="movie-filter" aria-label="Filter movies by status"><option>All movies</option><option>Now showing</option><option>Coming soon</option></select></label>
    </div><div class="movie-cards" id="movie-cards"></div>`;

  function updateList() {
    const query = $('#movie-search').value.trim().toLowerCase();
    const status = $('#movie-filter').value;
    const filtered = movies.filter(movie => movie.title.toLowerCase().includes(query)
      && (status === 'All movies' || movie.status === status));
    $('#movie-cards').innerHTML = filtered.map((movie, index) => `<article class="panel movie-card">
      <div class="poster p${index % 3}" aria-hidden="true">${escapeHtml(movie.title)}</div>
      <span class="badge ${movie.status === 'Coming soon' ? 'pending' : ''}">${escapeHtml(movie.status)}</span>
      <h2>${escapeHtml(movie.title)}</h2><p>${escapeHtml(movie.genre)} · ${Number(movie.runtime)} minutes</p>
      <label>Listing status<select data-movie-status="${escapeHtml(movie.id)}"><option ${movie.status === 'Now showing' ? 'selected' : ''}>Now showing</option><option ${movie.status === 'Coming soon' ? 'selected' : ''}>Coming soon</option></select></label>
    </article>`).join('') || '<p class="empty">No movies match these filters.</p>';
    document.querySelectorAll('[data-movie-status]').forEach(select => {
      select.onchange = async () => {
        select.disabled = true;
        try {
          await api.updateMovie(select.dataset.movieStatus, { status: select.value });
          await refreshData();
          navigate('movies');
          notify('Movie status saved. No showtime was created.');
        } catch (error) { requestError(error); navigate('movies'); }
      };
    });
  }
  $('#movie-search').oninput = updateList;
  $('#movie-filter').onchange = updateList;
  updateList();
}

function renderBookings() {
  $('#management').innerHTML = `
    <div class="management-tools"><label class="search-label">Search bookings<input id="booking-search" type="search" aria-label="Search bookings" placeholder="Name, movie, status or booking ID"></label>
      <button id="booking-export" type="button">↓ Export bookings CSV</button>
    </div><article class="panel table-wrap" id="bookings-list"></article><p class="section-note">Booking records are read-only in this dashboard.</p>`;
  function updateList() {
    const query = $('#booking-search').value.trim().toLowerCase();
    const filtered = bookings.filter(booking => [booking.id, booking.customer, booking.movieTitle, booking.status]
      .join(' ').toLowerCase().includes(query));
    $('#bookings-list').innerHTML = renderBookingTable(filtered);
  }
  $('#booking-search').oninput = updateList;
  $('#booking-export').onclick = () => exportCsv('druk-bookings.csv', [
    ['Booking ID', 'Customer', 'Movie', 'Tickets', 'Amount (Nu)', 'Status', 'Date'],
    ...bookings.map(booking => [booking.id, booking.customer, booking.movieTitle, booking.tickets, booking.amount, booking.status, booking.date || 'Undated'])
  ]);
  updateList();
}

function renderShowtimes() {
  $('#management').innerHTML = `
    <div class="management-tools"><span class="date">Sample schedule · 19 October 2026</span><span class="readonly-note">Read-only sample schedule</span></div>
    <article class="panel">${showtimes.map(show => `<div class="showtime">
      <div><h2>${escapeHtml(show.movieTitle)}</h2><p>${escapeHtml(show.auditorium)} · ${Number(show.runtime)} min</p></div>
      <span>${escapeHtml(show.time)}</span><span class="badge">Scheduled</span>
    </div>`).join('') || '<p class="empty">No scheduled screenings for movies now showing.</p>'}</article>
    <p class="section-note">This sample schedule is read-only. Adding or changing a movie never creates a showtime.</p>`;
}

function renderAdmins() {
  const activeSuperAdmins = accounts.filter(account => account.active && account.role === 'Super Admin').length;
  $('#management').innerHTML = `
    <div class="notice" role="note"><strong>Dashboard account data only.</strong> Roles and active status are stored in the JSON file; this dashboard has no sign-in or role-based API access enforcement.</div>
    <div class="admin-layout">
      <article class="panel admin-create"><div class="panel-heading"><div><h2>Create account</h2><p>Add an account record to the dashboard data.</p></div></div>
        <form id="admin-form"><label>Full name<input name="name" minlength="2" maxlength="100" autocomplete="name" required></label>
          <label>Email address<input name="email" type="email" maxlength="254" autocomplete="email" required></label>
          <label>Role<select name="role">${roles.map(role => `<option>${role}</option>`).join('')}</select></label>
          <label class="check-label"><input name="active" type="checkbox" checked> Active account</label>
          <button class="primary" type="submit">Create account record</button>
        </form>
      </article>
      <article class="panel admin-list"><div class="panel-heading"><div><h2>Dashboard accounts</h2><p>${activeSuperAdmins} active Super Admin${activeSuperAdmins === 1 ? '' : 's'} · Keep at least one active.</p></div></div>
        <div class="table-wrap">${renderAdminTable()}</div>
      </article>
    </div>`;
  $('#admin-form').onsubmit = createAdmin;
  document.querySelectorAll('[data-admin-role]').forEach(select => {
    select.onchange = () => updateAdmin(select.dataset.adminRole, { role: select.value }, select);
  });
  document.querySelectorAll('[data-admin-active]').forEach(input => {
    input.onchange = () => updateAdmin(input.dataset.adminActive, { active: input.checked }, input);
  });
  document.querySelectorAll('[data-admin-delete]').forEach(button => {
    button.onclick = () => removeAdmin(button.dataset.adminDelete, button);
  });
}

function renderAdminTable() {
  if (!accounts.length) return '<p class="empty">No dashboard accounts yet. Create one to get started.</p>';
  return `<table><thead><tr><th scope="col">Account</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead><tbody>${accounts.map(account => `<tr>
    <td><strong>${escapeHtml(account.name)}</strong><small class="table-subtext">${escapeHtml(account.email)}</small></td>
    <td><label class="sr-only" for="role-${escapeHtml(account.id)}">Role for ${escapeHtml(account.name)}</label><select id="role-${escapeHtml(account.id)}" data-admin-role="${escapeHtml(account.id)}">${roles.map(role => `<option ${role === account.role ? 'selected' : ''}>${role}</option>`).join('')}</select></td>
    <td><label class="check-label table-active"><input type="checkbox" data-admin-active="${escapeHtml(account.id)}" ${account.active ? 'checked' : ''}> ${account.active ? 'Active' : 'Suspended'}</label></td>
    <td><button class="danger-button" type="button" data-admin-delete="${escapeHtml(account.id)}" aria-label="Remove ${escapeHtml(account.name)}">Remove</button></td>
  </tr>`).join('')}</tbody></table>`;
}

async function createAdmin(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('[type="submit"]');
  const fields = new FormData(form);
  submit.disabled = true;
  try {
    await api.createAdmin({ name: fields.get('name'), email: fields.get('email'), role: fields.get('role'), active: fields.has('active') });
    await refreshAccounts();
    renderAdmins();
    notify('Account record created.');
  } catch (error) { requestError(error); }
  finally { submit.disabled = false; }
}

async function updateAdmin(id, changes, control) {
  control.disabled = true;
  try {
    await api.updateAdmin(id, changes);
    await refreshAccounts();
    renderAdmins();
    notify('Account record updated.');
  } catch (error) {
    requestError(error);
    control.disabled = false;
    if (control.type === 'checkbox') control.checked = !control.checked;
    else renderAdmins();
  }
}

async function removeAdmin(id, button) {
  const account = accounts.find(item => item.id === id);
  if (!account || !window.confirm(`Remove the dashboard account record for ${account.name}?`)) return;
  button.disabled = true;
  try {
    await api.deleteAdmin(id);
    await refreshAccounts();
    renderAdmins();
    notify('Account record removed.');
  } catch (error) { requestError(error); button.disabled = false; }
}

function renderReports() {
  if (!reports) {
    $('#management').innerHTML = '<p class="empty" role="status">Reports are unavailable. Try reloading the dashboard.</p>';
    return;
  }
  const summary = reports.summary;
  $('#management').innerHTML = `
    <div class="stats report-stats">
      <article class="stat"><div class="stat-label">Total bookings</div><strong>${summary.bookingCount}</strong><small>All booking statuses</small></article>
      <article class="stat"><div class="stat-label">Confirmed revenue</div><strong>${money(summary.confirmedRevenue)}</strong><small>Confirmed bookings only</small></article>
      <article class="stat"><div class="stat-label">Tickets sold</div><strong>${summary.ticketsSold}</strong><small>Confirmed bookings only</small></article>
      <article class="stat"><div class="stat-label">Average booking value</div><strong>${money(summary.averageBookingValue)}</strong><small>Confirmed bookings only</small></article>
    </div>
    <div class="management-tools"><button id="report-export" type="button">↓ Export analytics CSV</button></div>
    <div class="report-grid">
      <article class="panel"><div class="panel-heading"><div><h2>Movie performance</h2><p>Bookings, confirmed tickets, and confirmed revenue by movie.</p></div></div>${renderMoviePerformance()}</article>
      <article class="panel"><div class="panel-heading"><div><h2>Booking status totals</h2><p>All records by current status.</p></div></div>${renderStatusTotals()}</article>
      <article class="panel report-wide"><div class="panel-heading"><div><h2>Bookings by date</h2><p>Records without a date are grouped under Undated.</p></div></div>${renderBookingGroups()}</article>
    </div>`;
  $('#report-export').onclick = exportReports;
}

function renderMoviePerformance() {
  if (!reports.moviePerformance.length) return '<p class="empty">No movies available for reporting.</p>';
  return `<div class="table-wrap"><table><thead><tr><th scope="col">Movie</th><th scope="col">Bookings</th><th scope="col">Tickets sold</th><th scope="col">Confirmed revenue</th></tr></thead><tbody>${reports.moviePerformance.map(movie => `<tr><td><strong>${escapeHtml(movie.title)}</strong><small class="table-subtext">${escapeHtml(movie.status)}</small></td><td>${movie.bookings}</td><td>${movie.ticketsSold}</td><td>${money(movie.confirmedRevenue)}</td></tr>`).join('')}</tbody></table></div>`;
}

function renderStatusTotals() {
  const entries = Object.entries(reports.statusTotals);
  if (!entries.length) return '<p class="empty">No booking statuses to show.</p>';
  return `<ul class="status-list">${entries.map(([status, total]) => `<li><span class="badge ${status === 'Pending' ? 'pending' : ''}">${escapeHtml(status)}</span><strong>${total}</strong></li>`).join('')}</ul>`;
}

function renderBookingGroups() {
  if (!reports.bookingGroups.length) return '<p class="empty">No booking dates to show.</p>';
  return `<div class="table-wrap"><table><thead><tr><th scope="col">Date</th><th scope="col">Bookings</th><th scope="col">Tickets sold</th><th scope="col">Confirmed revenue</th></tr></thead><tbody>${reports.bookingGroups.map(group => `<tr><td>${escapeHtml(group.period)}</td><td>${group.bookings}</td><td>${group.ticketsSold}</td><td>${money(group.confirmedRevenue)}</td></tr>`).join('')}</tbody></table></div>`;
}

function exportCsv(name, rows) {
  const content = rows.map(row => row.map(value => {
    const text = String(value ?? '');
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8;' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify('CSV exported.');
}

function exportReports() {
  const rows = [
    ['Report', 'Value'],
    ['Total bookings', reports.summary.bookingCount],
    ['Confirmed revenue (Nu)', reports.summary.confirmedRevenue],
    ['Tickets sold', reports.summary.ticketsSold],
    ['Average booking value (Nu)', reports.summary.averageBookingValue],
    [], ['Movie performance'], ['Movie', 'Status', 'Bookings', 'Tickets sold', 'Confirmed revenue (Nu)'],
    ...reports.moviePerformance.map(item => [item.title, item.status, item.bookings, item.ticketsSold, item.confirmedRevenue]),
    [], ['Booking status totals'], ['Status', 'Bookings'],
    ...Object.entries(reports.statusTotals),
    [], ['Bookings by date'], ['Date', 'Bookings', 'Tickets sold', 'Confirmed revenue (Nu)'],
    ...reports.bookingGroups.map(item => [item.period, item.bookings, item.ticketsSold, item.confirmedRevenue])
  ];
  exportCsv('druk-analytics.csv', rows);
}

function renderOverview() {
  renderStats();
  renderMoviePreview();
  const recent = [...bookings].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 4);
  $('#recent-table').innerHTML = renderBookingTable(recent);
  $('#booking-count').textContent = bookings.length;
  const pending = bookings.filter(booking => booking.status === 'Pending').length;
  $('#notifications i').hidden = pending === 0;
  $('#notifications').setAttribute('aria-label', `${pending} pending booking${pending === 1 ? '' : 's'}`);
}

async function refreshAccounts() { accounts = await api.getAdmins(); }

async function refreshData() {
  const [movieRows, bookingRows, showtimeRows, dashboardData, reportData] = await Promise.all([
    api.getMovies(), api.getBookings(), api.getShowtimes(), api.getDashboard(), api.getReports()
  ]);
  movies = movieRows;
  bookings = bookingRows;
  showtimes = showtimeRows;
  dashboard = dashboardData;
  reports = reportData;
  renderOverview();
}

async function addMovie(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const fields = new FormData(form);
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    await api.createMovie({ title: fields.get('title').trim(), genre: fields.get('genre'), runtime: Number(fields.get('runtime')), status: fields.get('status') });
    $('#movie-dialog').close();
    form.reset();
    await refreshData();
    navigate('movies');
    notify('Movie saved. No showtime was created.');
  } catch (error) { requestError(error); }
  finally { submit.disabled = false; }
}

function attachEvents() {
  document.querySelectorAll('[data-page]').forEach(button => { button.onclick = () => navigate(button.dataset.page); });
  document.querySelectorAll('[data-goto]').forEach(button => { button.onclick = () => navigate(button.dataset.goto); });
  $('#menu').onclick = () => {
    const open = $('#sidebar').classList.toggle('open');
    $('#menu').setAttribute('aria-expanded', String(open));
  };
  $('#add-movie').onclick = () => $('#movie-dialog').showModal();
  $('#close-dialog').onclick = () => $('#movie-dialog').close();
  $('#movie-form').onsubmit = addMovie;
  $('#notifications').onclick = () => {
    const count = bookings.filter(booking => booking.status === 'Pending').length;
    notify(`${count} pending booking${count === 1 ? '' : 's'}.`);
  };
  window.addEventListener('hashchange', () => navigate(location.hash.slice(1)));
}

async function initialize() {
  attachEvents();
  $('#add-movie').disabled = true;
  navigate(location.hash.slice(1) || 'overview');
  try {
    await refreshData();
    await refreshAccounts();
    $('#add-movie').disabled = false;
    navigate(location.hash.slice(1) || 'overview');
  } catch (error) {
    $('#stats').innerHTML = '<p class="empty error-state" role="alert">Dashboard data is unavailable. Check that the Node API is running, then reload.</p>';
    $('#management').innerHTML = '<p class="empty error-state" role="alert">Could not load dashboard data. Check the API and reload this page.</p>';
    requestError(error);
  }
}

initialize();
