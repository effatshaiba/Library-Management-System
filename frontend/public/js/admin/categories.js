// categories.js — Admin Category Management
document.addEventListener('DOMContentLoaded', function () {
  if (!requireAuth(['admin', 'librarian'])) return;

  // State
  let categoriesList = [];
  let bookCountsMap = {};
  let currentSearch = '';

  // DOM refs
  const categoriesTable = document.getElementById('categoriesTable');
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

  // ── Load Categories ───────────────────────────────────────────────
  async function loadCategories(search = '') {
    try {
      currentSearch = search;
      categoriesTable.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4"><i class="fa-solid fa-circle-notch fa-spin me-2"></i>Loading categories…</td></tr>';

      await fetchBookCounts();

      const url = search
        ? `${API_ENDPOINTS.categories}?search=${encodeURIComponent(search)}`
        : API_ENDPOINTS.categories;
      const res = await apiRequest(url);
      categoriesList = res.data;

      renderCategoryTable(categoriesList);
    } catch (error) {
      console.error('Failed to load categories:', error);
      categoriesTable.innerHTML = `<tr><td colspan="5" class="text-center text-danger py-4">Failed to load categories: ${error.message}</td></tr>`;
    }
  }

  async function fetchBookCounts() {
    try {
      const res = await apiRequest(`${API_ENDPOINTS.books}?limit=1000`);
      bookCountsMap = {};
      if (res && res.data) {
        res.data.forEach(book => {
          const catId = book.category?._id || book.category;
          if (catId) bookCountsMap[catId] = (bookCountsMap[catId] || 0) + 1;
        });
      }
    } catch (error) {
      console.error('Failed to get book counts:', error);
    }
  }

  // ── Render Table ──────────────────────────────────────────────────
  function renderCategoryTable(categories) {
    categoriesTable.innerHTML = '';
    if (!categories || categories.length === 0) {
      categoriesTable.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">No categories found</td></tr>';
      return;
    }

    categories.forEach(cat => {
      const row = document.createElement('tr');
      const statusBadge = cat.status === 'active'
        ? '<span class="badge bg-success">Active</span>'
        : '<span class="badge bg-secondary">Inactive</span>';
      const count = bookCountsMap[cat._id] || 0;

      row.innerHTML = `
        <td><span class="fw-semibold text-dark">${cat.name}</span></td>
        <td>${cat.description || '<span class="text-muted small">No description</span>'}</td>
        <td>${statusBadge}</td>
        <td><span class="badge bg-secondary-subtle text-secondary border border-secondary-subtle px-2 py-1">${count} books</span></td>
        <td>
          <div class="d-flex gap-1">
            <button class="btn btn-action edit" data-id="${cat._id}" title="Edit Category">
              <i class="fa-solid fa-pencil"></i>
            </button>
            <button class="btn btn-action delete" data-id="${cat._id}" data-name="${cat.name}" title="Delete Category">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>`;
      categoriesTable.appendChild(row);
    });

    // Event delegation for edit/delete
    categoriesTable.querySelectorAll('.btn-action.edit').forEach(btn => {
      btn.addEventListener('click', () => showEditCategoryModal(btn.dataset.id));
    });
    categoriesTable.querySelectorAll('.btn-action.delete').forEach(btn => {
      btn.addEventListener('click', () => confirmDeleteCategory(btn.dataset.id, btn.dataset.name));
    });
  }

  // ── Show Add Modal ────────────────────────────────────────────────
  function showAddCategoryModal() {
    document.getElementById('addCategoryForm').reset();
    const modal = new bootstrap.Modal(document.getElementById('addCategoryModal'));
    modal.show();
  }

  // ── Show Edit Modal ───────────────────────────────────────────────
  function showEditCategoryModal(id) {
    const cat = categoriesList.find(c => c._id === id);
    if (!cat) return;

    document.getElementById('editCategoryId').value = cat._id;
    document.getElementById('editCategoryName').value = cat.name;
    document.getElementById('editCategoryDescription').value = cat.description || '';
    document.getElementById('editCategoryStatus').value = cat.status || 'active';

    const modal = new bootstrap.Modal(document.getElementById('editCategoryModal'));
    modal.show();
  }

  // ── Create Category ───────────────────────────────────────────────
  document.getElementById('addCategoryForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(this));

    try {
      await apiRequest(API_ENDPOINTS.categories, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      bootstrap.Modal.getInstance(document.getElementById('addCategoryModal')).hide();
      this.reset();
      showToast('Category created successfully');
      loadCategories(currentSearch);
    } catch (error) {
      showToast('Error saving category: ' + error.message, 'error');
    }
  });

  // ── Update Category ───────────────────────────────────────────────
  document.getElementById('editCategoryForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const id = document.getElementById('editCategoryId').value;
    const data = Object.fromEntries(new FormData(this));

    try {
      await apiRequest(`${API_ENDPOINTS.categories}/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      bootstrap.Modal.getInstance(document.getElementById('editCategoryModal')).hide();
      this.reset();
      showToast('Category updated successfully');
      loadCategories(currentSearch);
    } catch (error) {
      showToast('Error updating category: ' + error.message, 'error');
    }
  });

  // ── Delete Category ───────────────────────────────────────────────
  let catIdToDelete = null;
  function confirmDeleteCategory(id, name) {
    catIdToDelete = id;
    document.getElementById('deleteCategoryNameText').textContent = name;
    const modal = new bootstrap.Modal(document.getElementById('deleteCategoryModal'));
    modal.show();
  }

  document.getElementById('confirmDeleteCategoryBtn').addEventListener('click', async () => {
    if (!catIdToDelete) return;
    try {
      await apiRequest(`${API_ENDPOINTS.categories}/${catIdToDelete}`, { method: 'DELETE' });
      bootstrap.Modal.getInstance(document.getElementById('deleteCategoryModal')).hide();
      catIdToDelete = null;
      showToast('Category deleted successfully');
      loadCategories(currentSearch);
    } catch (error) {
      showToast('Error deleting category: ' + error.message, 'error');
    }
  });

  // ── Search (debounced) ────────────────────────────────────────────
  let debounceTimer;
  searchInput?.addEventListener('input', e => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => loadCategories(e.target.value), 350);
  });

  // ── Add Category button ───────────────────────────────────────────
  document.getElementById('addCategoryBtn')?.addEventListener('click', showAddCategoryModal);

  // ── Set user name ─────────────────────────────────────────────────
  const userNameEl = document.getElementById('userName');
  if (userNameEl) userNameEl.textContent = getUser()?.name || 'Admin';

  // ── Boot ──────────────────────────────────────────────────────────
  loadCategories();
});
