// publishers.js — Admin Publisher Management
document.addEventListener('DOMContentLoaded', function () {
  if (!requireAuth(['admin', 'librarian'])) return;

  // State
  let publishersList = [];
  let bookCountsMap = {};
  let currentSearch = '';

  // DOM refs
  const publishersTable = document.getElementById('publishersTable');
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

  // ── Load Publishers ───────────────────────────────────────────────
  async function loadPublishers(search = '') {
    try {
      currentSearch = search;
      publishersTable.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4"><i class="fa-solid fa-circle-notch fa-spin me-2"></i>Loading publishers…</td></tr>';

      await fetchBookCounts();

      const url = search
        ? `${API_ENDPOINTS.publishers}?search=${encodeURIComponent(search)}`
        : API_ENDPOINTS.publishers;
      const res = await apiRequest(url);
      publishersList = res.data;

      renderPublisherTable(publishersList);
    } catch (error) {
      console.error('Failed to load publishers:', error);
      publishersTable.innerHTML = `<tr><td colspan="6" class="text-center text-danger py-4">Failed to load publishers: ${error.message}</td></tr>`;
    }
  }

  async function fetchBookCounts() {
    try {
      const res = await apiRequest(`${API_ENDPOINTS.books}?limit=1000`);
      bookCountsMap = {};
      if (res && res.data) {
        res.data.forEach(book => {
          const pubId = book.publisher?._id || book.publisher;
          if (pubId) bookCountsMap[pubId] = (bookCountsMap[pubId] || 0) + 1;
        });
      }
    } catch (error) {
      console.error('Failed to get book counts:', error);
    }
  }

  // ── Render Table ──────────────────────────────────────────────────
  function renderPublisherTable(publishers) {
    publishersTable.innerHTML = '';
    if (!publishers || publishers.length === 0) {
      publishersTable.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">No publishers found</td></tr>';
      return;
    }

    publishers.forEach(pub => {
      const row = document.createElement('tr');
      const count = bookCountsMap[pub._id] || 0;

      row.innerHTML = `
        <td><span class="fw-semibold text-dark">${pub.name}</span></td>
        <td>${pub.address || '<span class="text-muted small">—</span>'}</td>
        <td>${pub.contact || '<span class="text-muted small">—</span>'}</td>
        <td>${pub.email || '<span class="text-muted small">—</span>'}</td>
        <td><span class="badge bg-secondary-subtle text-secondary border border-secondary-subtle px-2 py-1">${count} books</span></td>
        <td>
          <div class="d-flex gap-1">
            <button class="btn btn-action edit" data-id="${pub._id}" title="Edit Publisher">
              <i class="fa-solid fa-pencil"></i>
            </button>
            <button class="btn btn-action delete" data-id="${pub._id}" data-name="${pub.name}" title="Delete Publisher">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>`;
      publishersTable.appendChild(row);
    });

    // Event delegation for edit/delete
    publishersTable.querySelectorAll('.btn-action.edit').forEach(btn => {
      btn.addEventListener('click', () => showEditPublisherModal(btn.dataset.id));
    });
    publishersTable.querySelectorAll('.btn-action.delete').forEach(btn => {
      btn.addEventListener('click', () => confirmDeletePublisher(btn.dataset.id, btn.dataset.name));
    });
  }

  // ── Show Add Modal ────────────────────────────────────────────────
  function showAddPublisherModal() {
    document.getElementById('addPublisherForm').reset();
    const modal = new bootstrap.Modal(document.getElementById('addPublisherModal'));
    modal.show();
  }

  // ── Show Edit Modal ───────────────────────────────────────────────
  function showEditPublisherModal(id) {
    const pub = publishersList.find(p => p._id === id);
    if (!pub) return;

    document.getElementById('editPublisherId').value = pub._id;
    document.getElementById('editPublisherName').value = pub.name;
    document.getElementById('editPublisherAddress').value = pub.address || '';
    document.getElementById('editPublisherContact').value = pub.contact || '';
    document.getElementById('editPublisherEmail').value = pub.email || '';

    const modal = new bootstrap.Modal(document.getElementById('editPublisherModal'));
    modal.show();
  }

  // ── Create Publisher ──────────────────────────────────────────────
  document.getElementById('addPublisherForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(this));

    try {
      await apiRequest(API_ENDPOINTS.publishers, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      bootstrap.Modal.getInstance(document.getElementById('addPublisherModal')).hide();
      this.reset();
      showToast('Publisher created successfully');
      loadPublishers(currentSearch);
    } catch (error) {
      showToast('Error saving publisher: ' + error.message, 'error');
    }
  });

  // ── Update Publisher ──────────────────────────────────────────────
  document.getElementById('editPublisherForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const id = document.getElementById('editPublisherId').value;
    const data = Object.fromEntries(new FormData(this));

    try {
      await apiRequest(`${API_ENDPOINTS.publishers}/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      bootstrap.Modal.getInstance(document.getElementById('editPublisherModal')).hide();
      this.reset();
      showToast('Publisher updated successfully');
      loadPublishers(currentSearch);
    } catch (error) {
      showToast('Error updating publisher: ' + error.message, 'error');
    }
  });

  // ── Delete Publisher ──────────────────────────────────────────────
  let pubIdToDelete = null;
  function confirmDeletePublisher(id, name) {
    pubIdToDelete = id;
    document.getElementById('deletePublisherNameText').textContent = name;
    const modal = new bootstrap.Modal(document.getElementById('deletePublisherModal'));
    modal.show();
  }

  document.getElementById('confirmDeletePublisherBtn').addEventListener('click', async () => {
    if (!pubIdToDelete) return;
    try {
      await apiRequest(`${API_ENDPOINTS.publishers}/${pubIdToDelete}`, { method: 'DELETE' });
      bootstrap.Modal.getInstance(document.getElementById('deletePublisherModal')).hide();
      pubIdToDelete = null;
      showToast('Publisher deleted successfully');
      loadPublishers(currentSearch);
    } catch (error) {
      showToast('Error deleting publisher: ' + error.message, 'error');
    }
  });

  // ── Search (debounced) ────────────────────────────────────────────
  let debounceTimer;
  searchInput?.addEventListener('input', e => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => loadPublishers(e.target.value), 350);
  });

  // ── Add Publisher button ──────────────────────────────────────────
  document.getElementById('addPublisherBtn')?.addEventListener('click', showAddPublisherModal);

  // ── Set user name ─────────────────────────────────────────────────
  const userNameEl = document.getElementById('userName');
  if (userNameEl) userNameEl.textContent = getUser()?.name || 'Admin';

  // ── Boot ──────────────────────────────────────────────────────────
  loadPublishers();
});
