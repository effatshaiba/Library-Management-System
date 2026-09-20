if (!requireAuth(['member'])) throw new Error('Unauthorized');

async function loadMyReservations() {
  try {
    const res = await apiRequest(`${API_ENDPOINTS.reservations}/my?limit=100`);
    renderReservations(res.data);
  } catch (error) {
    console.error('Failed to load reservations:', error);
    showMemberToast('Failed to load reservations', 'danger');
  }
}

function renderReservations(list) {
  const tbody = document.getElementById('reservationsTable');
  tbody.innerHTML = '';

  const active = list.filter((r) => r.status === 'active');

  if (!active.length) {
    tbody.innerHTML =
      '<tr><td colspan="5" class="text-center text-muted">No active reservations.</td></tr>';
    return;
  }

  active.forEach((resv) => {
    const row = document.createElement('tr');
    const reserveDate = new Date(resv.reserveDate || resv.createdAt).toLocaleDateString();
    const expiryDate = new Date(resv.expiryDate).toLocaleDateString();
    const queuePos = resv.queuePosition || 1;

    row.innerHTML = `
      <td>
        <strong>${resv.book?.title || 'N/A'}</strong><br>
        <small class="text-muted">ISBN: ${resv.book?.isbn || 'N/A'}</small>
      </td>
      <td>${reserveDate}<br><small class="text-muted">Expires: ${expiryDate}</small></td>
      <td><span class="badge bg-info text-dark">#${queuePos}</span></td>
      <td><span class="badge bg-warning text-dark text-capitalize">${resv.status}</span></td>
      <td>
        <button class="btn btn-sm btn-outline-danger" onclick="cancelReservation('${resv._id}')">
          <i class="fa-solid fa-xmark me-1"></i>Cancel
        </button>
      </td>`;
    tbody.appendChild(row);
  });
}

async function cancelReservation(id) {
  if (!confirm('Cancel this reservation?')) return;

  try {
    const res = await apiRequest(`${API_ENDPOINTS.reservations}/${id}`, { method: 'DELETE' });
    showMemberToast(res.message || 'Reservation cancelled');
    loadMyReservations();
  } catch (error) {
    showMemberToast(error.message || 'Failed to cancel reservation', 'danger');
  }
}

loadMyReservations();
