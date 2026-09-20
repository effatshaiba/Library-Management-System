const Reservation = require('../models/Reservation');
const Book = require('../models/Book');
const Borrow = require('../models/Borrow');
const { ROLES } = require('../config/roles');
const { getLibrarySettings } = require('../utils/librarySettings');
const {
  expireReservations,
  attachQueuePositions,
  issueBookForReservation,
} = require('../utils/reservationService');
const { sendNotification } = require('../utils/notificationHelper');

exports.createReservation = async (req, res) => {
  try {
    await expireReservations();

    const { bookId, memberId } = req.body;
    const settings = await getLibrarySettings();
    const isStaff = [ROLES.ADMIN, ROLES.LIBRARIAN].includes(req.user.role);
    const targetUserId = isStaff && memberId ? memberId : req.user._id;

    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }

    if (book.available > 0) {
      return res.status(400).json({
        success: false,
        message: 'Book is currently available. Please borrow it directly instead of reserving.',
      });
    }

    const existingReservation = await Reservation.findOne({
      user: targetUserId,
      book: bookId,
      status: 'active',
    });

    if (existingReservation) {
      return res.status(400).json({
        success: false,
        message: 'You already have an active reservation for this book',
      });
    }

    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + settings.reservationExpiryDays);

    const reservation = await Reservation.create({
      user: targetUserId,
      book: bookId,
      expiryDate,
      status: 'active',
    });

    const populated = await Reservation.findById(reservation._id)
      .populate('book', 'title isbn coverImage available')
      .populate('user', 'name email');

    const [withQueue] = await attachQueuePositions([reservation]);

    await sendNotification({
      userId: targetUserId,
      message: `Reservation confirmed for "${book.title}". Expires on ${expiryDate.toLocaleDateString()}. Queue position: ${withQueue.queuePosition}`,
      type: 'reservation',
    });

    res.status(201).json({
      success: true,
      message: 'Reservation created successfully',
      data: { ...populated.toObject(), queuePosition: withQueue.queuePosition },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getReservations = async (req, res) => {
  try {
    await expireReservations();

    const { bookId, memberId, status, page = 1, limit = 10 } = req.query;
    const query = {};

    if (status) query.status = status;
    if (bookId) query.book = bookId;
    if (memberId) query.user = memberId;

    const reservations = await Reservation.find(query)
      .populate('user', 'name email')
      .populate('book', 'title isbn available')
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .sort({ reserveDate: 1 });

    const total = await Reservation.countDocuments(query);
    const data = await attachQueuePositions(reservations);

    res.json({
      success: true,
      data,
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

exports.getMyReservations = async (req, res) => {
  try {
    await expireReservations();

    const { status, page = 1, limit = 10 } = req.query;
    const query = { user: req.user._id };

    if (status) query.status = status;

    const reservations = await Reservation.find(query)
      .populate('book', 'title isbn coverImage available')
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .sort({ createdAt: -1 });

    const total = await Reservation.countDocuments(query);
    const data = await attachQueuePositions(reservations);

    res.json({
      success: true,
      data,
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

exports.cancelReservation = async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id);

    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    const isOwner = reservation.user.toString() === req.user._id.toString();
    const isStaff = [ROLES.ADMIN, ROLES.LIBRARIAN].includes(req.user.role);

    if (!isOwner && !isStaff) {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this reservation' });
    }

    if (reservation.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel reservation with status "${reservation.status}"`,
      });
    }

    reservation.status = 'cancelled';
    await reservation.save();

    const populated = await Reservation.findById(reservation._id)
      .populate('book', 'title isbn')
      .populate('user', 'name email');

    res.json({
      success: true,
      message: 'Reservation cancelled successfully',
      data: populated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.fulfillReservation = async (req, res) => {
  try {
    await expireReservations();

    const reservation = await Reservation.findById(req.params.id);

    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    if (reservation.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: `Cannot fulfill reservation with status "${reservation.status}"`,
      });
    }

    if (reservation.expiryDate < new Date()) {
      reservation.status = 'expired';
      await reservation.save();
      return res.status(400).json({ success: false, message: 'Reservation has expired' });
    }

    const firstInQueue = await Reservation.findOne({
      book: reservation.book,
      status: 'active',
      expiryDate: { $gte: new Date() },
    }).sort({ reserveDate: 1 });

    if (firstInQueue && firstInQueue._id.toString() !== reservation._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'This reservation is not first in the priority queue for this book',
      });
    }

    const result = await issueBookForReservation(reservation, req.user._id);

    const populatedBorrow = await Borrow.findById(result.borrow._id)
      .populate('user', 'name email')
      .populate('book', 'title isbn');

    res.json({
      success: true,
      message: 'Reservation fulfilled and book issued successfully',
      data: {
        reservation: result.reservation,
        borrow: populatedBorrow,
      },
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.checkExpiredReservations = async () => {
  return expireReservations();
};
