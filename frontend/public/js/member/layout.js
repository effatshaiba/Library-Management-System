/**
 * Renders the member navbar into #memberNavbar and sets the active link.
 * Call: renderMemberNav('dashboard')
 */
function renderMemberNav(activePage) {
  const links = [
    { id: 'dashboard', href: 'dashboard.html', label: 'Dashboard' },
    { id: 'books', href: 'books.html', label: 'Browse Books' },
    { id: 'my-borrows', href: 'my-borrows.html', label: 'My Borrows' },
    { id: 'my-reservations', href: 'my-reservations.html', label: 'Reservations' },
    { id: 'my-fines', href: 'my-fines.html', label: 'My Fines' },
    { id: 'profile', href: 'profile.html', label: 'Profile' },
  ];

  const navItems = links
    .map(
      (l) => `
    <li class="nav-item">
      <a class="nav-link ${l.id === activePage ? 'active' : ''}" href="${l.href}">${l.label}</a>
    </li>`
    )
    .join('');

  document.getElementById('memberNavbar').innerHTML = `
    <div class="container-fluid px-3">
      <a class="navbar-brand" href="dashboard.html">
        <div class="brand-icon-nav"><i class="fa-solid fa-book-open-reader"></i></div>
        Manuscript Library
      </a>
      <button class="navbar-toggler border-0" type="button" data-bs-toggle="collapse" data-bs-target="#navbarNav"
              style="color:rgba(255,255,255,0.7);">
        <i class="fa-solid fa-bars"></i>
      </button>
      <div class="collapse navbar-collapse" id="navbarNav">
        <ul class="navbar-nav me-auto ms-3">${navItems}</ul>
        <div class="d-flex align-items-center gap-2 mt-2 mt-lg-0">
          <div class="user-chip" id="userChip">
            <div class="user-avatar" id="userInitials">M</div>
            <span id="userName">Member</span>
          </div>
          <button class="btn btn-logout btn-sm" onclick="logout()">
            <i class="fa-solid fa-right-from-bracket me-1"></i>Sign Out
          </button>
        </div>
      </div>
    </div>`;

  populateMemberUserChip();
}

function populateMemberUserChip() {
  const user = getUser();
  if (!user) return;

  const nameEl = document.getElementById('userName');
  const initialsEl = document.getElementById('userInitials');

  if (nameEl) nameEl.textContent = user.name;
  if (initialsEl) {
    const initials = (user.name || 'M')
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    initialsEl.textContent = initials;
  }
}

function showMemberToast(message, type = 'success') {
  let container = document.getElementById('memberToastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'memberToastContainer';
    container.className = 'position-fixed top-0 end-0 p-3';
    container.style.zIndex = '9999';
    document.body.appendChild(container);
  }

  const bgClass = type === 'success' ? 'text-bg-success' : type === 'danger' ? 'text-bg-danger' : 'text-bg-primary';
  const toastEl = document.createElement('div');
  toastEl.className = `toast align-items-center ${bgClass} border-0 show`;
  toastEl.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">${message}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
    </div>`;
  container.appendChild(toastEl);

  setTimeout(() => toastEl.remove(), 4000);
}
