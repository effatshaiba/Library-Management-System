if (!requireAuth(['admin', 'librarian'])) throw new Error('Unauthorized');

let allReservations = [];
let reserveModal = null;

async function loadReservations(page = 1, search = '') {
  try {
    const params = new URLSearchParams({ limit: 100, page });
    const res = await apiRequest(`${API_ENDPOINTS.reservations}?${params.toString()}`);
    allReservations = res.data;

    const expired = allReservations.filter((r) => r.status === 'expired');
    if (expired.length) {
      showAdminToast(`${expired.length} reservation(s) have expired`, 'danger');
    }

    document.getElementById('reservationsCount').textContent = `${allReservations.length} total reservations`;

    if (search) {
      searchReservations(search);
    } else {
      renderReservationsTable(allReservations);
    }
  } catch (error) {
    console.error('Failed to load reservations:', error);
    showAdminToast('Failed to load reservations', 'danger');
  }
}

function getStatusBadge(status) {
  const map = {
    active: '<span class="badge bg-warning text-dark">Pending</span>',
    fulfilled: '<span class="badge bg-success">Confirmed</span>',
    cancelled: '<span class="badge bg-secondary">Cancelled</span>',
    expired: '<span class="badge bg-danger">Expired</span>',
  };
  return map[status] || `<span class="badge bg-light text-dark text-capitalize">${status}</span>`;
}

function renderReservationsTable(list) {
  const tbody = document.getElementById('reservationsTable');
  tbody.innerHTML = '';

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No reservations found.</td></tr>';
    return;
  }

  list.forEach((resv) => {
    const row = document.createElement('tr');
    const reserveDate = new Date(resv.reserveDate || resv.createdAt).toLocaleDateString();
    const expiryDate = new Date(resv.expiryDate).toLocaleDateString();
    const queuePos = resv.queuePosition || 1;
    const isBookAvailable = resv.book?.available > 0;
    const isActive = resv.status === 'active';

    row.innerHTML = `
      <td><strong>${resv.user?.name || 'N/A'}</strong><br><small class="text-muted">${resv.user?.email || ''}</small></td>
      <td><strong>${resv.book?.title || 'N/A'}</strong><br><small class="text-muted">${resv.book?.isbn || ''}</small></td>
      <td>${reserveDate}<br><small class="text-muted">Expires: ${expiryDate}</small></td>
      <td><span class="badge bg-info text-dark">#${queuePos}</span></td>
      <td>${getStatusBadge(resv.status)}${isActive && !isBookAvailable ? '<br><small class="text-muted">Checked out</small>' : ''}${isActive && isBookAvailable ? '<br><small class="text-success fw-bold">Copy available</small>' : ''}</td>
      <td>
        ${isActive ? `<button class="btn btn-sm btn-success me-1" onclick="confirmReservation('${resv._id}')" ${!isBookAvailable ? 'disabled title="Book not available"' : ''}><i class="fa-solid fa-check me-1"></i>Confirm</button>` : ''}
        ${isActive ? `<button class="btn btn-sm btn-outline-danger" onclick="cancelReservation('${resv._id}')"><i class="fa-solid fa-xmark me-1"></i>Cancel</button>` : '—'}
      </td>`;
    tbody.appendChild(row);
  });
}

function searchReservations(query) {
  const q = query.toLowerCase().trim();
  if (!q) {
    renderReservationsTable(allReservations);
    return;
  }
  const filtered = allReservations.filter((resv) => {
    const userName = (resv.user?.name || '').toLowerCase();
    const userEmail = (resv.user?.email || '').toLowerCase();
    const bookTitle = (resv.book?.title || '').toLowerCase();
    const bookISBN = (resv.book?.isbn || '').toLowerCase();
    return userName.includes(q) || userEmail.includes(q) || bookTitle.includes(q) || bookISBN.includes(q);
  });
  renderReservationsTable(filtered);
}

async function loadReserveDropdowns() {
  const [membersRes, booksRes] = await Promise.all([
    apiRequest(`${API_ENDPOINTS.members}?limit=100&status=active`),
    apiRequest(`${API_ENDPOINTS.books}?limit=100`),
  ]);

  const memberSelect = document.getElementById('reserveMemberSelect');
  const bookSelect = document.getElementById('reserveBookSelect');

  memberSelect.innerHTML = '<option value="">— Choose Member —</option>';
  membersRes.data.forEach((m) => {
    memberSelect.innerHTML += `<option value="${m._id}">${m.name} (${m.email})</option>`;
  });

  bookSelect.innerHTML = '<option value="">— Choose Book —</option>';
  booksRes.data
    .filter((b) => b.available === 0)
    .forEach((b) => {
      bookSelect.innerHTML += `<option value="${b._id}">${b.title} (Unavailable)</option>`;
    });
}

function showReserveModal() {
  document.getElementById('reserveForm')?.reset();
  loadReserveDropdowns().catch(() => showAdminToast('Failed to load form data', 'danger'));
  reserveModal?.show();
}

async function createReservation(bookId, memberId) {
  const res = await apiRequest(API_ENDPOINTS.reservations, {
    method: 'POST',
    body: JSON.stringify({ bookId, memberId }),
  });
  reserveModal?.hide();
  showAdminToast(res.message || 'Reservation created');
  loadReservations();
}

async function cancelReservation(id) {
  if (!confirm('Cancel this reservation?')) return;
  try {
    const res = await apiRequest(`${API_ENDPOINTS.reservations}/${id}`, { method: 'DELETE' });
    showAdminToast(res.message || 'Reservation cancelled');
    loadReservations(1, document.getElementById('searchInput')?.value || '');
  } catch (error) {
    showAdminToast(error.message || 'Failed to cancel reservation', 'danger');
  }
}

async function confirmReservation(id) {
  if (!confirm('Confirm this reservation and issue the book to the member?')) return;
  try {
    const res = await apiRequest(`${API_ENDPOINTS.reservations}/${id}/confirm`, { method: 'PUT' });
    showAdminToast(res.message || 'Reservation confirmed');
    loadReservations(1, document.getElementById('searchInput')?.value || '');
  } catch (error) {
    showAdminToast(error.message || 'Failed to confirm reservation', 'danger');
  }
}

function handleReserve(e) {
  e.preventDefault();
  const memberId = document.getElementById('reserveMemberSelect').value;
  const bookId = document.getElementById('reserveBookSelect').value;
  if (!memberId || !bookId) {
    showAdminToast('Please select member and book', 'danger');
    return;
  }
  createReservation(bookId, memberId).catch((error) => {
    showAdminToast(error.message || 'Failed to create reservation', 'danger');
  });
}

function initReservationsPage() {
  reserveModal = new bootstrap.Modal(document.getElementById('reserveModal'));
  document.getElementById('reserveBtn')?.addEventListener('click', showReserveModal);
  document.getElementById('reserveForm')?.addEventListener('submit', handleReserve);
  document.getElementById('searchInput')?.addEventListener('input', (e) => searchReservations(e.target.value));
  loadReservations();
}

initAdminPage(initReservationsPage);
