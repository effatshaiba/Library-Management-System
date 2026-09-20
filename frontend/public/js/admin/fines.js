if (!requireAuth(['admin', 'librarian'])) throw new Error('Unauthorized');

let allFines = [];
let addFineModal = null;
let editFineModal = null;
let payFineModal = null;
let selectedFineId = null;

async function loadFines(page = 1, search = '') {
  try {
    const res = await apiRequest(`${API_ENDPOINTS.fines}?limit=100&page=${page}`);
    allFines = res.data;
    if (search) {
      searchFines(search);
    } else {
      renderFinesTable(allFines);
    }
  } catch (error) {
    console.error('Failed to load fines:', error);
    showAdminToast('Failed to load fines', 'danger');
  }
}

function renderFinesTable(list) {
  const tbody = document.getElementById('finesTable');
  tbody.innerHTML = '';

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No fines found.</td></tr>';
    return;
  }

  list.forEach((fine) => {
    const row = document.createElement('tr');
    const date = new Date(fine.createdAt).toLocaleDateString();
    const bookTitle = fine.borrow?.book?.title || 'N/A';

    let statusBadge = '';
    let actions = '';

    if (fine.waiveStatus) {
      statusBadge = '<span class="badge bg-secondary">Waived</span>';
    } else if (fine.paidStatus) {
      statusBadge = '<span class="badge bg-success">Paid</span>';
    } else {
      statusBadge = '<span class="badge bg-danger">Unpaid</span>';
      actions = `
        <button class="btn btn-sm btn-success me-1" onclick="showPayModal('${fine._id}')"><i class="fa-solid fa-dollar-sign"></i> Pay</button>
        <button class="btn btn-sm btn-outline-primary me-1" onclick="showEditModal('${fine._id}')"><i class="fa-solid fa-pen"></i></button>
        <button class="btn btn-sm btn-outline-danger me-1" onclick="deleteFine('${fine._id}')"><i class="fa-solid fa-trash"></i></button>
        <button class="btn btn-sm btn-outline-secondary" onclick="waiveFine('${fine._id}')">Waive</button>`;
    }

    row.innerHTML = `
      <td><strong>${fine.user?.name || 'N/A'}</strong><br><small class="text-muted">${fine.user?.email || ''}</small></td>
      <td>${bookTitle}</td>
      <td><strong>$${Number(fine.amount).toFixed(2)}</strong></td>
      <td>${fine.reason || '—'}</td>
      <td>${date}</td>
      <td>${statusBadge}</td>
      <td>${actions || '—'}</td>`;
    tbody.appendChild(row);
  });
}

function searchFines(query) {
  const q = query.toLowerCase().trim();
  if (!q) {
    renderFinesTable(allFines);
    return;
  }
  const filtered = allFines.filter((fine) => {
    const member = (fine.user?.name || '').toLowerCase();
    const email = (fine.user?.email || '').toLowerCase();
    const reason = (fine.reason || '').toLowerCase();
    const book = (fine.borrow?.book?.title || '').toLowerCase();
    return member.includes(q) || email.includes(q) || reason.includes(q) || book.includes(q);
  });
  renderFinesTable(filtered);
}

async function loadBorrowDropdown() {
  const res = await apiRequest(`${API_ENDPOINTS.borrows}?status=overdue&limit=100`);
  const select = document.getElementById('fineBorrowSelect');
  select.innerHTML = '<option value="">— Select Overdue Borrow —</option>';

  res.data.forEach((borrow) => {
    const daysOverdue = borrow.daysOverdue || 0;
    const estFine = daysOverdue * (librarySettings?.finePerDay || 10);
    select.innerHTML += `<option value="${borrow._id}" data-user="${borrow.user?._id}" data-amount="${estFine}" data-reason="Overdue by ${daysOverdue} day(s)">
      ${borrow.user?.name} — ${borrow.book?.title} ($${estFine.toFixed(2)})
    </option>`;
  });
}

let librarySettings = null;

async function showAddModal() {
  document.getElementById('fineForm').reset();
  document.getElementById('fineFormMode').value = 'create';
  document.getElementById('fineModalTitle').textContent = 'Add Fine';
  document.getElementById('fineBorrowGroup').classList.remove('d-none');
  document.getElementById('fineBorrowSelect').required = true;

  try {
    if (!librarySettings) {
      const settingsRes = await apiRequest(API_ENDPOINTS.settings);
      librarySettings = settingsRes.data;
    }
    await loadBorrowDropdown();
    addFineModal?.show();
  } catch (error) {
    showAdminToast('Failed to load borrow records', 'danger');
  }
}

