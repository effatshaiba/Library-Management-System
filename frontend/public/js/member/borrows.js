if (!requireAuth(['member'])) throw new Error('Unauthorized');

let allBorrows = [];

async function loadCurrentBorrows() {
  try {
    const res = await apiRequest(`${API_ENDPOINTS.borrows}/my-borrows?limit=100`);
    allBorrows = res.data;
    renderCurrentBorrows();
    renderBorrowHistory();
  } catch (error) {
    console.error('Failed to load borrows:', error);
    showMemberToast('Failed to load borrow records', 'danger');
  }
}

function renderCurrentBorrows() {
  const tbody = document.getElementById('currentBorrowsTable');
  if (!tbody) return;

  tbody.innerHTML = '';
  const active = allBorrows.filter((b) => b.status === 'issued' || b.status === 'overdue');

  if (!active.length) {
    tbody.innerHTML =
      '<tr><td colspan="5" class="text-center text-muted">No active borrows.</td></tr>';
    return;
  }

  active.forEach((b) => {
    const row = document.createElement('tr');
    const returnStatus = b.returnRequest?.status || 'none';
    let actionHtml = '';

    if (returnStatus === 'pending') {
      actionHtml = '<span class="badge bg-info text-dark">Return Pending</span>';
    } else if (returnStatus === 'approved') {
      actionHtml = '<span class="badge bg-success">Return Approved</span>';
    } else {
      actionHtml = `<button class="btn btn-sm btn-outline-primary" onclick="requestReturn('${b._id}')">
        <i class="fa-solid fa-rotate-left me-1"></i>Request Return
      </button>`;
    }

    row.innerHTML = `
      <td><strong>${b.book?.title || 'N/A'}</strong><br><small class="text-muted">${b.book?.isbn || ''}</small></td>
      <td>${new Date(b.issueDate).toLocaleDateString()}</td>
      <td>${new Date(b.dueDate).toLocaleDateString()}</td>
      <td>${b.status === 'overdue' ? '<span class="badge bg-danger">Overdue</span>' : '<span class="badge bg-warning text-dark">Issued</span>'}</td>
      <td>${actionHtml}</td>`;
    tbody.appendChild(row);
  });
}

function renderBorrowHistory() {
  const tbody = document.getElementById('borrowsTable');
  if (!tbody) return;

  const statusFilter = document.getElementById('statusFilter')?.value || '';
  let filtered = allBorrows;

  if (statusFilter) {
    filtered = allBorrows.filter((b) => b.status === statusFilter);
  }

  tbody.innerHTML = '';

  if (!filtered.length) {
    tbody.innerHTML =
      '<tr><td colspan="6" class="text-center text-muted">No borrow records found.</td></tr>';
    return;
  }

  filtered.forEach((b) => {
    const row = document.createElement('tr');
    const returnDate = b.returnDate ? new Date(b.returnDate).toLocaleDateString() : '—';

    let statusBadge = '';
    if (b.status === 'returned') statusBadge = '<span class="badge bg-success">Returned</span>';
    else if (b.status === 'overdue') statusBadge = '<span class="badge bg-danger">Overdue</span>';
    else statusBadge = '<span class="badge bg-warning text-dark">Issued</span>';

    row.innerHTML = `
      <td><strong>${b.book?.title || 'N/A'}</strong><br><small class="text-muted">${b.book?.isbn || ''}</small></td>
      <td>${new Date(b.issueDate).toLocaleDateString()}</td>
      <td>${new Date(b.dueDate).toLocaleDateString()}</td>
      <td>${returnDate}</td>
      <td>${statusBadge}</td>
      <td>${b.fineAmount > 0 ? `<span class="badge bg-danger">$${b.fineAmount.toFixed(2)}</span>` : '—'}</td>`;
    tbody.appendChild(row);
  });
}

async function requestReturn(borrowId) {
  if (!confirm('Submit a return request for this book? Visit the library for final approval.')) return;

  try {
    const res = await apiRequest(`${API_ENDPOINTS.borrows}/request-return/${borrowId}`, {
      method: 'POST',
    });
    showMemberToast(res.message || 'Return request submitted');
    await loadCurrentBorrows();
  } catch (error) {
    showMemberToast(error.message || 'Failed to submit return request', 'danger');
  }
}

document.getElementById('statusFilter')?.addEventListener('change', renderBorrowHistory);

loadCurrentBorrows();
