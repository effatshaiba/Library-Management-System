const Borrow = require('../models/Borrow');
const Fine = require('../models/Fine');
const User = require('../models/User');
const { ROLES } = require('../config/roles');
const { getLibrarySettings } = require('./librarySettings');

const ACTIVE_BORROW_STATUSES = ['issued', 'overdue'];

const checkMemberBorrowEligibility = async (memberId) => {
  const settings = await getLibrarySettings();

  const member = await User.findOne({ _id: memberId, role: ROLES.MEMBER });
  if (!member) {
    return { eligible: false, message: 'Member not found' };
  }

  if (member.status !== 'active') {
    return { eligible: false, message: 'Member account is disabled' };
  }

  const activeBorrows = await Borrow.countDocuments({
    user: memberId,
    status: { $in: ACTIVE_BORROW_STATUSES },
  });

  if (activeBorrows >= settings.maxBorrowLimit) {
    return {
      eligible: false,
      message: `Member has reached the borrowing limit of ${settings.maxBorrowLimit} books`,
    };
  }

  const overdueBooks = await Borrow.countDocuments({
    user: memberId,
    status: 'overdue',
  });

  if (overdueBooks > 0) {
    return {
      eligible: false,
      message: 'Member has overdue books and cannot borrow until they are returned',
    };
  }

  const unpaidFines = await Fine.countDocuments({
    user: memberId,
    paidStatus: false,
    waiveStatus: false,
  });

  if (unpaidFines > 0) {
    return {
      eligible: false,
      message: 'Member has unpaid fines and cannot borrow new books',
    };
  }

  return { eligible: true, member, settings };
};

module.exports = {
  checkMemberBorrowEligibility,
  ACTIVE_BORROW_STATUSES,
};
