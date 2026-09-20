/**
 * Renders the admin sidebar into #sidebar and sets the active link.
 * Call: renderAdminSidebar('books')
 */
function renderAdminSidebar(activePage) {
  const links = [
    { id: 'dashboard',       href: 'dashboard.html',       icon: 'fa-gauge-high',               label: 'Dashboard',       section: 'Main Menu' },
    { id: 'books',           href: 'books.html',            icon: 'fa-book',                     label: 'Books',           section: 'Main Menu' },
    { id: 'categories',      href: 'categories.html',       icon: 'fa-tags',                     label: 'Categories',      section: 'Main Menu' },
    { id: 'authors',         href: 'authors.html',          icon: 'fa-user-pen',                 label: 'Authors',         section: 'Main Menu' },
    { id: 'publishers',      href: 'publishers.html',       icon: 'fa-building',                 label: 'Publishers',      section: 'Main Menu' },
    { id: 'members',         href: 'members.html',          icon: 'fa-users',                    label: 'Members',         section: 'Circulation' },
    { id: 'issue-book',      href: 'issue-book.html',       icon: 'fa-arrow-right-from-bracket', label: 'Issue Book',      section: 'Circulation' },
    { id: 'return-book',     href: 'return-book.html',      icon: 'fa-arrow-right-to-bracket',   label: 'Return Book',     section: 'Circulation' },
    { id: 'reservations',    href: 'reservations.html',     icon: 'fa-bookmark',                 label: 'Reservations',    section: 'Circulation' },
    { id: 'fines',           href: 'fines.html',            icon: 'fa-dollar-sign',              label: 'Fines',           section: 'Circulation' },
    { id: 'history',         href: 'history.html',          icon: 'fa-clock-rotate-left',        label: 'History',         section: 'Circulation' }
  ];

  const sections = ['Main Menu', 'Circulation'];
  let html = `
    <a class="brand" href="dashboard.html">
      <div class="brand-icon"><i class="fa-solid fa-book-open-reader"></i></div>
      <div>
        <div class="brand-text">Manuscript Library</div>
        <div class="brand-badge">Admin Panel</div>
      </div>
    </a>`;

  sections.forEach(section => {
    html += `<div class="nav-section">${section}</div><ul class="nav flex-column">`;
    links.filter(l => l.section === section).forEach(link => {
      const isActive = link.id === activePage ? 'active' : '';
      html += `<li class="nav-item">
        <a class="nav-link ${isActive}" href="${link.href}">
          <i class="fa-solid ${link.icon}"></i>${link.label}
        </a>
      </li>`;
    });
    html += `</ul>`;
  });

  html += `
    <div class="sidebar-footer">
      <ul class="nav flex-column">
        <li class="nav-item">
          <a class="nav-link" href="#" onclick="logout(); return false;">
            <i class="fa-solid fa-right-from-bracket"></i>Sign Out
          </a>
        </li>
      </ul>
    </div>`;

  document.getElementById('sidebar').innerHTML = html;
}

/**
 * Renders the admin top-bar with the page title and user chip.
 * Call: renderTopBar('Books Management', 'fa-book')
 */
function renderTopBar(title, icon = 'fa-circle') {
  const user = typeof getUser === 'function' ? getUser() : null;
  const userName = user?.name || 'Admin';
  const initials = userName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  document.getElementById('topBar').innerHTML = `
    <div class="d-flex align-items-center">
      <button class="sidebar-toggle" onclick="toggleSidebar()">
        <i class="fa-solid fa-bars"></i>
      </button>
      <div class="page-title"><i class="fa-solid ${icon}"></i>${title}</div>
    </div>
    <div class="top-bar-right">
      <div class="user-chip">
        <div class="user-avatar" id="userInitials">${initials}</div>
        <span id="userName">${userName}</span>
      </div>
    </div>`;
}

function showAdminToast(message, type = 'success') {
  let container = document.getElementById('adminToastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'adminToastContainer';
    container.className = 'position-fixed top-0 end-0 p-3';
    container.style.zIndex = '9999';
    document.body.appendChild(container);
  }

  const bgClass =
    type === 'success' ? 'text-bg-success' : type === 'danger' ? 'text-bg-danger' : 'text-bg-primary';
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

function initAdminPage(initFn) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFn);
  } else {
    initFn();
  }
}
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebarOverlay').classList.toggle('show');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('show');
}
