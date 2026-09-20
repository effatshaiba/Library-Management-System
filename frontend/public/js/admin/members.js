if (!requireAuth(['admin', 'librarian'])) throw new Error('Unauthorized');

let activeMembersList = [];
let currentPage = 1;
let totalPages = 1;
const PAGE_LIMIT = 10;
let addMemberModal = null;
let editMemberModal = null;
let viewMemberModal = null;

async function loadMembers(page = 1, search = '') {
  try {
    currentPage = page;
    const params = new URLSearchParams({ page, limit: PAGE_LIMIT });
    if (search) params.set('search', search);

    const res = await apiRequest(`${API_ENDPOINTS.members}?${params.toString()}`);
    activeMembersList = res.data;
    totalPages = res.pagination?.pages || 1;

    renderMemberTable(activeMembersList);
    renderPagination(res.pagination?.total || 0, currentPage, PAGE_LIMIT);
  } catch (error) {
    console.error('Failed to load members:', error);
    showAdminToast(error.message || 'Failed to load members', 'danger');
  }
}

function renderMemberTable(members) {
  const tbody = document.getElementById('membersTable');
  tbody.innerHTML = '';

  if (!members.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No members found</td></tr>';
    return;
  }
  
  members.forEach((member) => {
    const row = document.createElement('tr');
    const statusBadge =
      member.status === 'active'
        ? '<span class="badge bg-success">Active</span>'
        : '<span class="badge bg-danger">Inactive</span>';
    const memberDate = member.createdAt ? new Date(member.createdAt).toLocaleDateString() : '—';

    row.innerHTML = `
      <td><strong>${member.name}</strong></td>
      <td>${member.email}</td>
      <td>${member.phone || '—'}</td>
      <td>${memberDate}</td>
      <td>${statusBadge}</td>
      <td><span class="badge bg-secondary">${member.borrowedCount || 0}</span></td>
      <td>
        <button class="btn btn-sm btn-outline-info me-1" onclick="showViewModal('${member._id}')" title="View">
          <i class="fa-solid fa-eye"></i>
        </button>
        <button class="btn btn-sm btn-outline-primary me-1" onclick="showEditModal('${member._id}')" title="Edit">
          <i class="fa-solid fa-pen"></i>
        </button>
        <button class="btn btn-sm btn-outline-danger" onclick="deleteMember('${member._id}')" title="Delete">
          <i class="fa-solid fa-trash"></i>
        </button>
      </td>`;
    tbody.appendChild(row);
  });
}

function renderPagination(total, page, limit) {
  const container = document.getElementById('membersPagination');
  if (!container) return;

  const pages = Math.max(1, Math.ceil(total / limit));
  container.innerHTML = '';

  if (pages <= 1) return;

  const prevDisabled = page <= 1 ? 'disabled' : '';
  const nextDisabled = page >= pages ? 'disabled' : '';
  const search = document.getElementById('searchInput')?.value || '';

  container.innerHTML = `
    <nav>
      <ul class="pagination pagination-sm mb-0">
        <li class="page-item ${prevDisabled}">
          <button class="page-link" ${prevDisabled ? 'disabled' : ''} onclick="loadMembers(${page - 1}, '${search.replace(/'/g, "\\'")}')">Prev</button>
        </li>
        <li class="page-item active"><span class="page-link">${page} / ${pages}</span></li>
        <li class="page-item ${nextDisabled}">
          <button class="page-link" ${nextDisabled ? 'disabled' : ''} onclick="loadMembers(${page + 1}, '${search.replace(/'/g, "\\'")}')">Next</button>
        </li>
      </ul>
    </nav>`;
}

function searchMembers(query) {
  loadMembers(1, query);
}

function showAddModal() {
  document.getElementById('addMemberForm').reset();
  document.getElementById('addMemberModalTitle').textContent = 'Add New Member';
  addMemberModal?.show();
}

function showEditModal(id) {
  const member = activeMembersList.find((m) => m._id === id);
  if (!member) return;

  document.getElementById('editMemberId').value = member._id;
  document.getElementById('editMemberName').value = member.name;
  document.getElementById('editMemberEmail').value = member.email;
  document.getElementById('editMemberPhone').value = member.phone || '';
  document.getElementById('editMemberStatus').value = member.status || 'active';
  document.getElementById('editMemberResetPassword').checked = false;

  editMemberModal?.show();
}

