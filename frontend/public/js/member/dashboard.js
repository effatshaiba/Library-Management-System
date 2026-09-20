if (!requireAuth(['member'])) throw new Error('Unauthorized');

const currentUser = getUser();
let myBorrows = [];

async function loadDashboardStats() {
  try {
    const [dashboardRes, borrowsRes] = await Promise.all([
      apiRequest(API_ENDPOINTS.dashboardMember),
      apiRequest(`${API_ENDPOINTS.borrows}/my-borrows?limit=100`),
    ]);

    myBorrows = borrowsRes.data;
    const stats = dashboardRes.data;

    document.getElementById('statBorrowedCount').textContent =
      stats.currentlyBorrowed?.length ?? stats.readingStatistics?.currentlyBorrowed ?? 0;
    document.getElementById('statReturnedCount').textContent = stats.returnedCount ?? 0;
    document.getElementById('statActiveReservations').textContent = stats.activeReservations ?? 0;

    const pendingTotal = stats.pendingFines?.total ?? 0;
    const currency = stats.pendingFines?.currency || '$';
    document.getElementById('statPendingFines').textContent = `${currency}${Number(pendingTotal).toFixed(2)}`;
  } catch (error) {
    console.error('Failed to load dashboard stats:', error);
    showMemberToast('Failed to load dashboard statistics', 'danger');
  }
}

async function loadCurrentBorrows() {
  const tbody = document.getElementById('currentBorrowsTable');
  tbody.innerHTML = '';

  const activeBorrows = myBorrows.filter((b) => b.status === 'issued' || b.status === 'overdue');

  if (activeBorrows.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="4" class="text-center text-muted">You have no active borrowed books.</td></tr>';
    return;
  }

  activeBorrows.forEach((b) => {
    const row = document.createElement('tr');
    const issueDate = new Date(b.issueDate).toLocaleDateString();
    const dueDate = new Date(b.dueDate).toLocaleDateString();

    const statusBadge =
      b.status === 'overdue'
        ? '<span class="badge bg-danger">Overdue</span>'
        : '<span class="badge bg-warning text-dark">Issued</span>';

    row.innerHTML = `
      <td><strong>${b.book?.title || 'Unknown Book'}</strong><br><small class="text-muted">ISBN: ${b.book?.isbn || 'N/A'}</small></td>
      <td>${issueDate}</td>
      <td>${dueDate}</td>
      <td>${statusBadge}</td>`;
    tbody.appendChild(row);
  });
}

function loadRecentActivity() {
  const list = document.getElementById('recentActivityList');
  list.innerHTML = '';

  const recent = [...myBorrows]
    .sort((a, b) => new Date(b.issueDate) - new Date(a.issueDate))
    .slice(0, 5);

  if (recent.length === 0) {
    list.innerHTML = '<div class="text-center text-muted py-3">No recent activities.</div>';
    return;
  }

  recent.forEach((b) => {
    const item = document.createElement('div');
    item.className = 'd-flex justify-content-between align-items-start py-2 border-bottom';

    const issueDate = new Date(b.issueDate).toLocaleDateString();
    let text = '';
    let badgeClass = '';

    if (b.status === 'returned') {
      text = `Returned "${b.book?.title || 'Unknown'}"`;
      badgeClass = 'bg-success';
    } else if (b.status === 'overdue') {
      text = `Overdue: "${b.book?.title || 'Unknown'}"`;
      badgeClass = 'bg-danger';
    } else {
      text = `Borrowed "${b.book?.title || 'Unknown'}"`;
      badgeClass = 'bg-primary';
    }

    item.innerHTML = `
      <div class="me-auto">
        <div class="fw-bold small">${text}</div>
        <small class="text-muted">${issueDate}</small>
      </div>
      <span class="badge ${badgeClass} rounded-pill text-capitalize">${b.status}</span>`;
    list.appendChild(item);
  });
}

async function init() {
  document.getElementById('welcomeName').textContent = currentUser.name;
  await loadDashboardStats();
  loadCurrentBorrows();
  loadRecentActivity();
}

init();
