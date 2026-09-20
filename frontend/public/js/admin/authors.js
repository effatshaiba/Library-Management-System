// authors.js — Admin Author Management
document.addEventListener('DOMContentLoaded', function () {
  if (!requireAuth(['admin', 'librarian'])) return;

  // State
  let authorsList = [];
  let bookCountsMap = {};
  let currentSearch = '';

  // DOM refs
  const authorsTable = document.getElementById('authorsTable');
  const searchInput = document.getElementById('searchInput');

  // ── Toast helper ──────────────────────────────────────────────────
  function showToast(message, type = 'success') {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container position-fixed top-0 end-0 p-3';
      container.style.zIndex = '1090';
      document.body.appendChild(container);
    }
    const bgClass = type === 'success' ? 'bg-success' : 'bg-danger';
    const icon = type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle';
    const toastEl = document.createElement('div');
    toastEl.className = `toast align-items-center text-white ${bgClass} border-0`;
    toastEl.setAttribute('role', 'alert');
    toastEl.innerHTML = `
      <div class="d-flex">
        <div class="toast-body"><i class="fa-solid ${icon} me-2"></i>${message}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
      </div>`;
    container.appendChild(toastEl);
    const toast = new bootstrap.Toast(toastEl, { delay: 3500 });
    toast.show();
    toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
  }

  // ── Load Authors ──────────────────────────────────────────────────
  async function loadAuthors(search = '') {
    try {
      currentSearch = search;
      authorsTable.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4"><i class="fa-solid fa-circle-notch fa-spin me-2"></i>Loading authors…</td></tr>';

      await fetchBookCounts();

      const url = search
        ? `${API_ENDPOINTS.authors}?search=${encodeURIComponent(search)}`
        : API_ENDPOINTS.authors;
      const res = await apiRequest(url);
      authorsList = res.data;

      renderAuthorTable(authorsList);
    } catch (error) {
      console.error('Failed to load authors:', error);
      authorsTable.innerHTML = `<tr><td colspan="6" class="text-center text-danger py-4">Failed to load authors: ${error.message}</td></tr>`;
    }
  }

  async function fetchBookCounts() {
    try {
      const res = await apiRequest(`${API_ENDPOINTS.books}?limit=1000`);
      bookCountsMap = {};
      if (res && res.data) {
        res.data.forEach(book => {
          const authId = book.author?._id || book.author;
          if (authId) bookCountsMap[authId] = (bookCountsMap[authId] || 0) + 1;
        });
      }
    } catch (error) {
      console.error('Failed to get book counts:', error);
    }
  }

  // ── Render Table ──────────────────────────────────────────────────
  function renderAuthorTable(authors) {
    authorsTable.innerHTML = '';
    if (!authors || authors.length === 0) {
      authorsTable.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">No authors found</td></tr>';
      return;
    }

    authors.forEach(auth => {
      const row = document.createElement('tr');
      const count = bookCountsMap[auth._id] || 0;

      row.innerHTML = `
        <td><span class="fw-semibold text-dark">${auth.name}</span></td>
        <td>${auth.nationality || '<span class="text-muted small">—</span>'}</td>
        <td>${auth.birthYear || '<span class="text-muted small">—</span>'}</td>
        <td>
          <div class="text-truncate" style="max-width:250px;" title="${auth.bio || ''}">
            ${auth.bio || '<span class="text-muted small">No biography</span>'}
          </div>
        </td>
        <td><span class="badge bg-secondary-subtle text-secondary border border-secondary-subtle px-2 py-1">${count} books</span></td>
        <td>
          <div class="d-flex gap-1">
            <button class="btn btn-action edit" data-id="${auth._id}" title="Edit Author">
              <i class="fa-solid fa-pencil"></i>
            </button>
            <button class="btn btn-action delete" data-id="${auth._id}" data-name="${auth.name}" title="Delete Author">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>`;
      authorsTable.appendChild(row);
    });

    // Event delegation for edit/delete
    authorsTable.querySelectorAll('.btn-action.edit').forEach(btn => {
      btn.addEventListener('click', () => showEditAuthorModal(btn.dataset.id));
    });
    authorsTable.querySelectorAll('.btn-action.delete').forEach(btn => {
      btn.addEventListener('click', () => confirmDeleteAuthor(btn.dataset.id, btn.dataset.name));
    });
  }

  // ── Show Add Modal ────────────────────────────────────────────────
  function showAddAuthorModal() {
    document.getElementById('addAuthorForm').reset();
    const modal = new bootstrap.Modal(document.getElementById('addAuthorModal'));
    modal.show();
  }

  // ── Show Edit Modal ───────────────────────────────────────────────
  function showEditAuthorModal(id) {
    const auth = authorsList.find(a => a._id === id);
    if (!auth) return;

    document.getElementById('editAuthorId').value = auth._id;
    document.getElementById('editAuthorName').value = auth.name;
    document.getElementById('editAuthorNationality').value = auth.nationality || '';
    document.getElementById('editAuthorBirthYear').value = auth.birthYear || '';
    document.getElementById('editAuthorBio').value = auth.bio || '';

    const modal = new bootstrap.Modal(document.getElementById('editAuthorModal'));
    modal.show();
  }

  // ── Create Author ─────────────────────────────────────────────────
  document.getElementById('addAuthorForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(this));
    if (data.birthYear) data.birthYear = parseInt(data.birthYear, 10);
    else delete data.birthYear;

    try {
      await apiRequest(API_ENDPOINTS.authors, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      bootstrap.Modal.getInstance(document.getElementById('addAuthorModal')).hide();
      this.reset();
      showToast('Author created successfully');
      loadAuthors(currentSearch);
    } catch (error) {
      showToast('Error saving author: ' + error.message, 'error');
    }
  });

  // ── Update Author ─────────────────────────────────────────────────
  document.getElementById('editAuthorForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const id = document.getElementById('editAuthorId').value;
    const data = Object.fromEntries(new FormData(this));
    if (data.birthYear) data.birthYear = parseInt(data.birthYear, 10);
    else delete data.birthYear;

    try {
      await apiRequest(`${API_ENDPOINTS.authors}/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      bootstrap.Modal.getInstance(document.getElementById('editAuthorModal')).hide();
      this.reset();
      showToast('Author updated successfully');
      loadAuthors(currentSearch);
    } catch (error) {
      showToast('Error updating author: ' + error.message, 'error');
    }
  });

  // ── Delete Author ─────────────────────────────────────────────────
  let authorIdToDelete = null;
  function confirmDeleteAuthor(id, name) {
    authorIdToDelete = id;
    document.getElementById('deleteAuthorNameText').textContent = name;
    const modal = new bootstrap.Modal(document.getElementById('deleteAuthorModal'));
    modal.show();
  }

  document.getElementById('confirmDeleteAuthorBtn').addEventListener('click', async () => {
    if (!authorIdToDelete) return;
    try {
      await apiRequest(`${API_ENDPOINTS.authors}/${authorIdToDelete}`, { method: 'DELETE' });
      bootstrap.Modal.getInstance(document.getElementById('deleteAuthorModal')).hide();
      authorIdToDelete = null;
      showToast('Author deleted successfully');
      loadAuthors(currentSearch);
    } catch (error) {
      showToast('Error deleting author: ' + error.message, 'error');
    }
  });

  // ── Search (debounced) ────────────────────────────────────────────
  let debounceTimer;
  searchInput?.addEventListener('input', e => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => loadAuthors(e.target.value), 350);
  });

  // ── Add Author button ─────────────────────────────────────────────
  document.getElementById('addAuthorBtn')?.addEventListener('click', showAddAuthorModal);

  // ── Set user name ─────────────────────────────────────────────────
  const userNameEl = document.getElementById('userName');
  if (userNameEl) userNameEl.textContent = getUser()?.name || 'Admin';

  // ── Boot ──────────────────────────────────────────────────────────
  loadAuthors();
});
