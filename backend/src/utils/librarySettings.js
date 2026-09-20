const Setting = require('../models/Setting');
const Borrow = require('../models/Borrow');

const DEFAULT_SETTINGS = {
  maxBorrowLimit: 5,
  maxBorrowDays: 14,
  finePerDay: 10,
  reservationExpiryDays: 3,
  libraryName: 'Library',
};

const getLibrarySettings = async () => {
  let settings = await Setting.findOne();
  if (!settings) {
    settings = await Setting.create(DEFAULT_SETTINGS);
  }
  return settings;
};

const syncOverdueStatus = async () => {
  const result = await Borrow.updateMany(
    { status: 'issued', dueDate: { $lt: new Date() } },
    { $set: { status: 'overdue' } }
  );
  return result.modifiedCount;
};

const calculateDueDate = (issueDate, maxBorrowDays) => {
  const dueDate = new Date(issueDate);
  dueDate.setDate(dueDate.getDate() + maxBorrowDays);
  return dueDate;
};

module.exports = {
  getLibrarySettings,
  syncOverdueStatus,
  calculateDueDate,
  DEFAULT_SETTINGS,
};
