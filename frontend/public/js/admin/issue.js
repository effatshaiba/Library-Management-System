if (!requireAuth(['admin', 'librarian'])) throw new Error('Unauthorized');

let availableBooks = [];
let allMembers = [];

async function loadBorrowRecords() {
  await Promise.all([loadAvailableBooks(), loadMembersForSelect(), loadRecentIssues()]);
}

async function loadAvailableBooks() {
  try {
    const res = await apiRequest(`${API_ENDPOINTS.books}?availability=available&limit=100`);
    availableBooks = res.data;
    const select = document.getElementById('bookSelect');
    if (!select) return;
    select.innerHTML = '<option value="">— Choose Available Book —</option>';
    availableBooks.forEach((book) => {
      const option = document.createElement('option');
      option.value = book._id;
      option.textContent = `${book.title} (${book.available} available)`;
      select.appendChild(option);
    });
  } catch (error) {
    console.error('Failed to load books:', error);
    showAdminToast('Failed to load books', 'danger');
  }
}

async function loadMembersForSelect() {
  try {
    const res = await apiRequest(`${API_ENDPOINTS.members}?limit=100&status=active`);
    allMembers = res.data;
    const select = document.getElementById('memberSelect');
    if (!select) return;
    select.innerHTML = '<option value="">— Choose Member —</option>';
    allMembers.forEach((member) => {
      const option = document.createElement('option');
      option.value = member._id;
      option.textContent = `${member.name} (${member.email})`;
      select.appendChild(option);
    });
  } catch (error) {
    console.error('Failed to load members:', error);
    showAdminToast('Failed to load members', 'danger');
  }
}

async function getMemberInfo(id) {
  const card = document.getElementById('memberInfoCard');
  if (!id) {
    card?.classList.add('d-none');
    return;
  }

  try {
    const res = await apiRequest(`${API_ENDPOINTS.members}/${id}`);
    const { member, fines } = res.data;

    document.getElementById('infoMemberName').textContent = member.name;
    document.getElementById('infoMemberStatus').innerHTML =
      member.status === 'active'
        ? '<span class="badge bg-success">Active</span>'
        : '<span class="badge bg-danger">Inactive</span>';
    document.getElementById('infoMemberBorrowed').textContent = member.borrowedCount || 0;

    const totalFinesDue = (fines || [])
      .filter((f) => !f.paidStatus && !f.waiveStatus)
      .reduce((sum, f) => sum + (f.amount || 0), 0);
    const finesEl = document.getElementById('infoMemberFines');
    finesEl.textContent = `$${totalFinesDue.toFixed(2)}`;
    finesEl.className = totalFinesDue > 0 ? 'fw-bold fs-5 text-danger' : 'fw-bold fs-5 text-success';

    card?.classList.remove('d-none');
  } catch (error) {
    console.error('Failed to load member info:', error);
  }
}

function showBookInfo(id) {
  const card = document.getElementById('bookInfoCard');
  if (!id) {
    card?.classList.add('d-none');
    return;
  }

  const book = availableBooks.find((b) => b._id === id);
  if (!book) return;

  document.getElementById('infoBookTitle').textContent = book.title;
  document.getElementById('infoBookISBN').textContent = book.isbn;
  document.getElementById('infoBookAvailable').textContent = `${book.available} / ${book.quantity}`;
  document.getElementById('infoBookDetails').textContent = `Author: ${book.author?.name || 'N/A'} | Publisher: ${book.publisher?.name || 'N/A'}`;
  card?.classList.remove('d-none');
}

function showIssueModal() {
  document.getElementById('issueBookForm')?.reset();
  setDefaultDueDate();
  document.getElementById('memberInfoCard')?.classList.add('d-none');
  document.getElementById('bookInfoCard')?.classList.add('d-none');
  loadBorrowRecords();
}

function setDefaultDueDate() {
  const dueDateInput = document.getElementById('dueDate');
  if (!dueDateInput) return;
  const defaultDue = new Date();
  defaultDue.setDate(defaultDue.getDate() + 14);
  dueDateInput.value = defaultDue.toISOString().split('T')[0];
}

async function issueBook(bookId, memberId, dueDate) {
  const body = { memberId, bookId };
  if (dueDate) body.dueDate = dueDate;

  const res = await apiRequest(`${API_ENDPOINTS.borrows}/issue`, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  showAdminToast(res.message || 'Book issued successfully');
  document.getElementById('issueBookForm')?.reset();
  setDefaultDueDate();
  document.getElementById('memberInfoCard')?.classList.add('d-none');
  document.getElementById('bookInfoCard')?.classList.add('d-none');
  await loadBorrowRecords();
}

async function loadRecentIssues() {
  try {
    const res = await apiRequest(`${API_ENDPOINTS.borrows}?limit=10`);
    const tbody = document.getElementById('recentIssuesTable');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (!res.data.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No recent issues found.</td></tr>';
      return;
    }

    res.data.forEach((borrow) => {
      const row = document.createElement('tr');
      const statusBadge =
        borrow.status === 'returned'
          ? '<span class="badge bg-success">Returned</span>'
          : borrow.status === 'overdue'
            ? '<span class="badge bg-danger">Overdue</span>'
            : '<span class="badge bg-warning text-dark">Issued</span>';
      row.innerHTML = `
        <td><strong>${borrow.user?.name || 'N/A'}</strong><br><small class="text-muted">${borrow.user?.email || ''}</small></td>
        <td><strong>${borrow.book?.title || 'N/A'}</strong><br><small class="text-muted">${borrow.book?.isbn || ''}</small></td>
        <td>${new Date(borrow.issueDate).toLocaleDateString()}</td>
        <td>${new Date(borrow.dueDate).toLocaleDateString()}</td>
        <td>${statusBadge}</td>`;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error('Failed to load recent issues:', error);
  }
}

function handleIssue(e) {
  e.preventDefault();
  const memberId = document.getElementById('memberSelect').value;
  const bookId = document.getElementById('bookSelect').value;
  const dueDate = document.getElementById('dueDate').value;

  if (!memberId || !bookId) {
    showAdminToast('Please select a member and book', 'danger');
    return;
  }

  issueBook(bookId, memberId, dueDate).catch((error) => {
    showAdminToast(error.message || 'Failed to issue book', 'danger');
  });
}

function initIssuePage() {
  document.getElementById('issueBookBtn')?.addEventListener('click', showIssueModal);
  document.getElementById('memberSelect')?.addEventListener('change', (e) => getMemberInfo(e.target.value));
  document.getElementById('bookSelect')?.addEventListener('change', (e) => showBookInfo(e.target.value));
  document.getElementById('issueBookForm')?.addEventListener('submit', handleIssue);
  setDefaultDueDate();
  loadBorrowRecords();
}

initAdminPage(initIssuePage);
