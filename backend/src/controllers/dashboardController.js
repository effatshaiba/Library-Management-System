const Book = require('../models/Book');
const User = require('../models/User');
const Borrow = require('../models/Borrow');
const Fine = require('../models/Fine');
const Reservation = require('../models/Reservation');
const { ROLES } = require('../config/roles');
const { syncOverdueStatus } = require('../utils/librarySettings');
const { CURRENCY } = require('../utils/fineCalculator');

const ACTIVE_BORROW_STATUSES = ['issued', 'overdue'];

const getAdminSummaryStats = async () => {
  const [
    totalBooks,
    totalMembers,
    issuedBooks,
    overdueBooks,
    availableBooksResult,
    finesCollectedResult,
    pendingFinesResult,
  ] = await Promise.all([
    Book.countDocuments(),
    User.countDocuments({ role: ROLES.MEMBER }),
    Borrow.countDocuments({ status: { $in: ACTIVE_BORROW_STATUSES } }),
    Borrow.countDocuments({ status: 'overdue' }),
    Book.aggregate([{ $group: { _id: null, totalAvailable: { $sum: '$available' } } }]),
    Fine.aggregate([
      { $match: { paidStatus: true } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Fine.aggregate([
      { $match: { paidStatus: false, waiveStatus: false } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
  ]);

  return {
    totalBooks,
    totalMembers,
    totalIssuedBooks: issuedBooks,
    totalOverdueBooks: overdueBooks,
    availableBooksCount: availableBooksResult[0]?.totalAvailable || 0,
    totalFinesCollected: finesCollectedResult[0]?.total || 0,
    pendingFines: pendingFinesResult[0]?.total || 0,
    currency: CURRENCY,
  };
};

const getRecentActivities = async () => {
  const activities = await Borrow.find()
    .populate('user', 'name email')
    .populate('book', 'title isbn')
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  return activities.map((activity) => ({
    id: activity._id,
    type: activity.status === 'returned' ? 'return' : 'issue',
    member: activity.user,
    book: activity.book,
    status: activity.status,
    issueDate: activity.issueDate,
    dueDate: activity.dueDate,
    returnDate: activity.returnDate,
    createdAt: activity.createdAt,
  }));
};

const getMonthlyIssueStatistics = async () => {
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
  twelveMonthsAgo.setDate(1);
  twelveMonthsAgo.setHours(0, 0, 0, 0);

  return Borrow.aggregate([
    { $match: { issueDate: { $gte: twelveMonthsAgo } } },
    {
      $group: {
        _id: {
          year: { $year: '$issueDate' },
          month: { $month: '$issueDate' },
        },
        issueCount: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
    {
      $project: {
        _id: 0,
        year: '$_id.year',
        month: '$_id.month',
        issueCount: 1,
        label: {
          $concat: [
            { $toString: '$_id.year' },
            '-',
            {
              $cond: [
                { $lt: ['$_id.month', 10] },
                { $concat: ['0', { $toString: '$_id.month' }] },
                { $toString: '$_id.month' },
              ],
            },
          ],
        },
      },
    },
  ]);
};

const getCategoryDistribution = async () => {
  return Book.aggregate([
    {
      $group: {
        _id: '$category',
        bookCount: { $sum: 1 },
        totalCopies: { $sum: '$quantity' },
        availableCopies: { $sum: '$available' },
      },
    },
    {
      $lookup: {
        from: 'categories',
        localField: '_id',
        foreignField: '_id',
        as: 'category',
      },
    },
    { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        categoryId: '$_id',
        categoryName: { $ifNull: ['$category.name', 'Uncategorized'] },
        bookCount: 1,
        totalCopies: 1,
        availableCopies: 1,
      },
    },
    { $sort: { bookCount: -1 } },
  ]);
};

const getMostBorrowedBooks = async (limit = 10) => {
  return Borrow.aggregate([
    {
      $group: {
        _id: '$book',
        borrowCount: { $sum: 1 },
      },
    },
    { $sort: { borrowCount: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'books',
        localField: '_id',
        foreignField: '_id',
        as: 'book',
      },
    },
    { $unwind: '$book' },
    {
      $lookup: {
        from: 'authors',
        localField: 'book.author',
        foreignField: '_id',
        as: 'author',
      },
    },
    { $unwind: { path: '$author', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        bookId: '$_id',
        title: '$book.title',
        isbn: '$book.isbn',
        author: '$author.name',
        borrowCount: 1,
      },
    },
  ]);
};

exports.getAdminDashboard = async (req, res) => {
  try {
    await syncOverdueStatus();

    const [
      summary,
      recentActivities,
      monthlyIssueStatistics,
      categoryDistribution,
      mostBorrowedBooks,
    ] = await Promise.all([
      getAdminSummaryStats(),
      getRecentActivities(),
      getMonthlyIssueStatistics(),
      getCategoryDistribution(),
      getMostBorrowedBooks(),
    ]);

    res.json({
      success: true,
      data: {
        summary,
        recentActivities,
        monthlyIssueStatistics,
        categoryDistribution,
        mostBorrowedBooks,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getMemberReadingStatistics = async (userId) => {
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
  twelveMonthsAgo.setDate(1);
  twelveMonthsAgo.setHours(0, 0, 0, 0);

  const [statusBreakdown, monthlyActivity, uniqueBooksRead] = await Promise.all([
    Borrow.aggregate([
      { $match: { user: userId } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    Borrow.aggregate([
      { $match: { user: userId, issueDate: { $gte: twelveMonthsAgo } } },
      {
        $group: {
          _id: {
            year: { $year: '$issueDate' },
            month: { $month: '$issueDate' },
          },
          borrowCount: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      {
        $project: {
          _id: 0,
          year: '$_id.year',
          month: '$_id.month',
          borrowCount: 1,
        },
      },
    ]),
    Borrow.distinct('book', { user: userId, status: 'returned' }),
  ]);

  const statusMap = statusBreakdown.reduce((acc, item) => {
    acc[item._id] = item.count;
    return acc;
  }, {});

  return {
    totalBorrows: Object.values(statusMap).reduce((sum, count) => sum + count, 0),
    currentlyBorrowed: (statusMap.issued || 0) + (statusMap.overdue || 0),
    returned: statusMap.returned || 0,
    overdue: statusMap.overdue || 0,
    uniqueBooksRead: uniqueBooksRead.length,
    monthlyActivity,
  };
};

exports.getMemberDashboard = async (req, res) => {
  try {
    await syncOverdueStatus();

    const userId = req.user._id;

    const [
      currentlyBorrowed,
      returnedCount,
      pendingFinesResult,
      activeReservations,
      upcomingDueDates,
      readingStatistics,
    ] = await Promise.all([
      Borrow.find({ user: userId, status: { $in: ACTIVE_BORROW_STATUSES } })
        .populate('book', 'title isbn coverImage author')
        .sort({ dueDate: 1 })
        .lean(),
      Borrow.countDocuments({ user: userId, status: 'returned' }),
      Fine.aggregate([
        {
          $match: {
            user: userId,
            paidStatus: false,
            waiveStatus: false,
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Reservation.countDocuments({ user: userId, status: 'active' }),
      Borrow.find({ user: userId, status: { $in: ACTIVE_BORROW_STATUSES } })
        .populate('book', 'title isbn')
        .sort({ dueDate: 1 })
        .limit(5)
        .select('book dueDate status issueDate')
        .lean(),
      getMemberReadingStatistics(userId),
    ]);

    res.json({
      success: true,
      data: {
        currentlyBorrowed,
        returnedCount,
        pendingFines: {
          total: pendingFinesResult[0]?.total || 0,
          count: pendingFinesResult[0]?.count || 0,
          currency: CURRENCY,
        },
        activeReservations,
        upcomingDueDates,
        readingStatistics,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
