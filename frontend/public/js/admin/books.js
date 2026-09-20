// books.js — Admin Book Management
document.addEventListener('DOMContentLoaded', function () {
  if (!requireAuth(['admin', 'librarian'])) return;

  // State
  let currentPage = 1;
  let currentSearch = '';
  let currentFilters = {};
  let booksList = [];
  let categoriesList = [];
  let authorsList = [];
  let publishersList = [];

  // DOM refs (resolved after DOMContentLoaded)
  const booksTable = document.getElementById('booksTable');
  const pagination = document.getElementById('pagination');
  const paginationInfo = document.getElementById('paginationInfo');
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

  // ── Load Books ────────────────────────────────────────────────────
  async function loadBooks(page = 1, search = '', filters = {}) {
    try {
      currentPage = page;
      currentSearch = search;
      currentFilters = filters;

      booksTable.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4"><i class="fa-solid fa-circle-notch fa-spin me-2"></i>Loading books…</td></tr>';

      const queryParams = new URLSearchParams({ page, limit: 10, ...filters });
      if (search) queryParams.set('search', search);

      const res = await apiRequest(`${API_ENDPOINTS.books}?${queryParams.toString()}`);
      booksList = res.data;

      renderBookTable(booksList);
      renderPagination(res.pagination);
    } catch (error) {
      console.error('Failed to load books:', error);
      booksTable.innerHTML = `<tr><td colspan="6" class="text-center text-danger py-4">Failed to load books: ${error.message}</td></tr>`;
    }
  }

  // ── Render Table ──────────────────────────────────────────────────
  function renderBookTable(books) {
    booksTable.innerHTML = '';
    if (!books || books.length === 0) {
      booksTable.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">No books found</td></tr>';
      return;
    }

    books.forEach(book => {
      const row = document.createElement('tr');
      const coverHtml = book.coverImage
        ? `<img src="http://localhost:5000${book.coverImage}" alt="Cover" class="img-thumbnail me-2" style="width:38px;height:50px;object-fit:cover;">`
        : `<div class="d-inline-flex align-items-center justify-content-center bg-light text-muted border rounded me-2" style="width:38px;height:50px;"><i class="fa-solid fa-book" style="font-size:0.8rem;"></i></div>`;

      const authorName = book.author?.name || 'Unknown Author';
      const categoryName = book.category?.name || 'Uncategorized';
      const availablePercent = book.quantity > 0 ? (book.available / book.quantity) : 0;
      let badgeClass = 'bg-danger';
      if (availablePercent > 0.5) badgeClass = 'bg-success';
      else if (availablePercent > 0) badgeClass = 'bg-warning text-dark';

      row.innerHTML = `
        <td>
          <div class="d-flex align-items-center">
            ${coverHtml}
            <div>
              <div class="fw-bold text-dark">${book.title}</div>
              <small class="text-muted">ISBN: ${book.isbn}</small>
            </div>
          </div>
        </td>
        <td>${authorName}</td>
        <td><span class="badge bg-secondary-subtle text-secondary border border-secondary-subtle px-2 py-1">${categoryName}</span></td>
        <td><span class="fw-semibold">${book.quantity}</span></td>
        <td><span class="badge ${badgeClass}">${book.available} / ${book.quantity}</span></td>
        <td>
          <div class="d-flex gap-1">
            <button class="btn btn-action edit" data-id="${book._id}" title="Edit Book">
              <i class="fa-solid fa-pencil"></i>
            </button>
            <button class="btn btn-action delete" data-id="${book._id}" data-title="${book.title}" data-isbn="${book.isbn}" title="Delete Book">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>`;
      booksTable.appendChild(row);
    });

    // Attach edit/delete listeners via delegation
    booksTable.querySelectorAll('.btn-action.edit').forEach(btn => {
      btn.addEventListener('click', () => showEditModal(btn.dataset.id));
    });
    booksTable.querySelectorAll('.btn-action.delete').forEach(btn => {
      btn.addEventListener('click', () => confirmDeleteBook(btn.dataset.id, btn.dataset.title, btn.dataset.isbn));
    });
  }

  // ── Render Pagination ─────────────────────────────────────────────
  function renderPagination(pag) {
    pagination.innerHTML = '';
    if (!pag) return;

    const { page, pages, total, limit } = pag;
    const startEntry = total === 0 ? 0 : (page - 1) * limit + 1;
    const endEntry = Math.min(page * limit, total);
    paginationInfo.textContent = `Showing ${startEntry} to ${endEntry} of ${total} entries`;

    if (pages <= 1) return;

    const addPage = (label, targetPage, disabled, active) => {
      const li = document.createElement('li');
      li.className = `page-item${disabled ? ' disabled' : ''}${active ? ' active' : ''}`;
      const a = document.createElement('a');
      a.className = 'page-link';
      a.href = '#';
      a.innerHTML = label;
      a.addEventListener('click', e => { e.preventDefault(); if (!disabled) loadBooks(targetPage, currentSearch, currentFilters); });
      li.appendChild(a);
      pagination.appendChild(li);
    };

    addPage('&laquo;', page - 1, page === 1, false);
    for (let i = 1; i <= pages; i++) addPage(i, i, false, page === i);
    addPage('&raquo;', page + 1, page === pages, false);
  }

  // ── Dropdown loaders ──────────────────────────────────────────────
  async function loadDropdowns() {
    try {
      const [catsRes, authsRes, pubsRes] = await Promise.all([
        apiRequest(API_ENDPOINTS.categories),
        apiRequest(API_ENDPOINTS.authors),
        apiRequest(API_ENDPOINTS.publishers),
      ]);
      categoriesList = catsRes.data;
      authorsList = authsRes.data;
      publishersList = pubsRes.data;
    } catch (error) {
      console.error('Failed to load dropdowns:', error);
    }
  }

  function populateSelect(selectId, list, selectedValue = '') {
    const select = document.getElementById(selectId);
    if (!select) return;
    select.innerHTML = '<option value="">Choose...</option>';
    list.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item._id;
      opt.textContent = item.name;
      if (item._id === selectedValue) opt.selected = true;
      select.appendChild(opt);
    });
  }

  // ── Image preview helper ──────────────────────────────────────────
  function handleImagePreview(inputEl, previewImgId, containerId) {
    const file = inputEl.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      const img = document.getElementById(previewImgId);
      img.src = e.target.result;
      img.style.display = 'inline-block';
      if (containerId) document.getElementById(containerId).classList.remove('d-none');
    };
    reader.readAsDataURL(file);
  }

  document.getElementById('addBookCover')?.addEventListener('change', function () {
    handleImagePreview(this, 'addBookCoverPreview', 'addBookCoverPreviewContainer');
  });
  document.getElementById('editBookCover')?.addEventListener('change', function () {
    handleImagePreview(this, 'editBookCoverPreview', 'editBookCoverPreviewContainer');
  });

  // ── Show Add Modal ────────────────────────────────────────────────
  async function showAddModal() {
    const form = document.getElementById('addBookForm');
    form.reset();
    document.getElementById('addBookCoverPreviewContainer').classList.add('d-none');
    document.getElementById('addBookCoverPreview').src = '';

    await loadDropdowns();
    populateSelect('addBookCategory', categoriesList);
    populateSelect('addBookAuthor', authorsList);
    populateSelect('addBookPublisher', publishersList);

    const modal = new bootstrap.Modal(document.getElementById('addBookModal'));
    modal.show();
  }

  // ── Show Edit Modal ───────────────────────────────────────────────
  async function showEditModal(id) {
    try {
      const res = await apiRequest(`${API_ENDPOINTS.books}/${id}`);
      const book = res.data;

      document.getElementById('editBookId').value = book._id;
      document.getElementById('editBookTitle').value = book.title;
      document.getElementById('editBookIsbn').value = book.isbn;
      document.getElementById('editBookQuantity').value = book.quantity;
      document.getElementById('editBookPublishedYear').value = book.publishedYear || '';
      document.getElementById('editBookLocation').value = book.location || '';
      document.getElementById('editBookDescription').value = book.description || '';

      const previewImg = document.getElementById('editBookCoverPreview');

      if (book.coverImage) {
        previewImg.src = "http://localhost:5000" + book.coverImage;
        previewImg.style.display = 'inline-block';
      } else {
        previewImg.src = '';
        previewImg.style.display = 'none';
      }

      await loadDropdowns();
      populateSelect('editBookCategory', categoriesList, book.category?._id || book.category);
      populateSelect('editBookAuthor', authorsList, book.author?._id || book.author);
      populateSelect('editBookPublisher', publishersList, book.publisher?._id || book.publisher);

      const modal = new bootstrap.Modal(document.getElementById('editBookModal'));
      modal.show();
    } catch (error) {
      showToast('Failed to load book details: ' + error.message, 'error');
    }
  }

  // ── Create Book ───────────────────────────────────────────────────
  document.getElementById('addBookForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const formData = new FormData(this);

    try {
      await apiRequest(API_ENDPOINTS.books, { method: 'POST', body: formData });
      bootstrap.Modal.getInstance(document.getElementById('addBookModal')).hide();
      this.reset();
      showToast('Book created successfully');
      loadBooks(1, currentSearch, currentFilters);
    } catch (error) {
      showToast('Error saving book: ' + error.message, 'error');
    }
  });

  // ── Update Book ───────────────────────────────────────────────────
  document.getElementById('editBookForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const id = document.getElementById('editBookId').value;
    const formData = new FormData(this);

    try {
      await apiRequest(`${API_ENDPOINTS.books}/${id}`, { method: 'PUT', body: formData });
      bootstrap.Modal.getInstance(document.getElementById('editBookModal')).hide();
      this.reset();
      showToast('Book updated successfully');
      loadBooks(currentPage, currentSearch, currentFilters);
    } catch (error) {
      showToast('Error updating book: ' + error.message, 'error');
    }
  });

  // ── Delete Book ───────────────────────────────────────────────────
  let bookIdToDelete = null;
  function confirmDeleteBook(id, title, isbn) {
    bookIdToDelete = id;
    document.getElementById('deleteBookTitleText').textContent = title;
    document.getElementById('deleteBookIsbnText').textContent = `ISBN: ${isbn}`;
    const modal = new bootstrap.Modal(document.getElementById('deleteBookModal'));
    modal.show();
  }

  document.getElementById('confirmDeleteBookBtn').addEventListener('click', async () => {
    if (!bookIdToDelete) return;
    try {
      await apiRequest(`${API_ENDPOINTS.books}/${bookIdToDelete}`, { method: 'DELETE' });
      bootstrap.Modal.getInstance(document.getElementById('deleteBookModal')).hide();
      bookIdToDelete = null;
      showToast('Book deleted successfully');
      loadBooks(currentPage, currentSearch, currentFilters);
    } catch (error) {
      showToast('Error deleting book: ' + error.message, 'error');
    }
  });

  // ── Search (debounced) ────────────────────────────────────────────
  let debounceTimer;
  searchInput?.addEventListener('input', e => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => loadBooks(1, e.target.value, currentFilters), 350);
  });

  // ── Add Book button ───────────────────────────────────────────────
  document.getElementById('addBookBtn')?.addEventListener('click', showAddModal);

  // ── Set user name (element created by renderTopBar in layout.js) ─
  const userNameEl = document.getElementById('userName');
  if (userNameEl) userNameEl.textContent = getUser()?.name || 'Admin';

  // ── Boot ──────────────────────────────────────────────────────────
  loadBooks();
});
