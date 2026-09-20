const TOKEN_KEY = 'lms_token';
const USER_KEY = 'lms_user';

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

function removeToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function getUser() {
  const user = localStorage.getItem(USER_KEY);
  return user ? JSON.parse(user) : null;
}

function setUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function removeUser() {
  localStorage.removeItem(USER_KEY);
}

function logout() {
  removeToken();
  removeUser();
  window.location.href = '/index.html';
}

function isAuthenticated() {
  return !!getToken();
}

function requireAuth(allowedRoles = []) {
  if (!isAuthenticated()) {
    window.location.href = '/index.html';
    return false;
  }

  if (allowedRoles.length > 0) {
    const user = getUser();
    if (!user || !allowedRoles.includes(user.role)) {
      window.location.href = '/index.html';
      return false;
    }
  }

  return true;
}

async function apiRequest(url, options = {}) {

  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, { ...options, headers });
  const data = await response.json();

  if (!response.ok) {
    const isLoginEndpoint = url.includes('/login') || url.includes('/auth/login');

    if (response.status === 401 && !isLoginEndpoint) {
      logout();
    }
    throw new Error(data.message || 'Request failed');
  }

  return data;
}

function redirectByRole(role) {
  if (role === 'admin' || role === 'librarian') {
    window.location.href = '/admin/dashboard.html';
  } else {
    window.location.href = '/member/dashboard.html';
  }
}
