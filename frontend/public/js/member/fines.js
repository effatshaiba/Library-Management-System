if (!requireAuth(['member'])) throw new Error('Unauthorized');

let allFines = [];
let selectedFineId = null;
let paymentModal = null;

async function loadMyFines() {
  try {
    const res = await apiRequest(`${API_ENDPOINTS.fines}/my?limit=100`);
    allFines = res.data;
    renderFineSummary();
    renderFinesTable();
  } catch (error) {
    console.error('Failed to load fines:', error);
    showMemberToast('Failed to load fines', 'danger');
  }
}

function renderFineSummary() {
  const unpaid = allFines.filter((f) => !f.paidStatus && !f.waiveStatus);
  const paid = allFines.filter((f) => f.paidStatus);

  const unpaidTotal = unpaid.reduce((sum, f) => sum + (f.amount || 0), 0);
  const paidTotal = paid.reduce((sum, f) => sum + (f.amount || 0), 0);

  document.getElementById('totalUnpaid').textContent = `$${unpaidTotal.toFixed(2)}`;
  document.getElementById('totalPaid').textContent = `$${paidTotal.toFixed(2)}`;
}

function renderFinesTable() {
  const tbody = document.getElementById('finesTable');
  tbody.innerHTML = '';

  if (!allFines.length) {
    tbody.innerHTML =
      '<tr><td colspan="6" class="text-center text-muted">No fines on record.</td></tr>';
    return;
  }

  allFines.forEach((fine) => {
    const row = document.createElement('tr');
    const bookTitle = fine.borrow?.book?.title || 'N/A';
    const date = new Date(fine.createdAt).toLocaleDateString();

    let statusBadge = '';
    let actionHtml = '—';

    if (fine.waiveStatus) {
      statusBadge = '<span class="badge bg-secondary">Waived</span>';
    } else if (fine.paidStatus) {
      statusBadge = '<span class="badge bg-success">Paid</span>';
    } else {
      statusBadge = '<span class="badge bg-danger">Unpaid</span>';
      actionHtml = `<button class="btn btn-sm btn-primary" onclick="openPaymentModal('${fine._id}', ${fine.amount})">
        <i class="fa-solid fa-credit-card me-1"></i>Pay Now
      </button>`;
    }

    row.innerHTML = `
      <td>${bookTitle}</td>
      <td><strong>$${Number(fine.amount).toFixed(2)}</strong></td>
      <td>${fine.reason || 'Overdue fine'}</td>
      <td>${date}</td>
      <td>${statusBadge}</td>
      <td>${actionHtml}</td>`;
    tbody.appendChild(row);
  });
}

function openPaymentModal(fineId, amount) {
  selectedFineId = fineId;
  document.getElementById('paymentAmount').textContent = `$${Number(amount).toFixed(2)}`;
  document.getElementById('paymentForm')?.reset();

  if (!paymentModal) {
    paymentModal = new bootstrap.Modal(document.getElementById('paymentModal'));
  }
  paymentModal.show();
}

async function payFine() {
  if (!selectedFineId) return;

  const cardNumber = document.getElementById('cardNumber').value.replace(/\s/g, '');
  const cardName = document.getElementById('cardName').value.trim();
  const cardExpiry = document.getElementById('cardExpiry').value.trim();
  const cardCvc = document.getElementById('cardCvc').value.trim();

  if (!cardNumber || cardNumber.length < 13) {
    showMemberToast('Please enter a valid card number', 'danger');
    return;
  }
  if (!cardName || !cardExpiry || !cardCvc) {
    showMemberToast('Please fill in all payment fields', 'danger');
    return;
  }

  const payBtn = document.getElementById('confirmPayBtn');
  payBtn.disabled = true;
  payBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin me-1"></i>Processing…';

  try {
    await simulatePaymentGateway({ cardNumber, cardName, cardExpiry, cardCvc });

    const paymentReference = `PAY-${Date.now()}-${cardNumber.slice(-4)}`;
    const res = await apiRequest(`${API_ENDPOINTS.fines}/${selectedFineId}/pay`, {
      method: 'PUT',
      body: JSON.stringify({
        paymentMethod: 'card',
        paymentReference,
      }),
    });

    paymentModal?.hide();
    showMemberToast(res.message || 'Payment successful!');
    selectedFineId = null;
    await loadMyFines();
  } catch (error) {
    showMemberToast(error.message || 'Payment failed', 'danger');
  } finally {
    payBtn.disabled = false;
    payBtn.innerHTML = '<i class="fa-solid fa-lock me-1"></i>Pay Securely';
  }
}

function simulatePaymentGateway(details) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (details.cardNumber.startsWith('4000')) {
        reject(new Error('Payment declined by gateway. Try a different card.'));
      } else {
        resolve({ success: true, transactionId: `TXN-${Date.now()}` });
      }
    }, 1200);
  });
}

document.getElementById('confirmPayBtn')?.addEventListener('click', payFine);

loadMyFines();
