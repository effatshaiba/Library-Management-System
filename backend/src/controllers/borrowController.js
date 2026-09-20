const Borrow = require('../models/Borrow');
const Book = require('../models/Book');
const User = require('../models/User');
const Fine = require('../models/Fine');
const { ROLES } = require('../config/roles');
const { getLibrarySettings, syncOverdueStatus, calculateDueDate } = require('../utils/librarySettings');
const { calculateDaysOverdue } = require('../utils/fineCalculator');
const { sendNotification } = require('../utils/notificationHelper');

const ACTIVE_BORROW_STATUSES = ['issued', 'overdue'];

const formatBorrow = (borrow) => {
  const borrowObj = borrow.toObject ? borrow.toObject() : borrow;
  const daysOverdue =
    ACTIVE_BORROW_STATUSES.includes(borrowObj.status)
      ? calculateDaysOverdue(borrowObj.dueDate)
      : borrowObj.returnDate
        ? calculateDaysOverdue(borrowObj.dueDate, borrowObj.returnDate)
        : 0;

  return {
    ...borrowObj,
    daysOverdue: Math.max(daysOverdue, 0),
  };
};

exports.issueBook = async (req, res) => {
  try {
    await syncOverdueStatus();

    const { memberId: bodyMemberId, userId, bookId, dueDate } = req.body;
    const memberId = bodyMemberId || userId;
    const settings = await getLibrarySettings();

    const member = await User.findOne({ _id: memberId, role: ROLES.MEMBER });
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    if (member.status !== 'active') {
      return res.status(400).json({ success: false, message: 'Member account is disabled' });
    }

    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }

    if (book.available < 1) {
      return res.status(400).json({ success: false, message: 'Book is not available' });
    }

    const activeBorrows = await Borrow.countDocuments({
      user: memberId,
      status: { $in: ACTIVE_BORROW_STATUSES },
    });

    if (activeBorrows >= settings.maxBorrowLimit) {
      return res.status(400).json({
        success: false,
        message: `Member has reached the borrowing limit of ${settings.maxBorrowLimit} books`,
      });
    }

    const overdueBooks = await Borrow.countDocuments({
      user: memberId,
      status: 'overdue',
    });

    if (overdueBooks > 0) {
      return res.status(400).json({
        success: false,
        message: 'Member has overdue books and cannot borrow until they are returned',
      });
    }

    const unpaidFines = await Fine.countDocuments({
      user: memberId,
      paidStatus: false,
      waiveStatus: false,
    });

    if (unpaidFines > 0) {
      return res.status(400).json({
        success: false,
        message: 'Member has unpaid fines and cannot borrow new books',
      });
    }

    const issueDate = new Date();
    const computedDueDate = dueDate ? new Date(dueDate) : calculateDueDate(issueDate, settings.maxBorrowDays);

    if (computedDueDate <= issueDate) {
      return res.status(400).json({ success: false, message: 'Due date must be after issue date' });
    }

    const borrow = await Borrow.create({
      user: memberId,
      book: bookId,
      issueDate,
      dueDate: computedDueDate,
      status: 'issued',
    });

    book.available -= 1;
    await book.save();

    member.borrowedCount = activeBorrows + 1;
    await member.save();

    await sendNotification({
      userId: memberId,
      message: `Book "${book.title}" has been issued to you. Due date: ${computedDueDate.toLocaleDateString()}`,
      type: 'reminder',
    });

    const populatedBorrow = await Borrow.findById(borrow._id)
      .populate('user', 'name email')
      .populate('book', 'title isbn coverImage');

    res.status(201).json({
      success: true,
      message: 'Book issued successfully',
      data: formatBorrow(populatedBorrow),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getBorrows = async (req, res) => {
  try {
    await syncOverdueStatus();

    const { page = 1, limit = 10, status, memberId, startDate, endDate } = req.query;
    const query = {};

    if (status) query.status = status;
    if (memberId) query.user = memberId;

    if (startDate || endDate) {
      query.issueDate = {};
      if (startDate) query.issueDate.$gte = new Date(startDate);
      if (endDate) query.issueDate.$lte = new Date(endDate);
    }

    const borrows = await Borrow.find(query)
      .populate('user', 'name email')
      .populate('book', 'title isbn coverImage')
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .sort({ createdAt: -1 });

    const total = await Borrow.countDocuments(query);

    res.json({
      success: true,
      data: borrows.map(formatBorrow),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMemberBorrows = async (req, res) => {
  try {
    await syncOverdueStatus();

    const memberId = req.params.memberId;
    const { page = 1, limit = 10, status } = req.query;
    const query = { user: memberId };

    if (status) query.status = status;

    const member = await User.findOne({ _id: memberId, role: ROLES.MEMBER });
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    const borrows = await Borrow.find(query)
      .populate('book', 'title isbn coverImage author category')
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .sort({ createdAt: -1 });

    const total = await Borrow.countDocuments(query);

    res.json({
      success: true,
      data: borrows.map(formatBorrow),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMyBorrows = async (req, res) => {
  try {
    await syncOverdueStatus();

    const { page = 1, limit = 10, status } = req.query;
    const query = { user: req.user._id };

    if (status) query.status = status;

    const borrows = await Borrow.find(query)
      .populate('book', 'title isbn coverImage')
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .sort({ createdAt: -1 });

    const total = await Borrow.countDocuments(query);

    res.json({
      success: true,
      data: borrows.map(formatBorrow),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getOverdueBooks = async (req, res) => {
  try {
    await syncOverdueStatus();

    const { page = 1, limit = 10 } = req.query;

    const borrows = await Borrow.find({ status: 'overdue' })
      .populate('user', 'name email')
      .populate('book', 'title isbn coverImage')
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .sort({ dueDate: 1 });

    const total = await Borrow.countDocuments({ status: 'overdue' });

    res.json({
      success: true,
      data: borrows.map(formatBorrow),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.renewBorrow = async (req, res) => {
  try {
    await syncOverdueStatus();

    const borrow = await Borrow.findById(req.params.borrowId).populate('book', 'title isbn');

    if (!borrow) {
      return res.status(404).json({ success: false, message: 'Borrow record not found' });
    }

    if (!ACTIVE_BORROW_STATUSES.includes(borrow.status)) {
      return res.status(400).json({ success: false, message: 'Only active borrows can be renewed' });
    }

    const settings = await getLibrarySettings();
    const extensionDays = Number(req.body?.days) || settings.maxBorrowDays || 14;
    const newDueDate = new Date(borrow.dueDate);
    newDueDate.setDate(newDueDate.getDate() + extensionDays);
    borrow.dueDate = newDueDate;

    if (borrow.status === 'overdue') {
      borrow.status = 'issued';
    }

    await borrow.save();

    const populatedBorrow = await Borrow.findById(borrow._id)
      .populate('user', 'name email')
      .populate('book', 'title isbn coverImage');

    res.json({
      success: true,
      message: `Borrow renewed. New due date: ${newDueDate.toLocaleDateString()}`,
      data: formatBorrow(populatedBorrow),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