async function showViewModal(id) {
  try {
    const res = await apiRequest(`${API_ENDPOINTS.members}/${id}`);
    const { member, borrowHistory, fines } = res.data;

    document.getElementById('detailName').textContent = member.name;
    document.getElementById('detailEmail').textContent = member.email;
    document.getElementById('detailPhone').textContent = member.phone || '—';
    document.getElementById('detailRole').textContent = member.role;
    document.getElementById('detailJoined').textContent = member.createdAt
      ? new Date(member.createdAt).toLocaleDateString()
      : '—';
    document.getElementById('detailStatus').innerHTML =
      member.status === 'active'
        ? '<span class="badge bg-success">Active</span>'
        : '<span class="badge bg-danger">Inactive</span>';

    const totalFinesDue = (fines || [])
      .filter((f) => !f.paidStatus && !f.waiveStatus)
      .reduce((sum, f) => sum + (f.amount || 0), 0);
    document.getElementById('detailFinesAmount').textContent = `$${totalFinesDue.toFixed(2)}`;
    document.getElementById('detailBorrowedCount').textContent = member.borrowedCount || 0;

    const avatarContainer = document.getElementById('detailAvatarContainer');
    if (member.profilePic) {
      avatarContainer.innerHTML = `<img src="http://localhost:5000${member.profilePic}" alt="Profile" class="img-thumbnail" style="width:220px;height:100%;object-fit:cover;">`;
    } else {
      avatarContainer.textContent = (member.name || 'M').charAt(0).toUpperCase();
    }

    const borrowsTbody = document.getElementById('detailBorrowsTable');
    borrowsTbody.innerHTML = '';
    if (!borrowHistory?.length) {
      borrowsTbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No borrows yet.</td></tr>';
    } else {
      borrowHistory.forEach((b) => {
        const row = document.createElement('tr');
        const statusBadge =
          b.status === 'returned'
            ? '<span class="badge bg-success">Returned</span>'
            : b.status === 'overdue'
              ? '<span class="badge bg-danger">Overdue</span>'
              : '<span class="badge bg-warning text-dark">Issued</span>';
        row.innerHTML = `
          <td><strong>${b.book?.title || 'Unknown'}</strong></td>
          <td>${new Date(b.issueDate).toLocaleDateString()}</td>
          <td>${new Date(b.dueDate).toLocaleDateString()}</td>
          <td>${b.returnDate ? new Date(b.returnDate).toLocaleDateString() : '—'}</td>
          <td>${statusBadge}</td>`;
        borrowsTbody.appendChild(row);
      });
    }

    const finesTbody = document.getElementById('detailFinesTable');
    finesTbody.innerHTML = '';
    if (!fines?.length) {
      finesTbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No fines.</td></tr>';
    } else {
      fines.forEach((f) => {
        const row = document.createElement('tr');
        let statusText = f.paidStatus
          ? '<span class="badge bg-success">Paid</span>'
          : f.waiveStatus
            ? '<span class="badge bg-secondary">Waived</span>'
            : '<span class="badge bg-danger">Unpaid</span>';
        row.innerHTML = `
          <td>${f.reason || 'N/A'}</td>
          <td>$${(f.amount || 0).toFixed(2)}</td>
          <td>${statusText}</td>
          <td>${new Date(f.createdAt).toLocaleDateString()}</td>`;
        finesTbody.appendChild(row);
      });
    }

    viewMemberModal?.show();
  } catch (error) {
    showAdminToast(error.message || 'Failed to load member details', 'danger');
  }
}

async function createMember(data) {
  await apiRequest(API_ENDPOINTS.members, {
    method: 'POST',
    body: JSON.stringify(data),
  });
  addMemberModal?.hide();
  document.getElementById('addMemberForm').reset();
  showAdminToast('Member created successfully');
  loadMembers(currentPage, document.getElementById('searchInput')?.value || '');
}

async function updateMember(id, data) {
  await apiRequest(`${API_ENDPOINTS.members}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  editMemberModal?.hide();
  showAdminToast('Member updated successfully');
  loadMembers(currentPage, document.getElementById('searchInput')?.value || '');
}

async function deleteMember(id) {
  if (!confirm('Are you sure you want to delete (disable) this member?')) return;
  try {
    await apiRequest(`${API_ENDPOINTS.members}/${id}`, { method: 'DELETE' });
    showAdminToast('Member deleted successfully');
    loadMembers(currentPage, document.getElementById('searchInput')?.value || '');
  } catch (error) {
    showAdminToast(error.message || 'Failed to delete member', 'danger');
  }
}

function handleSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const formData = Object.fromEntries(new FormData(form).entries());

  if (form.id === 'addMemberForm') {
    if (!formData.password) delete formData.password;
    createMember(formData);
  } else if (form.id === 'editMemberForm') {
    const id = document.getElementById('editMemberId').value;
    formData.resetPassword = formData.resetPassword === 'true';
    updateMember(id, formData);
  }
}

function initMembersPage() {
  addMemberModal = new bootstrap.Modal(document.getElementById('addMemberModal'));
  editMemberModal = new bootstrap.Modal(document.getElementById('editMemberModal'));
  viewMemberModal = new bootstrap.Modal(document.getElementById('viewMemberModal'));

  document.getElementById('addMemberBtn')?.addEventListener('click', showAddModal);
  document.getElementById('addMemberForm')?.addEventListener('submit', handleSubmit);
  document.getElementById('editMemberForm')?.addEventListener('submit', handleSubmit);
  document.getElementById('searchInput')?.addEventListener('input', (e) => searchMembers(e.target.value));

  loadMembers();
}

initAdminPage(initMembersPage);