function showEditModal(id) {
  const fine = allFines.find((f) => f._id === id);
  if (!fine) return;

  document.getElementById('fineFormMode').value = 'edit';
  document.getElementById('fineEditId').value = fine._id;
  document.getElementById('fineModalTitle').textContent = 'Edit Fine';
  document.getElementById('fineAmount').value = fine.amount;
  document.getElementById('fineReason').value = fine.reason || '';
  document.getElementById('fineBorrowGroup').classList.add('d-none');
  document.getElementById('fineBorrowSelect').required = false;
  addFineModal?.show();
}

function showPayModal(id) {
  const fine = allFines.find((f) => f._id === id);
  if (!fine) return;
  selectedFineId = id;
  document.getElementById('payFineAmount').textContent = `$${Number(fine.amount).toFixed(2)}`;
  document.getElementById('payFineMember').textContent = fine.user?.name || 'N/A';
  document.getElementById('payFineBook').textContent = fine.borrow?.book?.title || 'N/A';
  payFineModal?.show();
}

async function createFine(data) {
  await apiRequest(API_ENDPOINTS.fines, {
    method: 'POST',
    body: JSON.stringify(data),
  });
  addFineModal?.hide();
  showAdminToast('Fine created successfully');
  loadFines();
}

async function updateFine(id, data) {
  await apiRequest(`${API_ENDPOINTS.fines}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  addFineModal?.hide();
  showAdminToast('Fine updated successfully');
  loadFines();
}

async function deleteFine(id) {
  if (!confirm('Delete this fine?')) return;
  try {
    await apiRequest(`${API_ENDPOINTS.fines}/${id}`, { method: 'DELETE' });
    showAdminToast('Fine deleted');
    loadFines();
  } catch (error) {
    showAdminToast(error.message || 'Failed to delete fine', 'danger');
  }
}

async function payFine(id) {
  try {
    const fineId = id || selectedFineId;
    const res = await apiRequest(`${API_ENDPOINTS.fines}/${fineId}/pay`, {
      method: 'PUT',
      body: JSON.stringify({ paymentMethod: 'cash' }),
    });
    payFineModal?.hide();
    showAdminToast(res.message || 'Fine paid');
    loadFines();
  } catch (error) {
    showAdminToast(error.message || 'Failed to pay fine', 'danger');
  }
}

async function waiveFine(id) {
  if (!confirm('Waive this fine?')) return;
  try {
    await apiRequest(`${API_ENDPOINTS.fines}/${id}/waive`, { method: 'PUT' });
    showAdminToast('Fine waived');
    loadFines();
  } catch (error) {
    showAdminToast(error.message || 'Failed to waive fine', 'danger');
  }
}

function handleFineBorrowChange() {
  const select = document.getElementById('fineBorrowSelect');
  const option = select.options[select.selectedIndex];
  if (!option?.dataset.user) return;
  document.getElementById('fineUserId').value = option.dataset.user;
  document.getElementById('fineAmount').value = Number(option.dataset.amount || 0).toFixed(2);
  document.getElementById('fineReason').value = option.dataset.reason || '';
}

function handleSubmit(e) {
  e.preventDefault();
  const mode = document.getElementById('fineFormMode').value;

  if (mode === 'create') {
    const data = {
      userId: document.getElementById('fineUserId').value,
      borrowId: document.getElementById('fineBorrowSelect').value,
      amount: Number(document.getElementById('fineAmount').value),
      reason: document.getElementById('fineReason').value,
    };
    if (!data.userId || !data.borrowId || !data.amount) {
      showAdminToast('Please fill all required fields', 'danger');
      return;
    }
    createFine(data).catch((err) => showAdminToast(err.message, 'danger'));
  } else {
    const id = document.getElementById('fineEditId').value;
    updateFine(id, {
      amount: Number(document.getElementById('fineAmount').value),
      reason: document.getElementById('fineReason').value,
    }).catch((err) => showAdminToast(err.message, 'danger'));
  }
}

function initFinesPage() {
  addFineModal = new bootstrap.Modal(document.getElementById('fineModal'));
  payFineModal = new bootstrap.Modal(document.getElementById('payFineModal'));

  document.getElementById('addFineBtn')?.addEventListener('click', showAddModal);
  document.getElementById('fineForm')?.addEventListener('submit', handleSubmit);
  document.getElementById('confirmPayBtn')?.addEventListener('click', () => payFine());
  document.getElementById('fineBorrowSelect')?.addEventListener('change', handleFineBorrowChange);
  document.getElementById('searchInput')?.addEventListener('input', (e) => searchFines(e.target.value));

  loadFines();
}

initAdminPage(initFinesPage);
