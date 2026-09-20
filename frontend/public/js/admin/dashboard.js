if (!requireAuth(['admin', 'librarian'])) throw new Error('Unauthorized');

const user = getUser();
document.getElementById('userName').textContent = user.name;

async function loadDashboard() {
  try {
    const res = await apiRequest(API_ENDPOINTS.dashboardAdmin);
    const { summary, recentActivities } = res.data;
    document.getElementById('totalBooks').textContent = summary.totalBooks;
    document.getElementById('totalMembers').textContent = summary.totalMembers;
    document.getElementById('activeBorrows').textContent = summary.totalIssuedBooks;
    document.getElementById('pendingFines').textContent = summary.pendingFines;

    const tbody = document.getElementById('activityTable');
    tbody.innerHTML = '';

    if (recentActivities.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="text-center">No recent activity</td></tr>';
      return;
    }

    recentActivities.forEach((item) => {
      const row = document.createElement('tr');
      const statusClass = item.status === 'returned' ? 'success' : item.status === 'overdue' ? 'danger' : 'primary';
      row.innerHTML = `
        <td>${item.member?.name || 'N/A'}</td>
        <td>${item.book?.title || 'N/A'}</td>
        <td><span class="badge bg-${statusClass}">${item.status}</span></td>
        <td>${new Date(item.dueDate).toLocaleDateString()}</td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error('Failed to load dashboard:', error);
  }
}

loadDashboard();
