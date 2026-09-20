const Borrow = require('../models/Borrow');
const Book = require('../models/Book');
const User = require('../models/User');
const Fine = require('../models/Fine');
const { ROLES } = require('../config/roles');
const { getLibrarySettings, syncOverdueStatus } = require('../utils/librarySettings');
const { calculateFine } = require('../utils/fineCalculator');
const { sendNotification } = require('../utils/notificationHelper');
const { notifyNextInQueue } = require('../utils/reservationService');

const ACTIVE_BORROW_STATUSES = ['issued', 'overdue'];

exports.returnBook = async (req, res) => {
  try {
    await syncOverdueStatus();

    const borrow = await Borrow.findById(req.params.borrowId).populate('book');

    if (!borrow) {
      return res.status(404).json({ success: false, message: 'Borrow record not found' });
    }

    if (!ACTIVE_BORROW_STATUSES.includes(borrow.status)) {
      return res.status(400).json({ success: false, message: 'This book has already been returned' });
    }

    const returnDate = new Date();
    const settings = await getLibrarySettings();
    const { daysOverdue, amount, currency } = calculateFine(
      borrow.dueDate,
      returnDate,
      settings.finePerDay
    );

    borrow.returnDate = returnDate;
    borrow.status = 'returned';
    borrow.fineAmount = amount;
    borrow.returnRequest = {
      status: 'approved',
      requestedAt: borrow.returnRequest?.requestedAt || returnDate,
    };
    await borrow.save();

    const book = await Book.findById(borrow.book._id);
    book.available += 1;
    await book.save();

    await notifyNextInQueue(book._id);

    const member = await User.findById(borrow.user);
    if (member) {
      const activeBorrows = await Borrow.countDocuments({
        user: member._id,
        status: { $in: ACTIVE_BORROW_STATUSES },
      });
      member.borrowedCount = activeBorrows;
      if (amount > 0) {
        member.totalFines += amount;
      }
      await member.save();
    }

    let fine = null;
    if (amount > 0) {
      fine = await Fine.create({
        user: borrow.user,
        borrow: borrow._id,
        amount,
        reason: `Overdue by ${daysOverdue} day(s) at ${settings.finePerDay} ${currency}/day`,
      });

      await sendNotification({
        userId: borrow.user,
        message: `Fine of ${amount} ${currency} applied for overdue return of "${borrow.book.title}"`,
        type: 'fine',
      });
    }

    await sendNotification({
      userId: borrow.user,
      message: `Book "${borrow.book.title}" has been returned successfully`,
      type: 'announcement',
    });

    const populatedBorrow = await Borrow.findById(borrow._id)
      .populate('user', 'name email')
      .populate('book', 'title isbn');

    res.json({
      success: true,
      message: amount > 0 ? `Book returned with fine of ${amount} ${currency}` : 'Book returned successfully',
      data: {
        borrow: populatedBorrow,
        fine,
        daysOverdue,
        fineAmount: amount,
        currency,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.processReturn = async (req, res) => {
  try {
    await syncOverdueStatus();

    const borrow = await Borrow.findById(req.params.borrowId).populate('book', 'title isbn');

    if (!borrow) {
      return res.status(404).json({ success: false, message: 'Borrow record not found' });
    }

    if (borrow.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only request return for your own borrows' });
    }

    if (!ACTIVE_BORROW_STATUSES.includes(borrow.status)) {
      return res.status(400).json({ success: false, message: 'This borrow is not eligible for return request' });
    }

    if (borrow.returnRequest?.status === 'pending') {
      return res.status(400).json({ success: false, message: 'Return request is already pending approval' });
    }

    borrow.returnRequest = {
      status: 'pending',
      requestedAt: new Date(),
    };
    await borrow.save();

    res.json({
      success: true,
      message: 'Return request submitted. Please visit the library for admin approval.',
      data: borrow,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPendingReturns = async (req, res) => {
  try {
    const borrows = await Borrow.find({ 'returnRequest.status': 'pending' })
      .populate('user', 'name email')
      .populate('book', 'title isbn')
      .sort({ 'returnRequest.requestedAt': 1 });

    res.json({ success: true, data: borrows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
