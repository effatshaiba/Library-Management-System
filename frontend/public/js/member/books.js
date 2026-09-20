if (!requireAuth(['member'])) throw new Error('Unauthorized');

let allBooks = [];
let selectedBookId = null;
let bookDetailsModal = null;

async function searchBooks(query) {
  try {
    const url = query
      ? `${API_ENDPOINTS.books}?search=${encodeURIComponent(query)}&limit=100`
      : `${API_ENDPOINTS.books}?limit=100`;
    const res = await apiRequest(url);
    allBooks = res.data;
    renderBooksGrid(allBooks);
  } catch (error) {
    console.error('Failed to search books:', error);
    showMemberToast('Failed to load books', 'danger');
  }
}

function renderBooksGrid(books) {
  const grid = document.getElementById('booksGrid');
  grid.innerHTML = '';

  if (!books.length) {
    grid.innerHTML = '<div class="col-12 text-center"><p class="text-muted">No books found.</p></div>';
    return;
  }

  books.forEach((book) => {
    const available = book.available ?? 0;
    const isAvailable = available > 0;
    const col = document.createElement('div');
    col.className = 'col-md-4 col-lg-3';
    col.innerHTML = `
      <div class="book-card card h-100">
        <div class="card-img-top d-flex align-items-center justify-content-center bg-light" style="height:140px;">
          ${
            book.coverImage
              ? `<img src="http://localhost:5000${book.coverImage}" alt="${book.title}" class="img-fluid" style="max-height:130px;object-fit:cover;">`
              : '<i class="fa-solid fa-book fa-3x text-muted"></i>'
          }
        </div>
        <div class="card-body d-flex flex-column">
          <h6 class="card-title">${book.title}</h6>
          <p class="card-text text-muted small mb-1">${book.author?.name || 'Unknown Author'}</p>
          <p class="card-text mb-2">
            <span class="badge ${isAvailable ? 'bg-success' : 'bg-danger'}">${available} available</span>
          </p>
          <div class="mt-auto d-grid gap-2">
            <button class="btn btn-sm btn-outline-primary" onclick="viewBookDetails('${book._id}')">View Details</button>
            ${
              !isAvailable
                ? `<button class="btn btn-sm btn-primary" onclick="reserveBook('${book._id}')"><i class="fa-solid fa-bookmark me-1"></i>Reserve</button>`
                : '<button class="btn btn-sm btn-secondary" disabled title="Available at library desk">Borrow at Library</button>'
            }
          </div>
        </div>
      </div>`;
    grid.appendChild(col);
  });
}

async function loadBookDetails(id) {
  const res = await apiRequest(`${API_ENDPOINTS.books}/${id}`);
  return res.data;
}

async function viewBookDetails(id) {
  try {
    selectedBookId = id;
    const book = await loadBookDetails(id);
    const available = book.available ?? 0;
    const isAvailable = available > 0;

    document.getElementById('modalBookTitle').textContent = book.title;
    document.getElementById('modalBookAuthor').textContent = book.author?.name || 'Unknown Author';
    document.getElementById('modalBookISBN').textContent = book.isbn || '—';
    document.getElementById('modalBookCategory').textContent = book.category?.name || '—';
    document.getElementById('modalBookPublisher').textContent = book.publisher?.name || '—';
    document.getElementById('modalBookYear').textContent = book.publishedYear || '—';
    document.getElementById('modalBookLocation').textContent = book.location || '—';
    document.getElementById('modalBookDescription').textContent = book.description || 'No description available.';

    const availabilityEl = document.getElementById('modalBookAvailability');
    availabilityEl.textContent = isAvailable ? `${available} available` : 'Unavailable';
    availabilityEl.className = `badge ${isAvailable ? 'bg-success' : 'bg-danger'}`;

    const coverContainer = document.getElementById('modalCoverContainer');
    coverContainer.innerHTML = book.coverImage
      ? `<img src="http://localhost:5000${book.coverImage}" alt="${book.title}" class="img-fluid rounded" style="max-height: 100%;object-fit:cover;">`
      : '<i class="fa-solid fa-book"></i>';

    const reserveBtn = document.getElementById('modalReserveBtn');
    const statusNote = document.getElementById('modalStatusNote');

    if (isAvailable) {
      reserveBtn.disabled = true;
      reserveBtn.innerHTML = '<i class="fa-solid fa-circle-check me-1"></i>Available Now';
      statusNote.textContent = 'This book is available — visit the library to borrow it.';
    } else {
      reserveBtn.disabled = false;
      reserveBtn.innerHTML = '<i class="fa-solid fa-bookmark me-1"></i>Reserve Book';
      statusNote.textContent = 'All copies are checked out. Reserve to join the queue.';
    }

    if (!bookDetailsModal) {
      bookDetailsModal = new bootstrap.Modal(document.getElementById('bookDetailsModal'));
    }
    bookDetailsModal.show();
  } catch (error) {
    showMemberToast(error.message || 'Failed to load book details', 'danger');
  }
}

async function reserveBook(id) {
  const bookId = id || selectedBookId;
  if (!bookId) return;

  try {
    const res = await apiRequest(API_ENDPOINTS.reservations, {
      method: 'POST',
      body: JSON.stringify({ bookId }),
    });
    showMemberToast(res.message || 'Book reserved successfully!');
    if (bookDetailsModal) bookDetailsModal.hide();
    searchBooks(document.getElementById('searchInput')?.value || '');
  } catch (error) {
    showMemberToast(error.message || 'Failed to reserve book', 'danger');
  }
}

document.getElementById('searchInput')?.addEventListener('input', (e) => {
  searchBooks(e.target.value);
});

document.getElementById('modalReserveBtn')?.addEventListener('click', () => {
  reserveBook(selectedBookId);
});

searchBooks();
