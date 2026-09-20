const ROLES = {
  ADMIN: 'admin',
  LIBRARIAN: 'librarian',
  MEMBER: 'member',
};

const PERMISSIONS = {
  books: {
    view: ['admin', 'librarian', 'member'],
    create: ['admin', 'librarian'],
    update: ['admin', 'librarian'],
    delete: ['admin'],
  },
  categories: {
    view: ['admin', 'librarian', 'member'],
    create: ['admin', 'librarian'],
    update: ['admin', 'librarian'],
    delete: ['admin'],
  },
  authors: {
    view: ['admin', 'librarian', 'member'],
    create: ['admin', 'librarian'],
    update: ['admin', 'librarian'],
    delete: ['admin'],
  },
  publishers: {
    view: ['admin', 'librarian', 'member'],
    create: ['admin', 'librarian'],
    update: ['admin', 'librarian'],
    delete: ['admin'],
  },
  members: {
    view: ['admin', 'librarian'],
    create: ['admin', 'librarian'],
    update: ['admin', 'librarian'],
    disable: ['admin'],
  },
  borrow: {
    issue: ['admin', 'librarian'],
    return: ['admin', 'librarian'],
    history: ['admin', 'librarian', 'member'],
  },
  reservations: {
    create: ['member'],
    manage: ['admin', 'librarian'],
  },
  fines: {
    view: ['admin', 'librarian', 'member'],
    collect: ['admin', 'librarian'],
    waive: ['admin'],
  },
  reports: {
    generate: ['admin', 'librarian'],
  },
  settings: {
    update: ['admin'],
  },
  users: {
    create: ['admin'],
  },
};

module.exports = { ROLES, PERMISSIONS };
