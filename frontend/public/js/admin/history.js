if (!requireAuth(['admin', 'librarian'])) throw new Error('Unauthorized');

document.getElementById('userName').textContent = getUser().name;

let fullHistory = [];

async function loadHistory() {
  try {
    const res = await apiRequest(`${API_ENDPOINTS.history}/borrows?limit=100`);
    fullHistory = res.data;
    renderHistory(fullHistory);
  } catch (error) {
    console.error('Failed to load borrow history:', error);
    const tbody = document.getElementById('historyTable');
    if (tbody) tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">Failed to load history: ${error.message}</td></tr>`;
  }
}

function renderHistory(list) {
  const tbody = document.getElementById('historyTable');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No history logs found.</td></tr>';
    return;
  }

  list.forEach(log => {
    const row = document.createElement('tr');
    
    const issueDate = new Date(log.issueDate).toLocaleDateString();
    const dueDate = new Date(log.dueDate).toLocaleDateString();
    const returnDate = log.returnDate ? new Date(log.returnDate).toLocaleDateString() : '-';
    
    const fineText = log.fineAmount > 0 
      ? `<span class="badge bg-danger">$${(log.fineAmount).toFixed(2)}</span>` 
      : '<span class="text-muted">-</span>';

    let statusBadge = '';
    if (log.status === 'returned') {
      statusBadge = '<span class="badge bg-success">Returned</span>';
    } else if (log.status === 'overdue') {
      statusBadge = '<span class="badge bg-danger">Overdue</span>';
    } else {
      statusBadge = '<span class="badge bg-warning text-dark">Issued</span>';
    }

    row.innerHTML = `
      <td>
        <strong>${log.user?.name || 'N/A'}</strong><br>
        <small class="text-muted">${log.user?.email || 'N/A'}</small>
      </td>
      <td>
        <strong>${log.book?.title || 'N/A'}</strong><br>
        <small class="text-muted">ISBN: ${log.book?.isbn || 'N/A'}</small>
      </td>
      <td>${issueDate}</td>
      <td>${dueDate}</td>
      <td>${returnDate}</td>
      <td>${statusBadge}</td>
      <td>${fineText}</td>
    `;
    tbody.appendChild(row);
  });
}

function applyFilters() {
  const query = document.getElementById('searchInput')?.value.toLowerCase().trim() || '';
  const statusVal = document.getElementById('statusFilter')?.value || '';

  const filtered = fullHistory.filter(log => {
    const userName = (log.user?.name || '').toLowerCase();
    const userEmail = (log.user?.email || '').toLowerCase();
    const bookTitle = (log.book?.title || '').toLowerCase();
    const bookISBN = (log.book?.isbn || '').toLowerCase();
    const logStatus = log.status || '';

    const matchesSearch = !query || userName.includes(query) || userEmail.includes(query) || bookTitle.includes(query) || bookISBN.includes(query);
    const matchesStatus = !statusVal || logStatus === statusVal;

    return matchesSearch && matchesStatus;
  });

  renderHistory(filtered);
}

// Event Listeners
document.getElementById('searchInput')?.addEventListener('input', applyFilters);
document.getElementById('statusFilter')?.addEventListener('change', applyFilters);

// Init
loadHistory();
