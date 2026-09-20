const User = require('../models/User');
const { ROLES } = require('../config/roles');

const superAdminCreate = async () => {
  const adminEmail = 'admin@library.com';

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (existingAdmin) {
    console.log('Admin user already exists, skipping seed');
    return;
  }

  await User.create({
    name: 'Super Admin',
    email: adminEmail,
    password: 'admin1234',
    role: ROLES.ADMIN,
    status: 'active',
  });

  console.log('Default admin user created successfully');
  console.log('  Email: admin@library.com');
};

module.exports = superAdminCreate;
