/**
 * Shared borrow utilities — used alongside issue.js and return.js.
 * Issue book page: issue.js | Return book page: return.js
 */
if (!requireAuth(['admin', 'librarian'])) throw new Error('Unauthorized');

async function loadBorrowRecords(page = 1, search = '') {
  const params = new URLSearchParams({ page, limit: 50 });
  if (search) params.set('memberId', search);

  const res = await apiRequest(`${API_ENDPOINTS.borrows}?${params.toString()}`);
  return res.data;
}

async function issueBook(bookId, memberId, dueDate) {
  const body = { memberId, bookId };
  if (dueDate) body.dueDate = dueDate;
  return apiRequest(`${API_ENDPOINTS.borrows}/issue`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

async function returnBook(borrowId) {
  return apiRequest(`${API_ENDPOINTS.borrows}/return/${borrowId}`, { method: 'PUT' });
}

async function renewBook(borrowId, days = 14) {
  return apiRequest(`${API_ENDPOINTS.borrows}/renew/${borrowId}`, {
    method: 'PUT',
    body: JSON.stringify({ days }),
  });
}

function getDefaultDueDate(days = 14) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}
