const API_BASE_URL = 'http://localhost:5000/api';
const SERVER_BASE_URL = 'http://localhost:5000';


const API_ENDPOINTS = {
  auth: {
    login: `${API_BASE_URL}/auth/login`,
    register: `${API_BASE_URL}/auth/register`,
    me: `${API_BASE_URL}/auth/me`,
    changePassword: `${API_BASE_URL}/auth/change-password`,
  },
  dashboard: `${API_BASE_URL}/dashboard`,
  dashboardMember: `${API_BASE_URL}/dashboard/member`,
  dashboardAdmin: `${API_BASE_URL}/dashboard/admin`,
  books: `${API_BASE_URL}/books`,
  categories: `${API_BASE_URL}/categories`,
  authors: `${API_BASE_URL}/authors`,
  publishers: `${API_BASE_URL}/publishers`,
  members: `${API_BASE_URL}/members`,
  membersProfileMe: `${API_BASE_URL}/members/profile/me`,
  borrows: `${API_BASE_URL}/borrows`,
  borrow: `${API_BASE_URL}/borrow`,
  reservations: `${API_BASE_URL}/reservations`,
  fines: `${API_BASE_URL}/fines`,
  history: `${API_BASE_URL}/history`,
  notifications: `${API_BASE_URL}/notifications`,
  reports: `${API_BASE_URL}/reports`,
  users: `${API_BASE_URL}/users`,
  settings: `${API_BASE_URL}/settings`,
};
