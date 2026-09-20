const Reservation = require('../models/Reservation');
const Book = require('../models/Book');
const Borrow = require('../models/Borrow');
const User = require('../models/User');
const { getLibrarySettings, calculateDueDate } = require('./librarySettings');
const { checkMemberBorrowEligibility, ACTIVE_BORROW_STATUSES } = require('./memberEligibility');
const { sendNotification } = require('./notificationHelper');

const expireReservations = async () => {
  const now = new Date();
  const result = await Reservation.updateMany(
    { status: 'active', expiryDate: { $lt: now } },
    { $set: { status: 'expired' } }
  );

  return result.modifiedCount;
};

const getQueuePosition = async (bookId, reservationId) => {
  const reservation = await Reservation.findById(reservationId);
  if (!reservation) return null;

  const earlierCount = await Reservation.countDocuments({
    book: bookId,
    status: 'active',
    reserveDate: { $lt: reservation.reserveDate },
  });

  return earlierCount + 1;
};

const attachQueuePositions = async (reservations) => {
  const bookQueues = {};

  return Promise.all(
    reservations.map(async (reservation) => {
      const bookId = reservation.book._id?.toString() || reservation.book.toString();

      if (!bookQueues[bookId]) {
        bookQueues[bookId] = await Reservation.find({
          book: bookId,
          status: 'active',
        })
          .sort({ reserveDate: 1 })
          .select('_id');
      }

      const queuePosition = bookQueues[bookId].findIndex(
        (r) => r._id.toString() === reservation._id.toString()
      ) + 1;

      const obj = reservation.toObject ? reservation.toObject() : reservation;
      return { ...obj, queuePosition };
    })
  );
};

const notifyNextInQueue = async (bookId) => {
  const book = await Book.findById(bookId);
  if (!book || book.available < 1) return null;

  const nextReservation = await Reservation.findOne({
    book: bookId,
    status: 'active',
    expiryDate: { $gte: new Date() },
  }).sort({ reserveDate: 1 });

  if (!nextReservation) return null;

  const populated = await Reservation.findById(nextReservation._id)
    .populate('book', 'title isbn')
    .populate('user', 'name email');

  nextReservation.notified = true;
  await nextReservation.save();

  await sendNotification({
    userId: nextReservation.user,
    message: `Good news! "${book.title}" is now available. You are next in the reservation queue. Visit the library to collect it.`,
    type: 'reservation',
  });

  return populated;
};

const issueBookForReservation = async (reservation, issuedBy) => {
  const book = await Book.findById(reservation.book);
  if (!book || book.available < 1) {
    throw new Error('Book is not available for fulfillment');
  }

  const eligibility = await checkMemberBorrowEligibility(reservation.user);
  if (!eligibility.eligible) {
    throw new Error(eligibility.message);
  }

  const issueDate = new Date();
  const dueDate = calculateDueDate(issueDate, eligibility.settings.maxBorrowDays);

  const borrow = await Borrow.create({
    user: reservation.user,
    book: reservation.book,
    issueDate,
    dueDate,
    status: 'issued',
  });

  book.available -= 1;
  await book.save();

  const member = await User.findById(reservation.user);
  const activeBorrows = await Borrow.countDocuments({
    user: reservation.user,
    status: { $in: ACTIVE_BORROW_STATUSES },
  });
  member.borrowedCount = activeBorrows;
  await member.save();

  reservation.status = 'fulfilled';
  await reservation.save();

  await sendNotification({
    userId: reservation.user,
    message: `Your reservation for "${book.title}" has been fulfilled. Due date: ${dueDate.toLocaleDateString()}`,
    type: 'reservation',
  });

  return { borrow, book, reservation };
};

module.exports = {
  expireReservations,
  getQueuePosition,
  attachQueuePositions,
  notifyNextInQueue,
  issueBookForReservation,
};
