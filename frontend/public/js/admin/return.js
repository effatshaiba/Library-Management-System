if (!requireAuth(['admin', 'librarian'])) throw new Error('Unauthorized');

let activeBorrows = [];
let librarySettings = null;
let fineModal = null;

async function loadBorrowRecords() {
  await loadSettings();
  await loadIssuedBooks();
}

async function loadSettings() {
  try {
    const res = await apiRequest(API_ENDPOINTS.settings);
    librarySettings = res.data;
  } catch (error) {
    console.error('Failed to load settings:', error);
  }
}

async function loadIssuedBooks() {
  try {
    const res = await apiRequest(`${API_ENDPOINTS.borrows}?limit=100`);
    activeBorrows = res.data.filter((b) => b.status === 'issued' || b.status === 'overdue');
    document.getElementById('activeBorrowsCount').textContent = `${activeBorrows.length} books currently issued`;
    renderBorrowTable(activeBorrows);
  } catch (error) {
    console.error('Failed to load borrows:', error);
    showAdminToast('Failed to load borrow records', 'danger');
  }
}

function renderBorrowTable(list) {
  const tbody = document.getElementById('issuedBooksTable');
  tbody.innerHTML = '';

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No active borrows found.</td></tr>';
    return;
  }

  list.forEach((borrow) => {
    const row = document.createElement('tr');
    const potentialFine = calculateFine(borrow);
    const statusText =
      borrow.status === 'overdue'
        ? `<span class="badge bg-danger">Overdue</span><br><small class="text-danger fw-bold">Est. Fine: $${potentialFine.toFixed(2)}</small>`
        : '<span class="badge bg-warning text-dark">Issued</span>';

    row.innerHTML = `
      <td><strong>${borrow.user?.name || 'N/A'}</strong><br><small class="text-muted">${borrow.user?.email || ''}</small></td>
      <td><strong>${borrow.book?.title || 'N/A'}</strong><br><small class="text-muted">${borrow.book?.isbn || ''}</small></td>
      <td>${new Date(borrow.issueDate).toLocaleDateString()}</td>
      <td>${new Date(borrow.dueDate).toLocaleDateString()}</td>
      <td>${borrow.returnDate ? new Date(borrow.returnDate).toLocaleDateString() : '—'}</td>
      <td>${statusText}</td>
      <td>
        <button class="btn btn-sm btn-primary me-1" onclick="returnBook('${borrow._id}')">
          <i class="fa-solid fa-arrow-right-to-bracket me-1"></i>Return
        </button>
        <button class="btn btn-sm btn-outline-secondary" onclick="renewBook('${borrow._id}')">
          <i class="fa-solid fa-rotate me-1"></i>Renew
        </button>
      </td>`;
    tbody.appendChild(row);
  });
}

function calculateFine(borrow) {
  if (borrow.status !== 'overdue') return 0;
  const dueDate = new Date(borrow.dueDate);
  const today = new Date();
  dueDate.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((today - dueDate) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 0;
  const rate = librarySettings?.finePerDay || 10;
  return diffDays * rate;
}

function searchBorrowRecords(query) {
  const q = query.toLowerCase().trim();
  if (!q) {
    renderBorrowTable(activeBorrows);
    return;
  }
  const filtered = activeBorrows.filter((b) => {
    const userName = (b.user?.name || '').toLowerCase();
    const userEmail = (b.user?.email || '').toLowerCase();
    const bookTitle = (b.book?.title || '').toLowerCase();
    const bookISBN = (b.book?.isbn || '').toLowerCase();
    return userName.includes(q) || userEmail.includes(q) || bookTitle.includes(q) || bookISBN.includes(q);
  });
  renderBorrowTable(filtered);
}

async function returnBook(borrowId) {
  const borrow = activeBorrows.find((b) => b._id === borrowId);
  const estFine = borrow ? calculateFine(borrow) : 0;
  const msg =
    estFine > 0
      ? `Process return? Estimated overdue fine: $${estFine.toFixed(2)}`
      : 'Are you sure you want to process this return?';
  if (!confirm(msg)) return;

  try {
    const res = await apiRequest(`${API_ENDPOINTS.borrows}/return/${borrowId}`, { method: 'PUT' });
    showAdminToast(res.message || 'Book returned successfully');

    if (res.data?.fineAmount > 0) {
      showReturnModal({
        amount: res.data.fineAmount,
        reason: res.data.fine?.reason || `Overdue by ${res.data.daysOverdue} day(s)`,
      });
    }
    await loadIssuedBooks();
  } catch (error) {
    showAdminToast(error.message || 'Failed to return book', 'danger');
  }
}

async function renewBook(borrowId) {
  if (!confirm('Renew this borrow for 14 more days?')) return;
  try {
    const res = await apiRequest(`${API_ENDPOINTS.borrows}/renew/${borrowId}`, {
      method: 'PUT',
      body: JSON.stringify({ days: 14 }),
    });
    showAdminToast(res.message || 'Borrow renewed');
    await loadIssuedBooks();
  } catch (error) {
    showAdminToast(error.message || 'Failed to renew borrow', 'danger');
  }
}

function showReturnModal(fine) {
  document.getElementById('fineAmountDisplay').textContent = `$${Number(fine.amount || 0).toFixed(2)}`;
  document.getElementById('fineReasonDisplay').textContent = `Reason: ${fine.reason || 'N/A'}`;
  fineModal?.show();
}

function initReturnPage() {
  fineModal = new bootstrap.Modal(document.getElementById('fineModal'));
  document.getElementById('searchInput')?.addEventListener('input', (e) => searchBorrowRecords(e.target.value));
  loadBorrowRecords();
}

initAdminPage(initReturnPage);
