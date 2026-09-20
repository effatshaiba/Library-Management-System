const Book = require('../models/Book');
const User = require('../models/User');
const Borrow = require('../models/Borrow');
const Fine = require('../models/Fine');
const ExcelJS = require('exceljs');

exports.getBooksReport = async (req, res) => {
  try {
    const books = await Book.find()
      .populate('author', 'name')
      .populate('category', 'name')
      .populate('publisher', 'name')
      .sort({ title: 1 });

    const summary = {
      totalTitles: books.length,
      totalCopies: books.reduce((sum, book) => sum + (book.quantity || 0), 0),
      availableCopies: books.reduce((sum, book) => sum + (book.available || 0), 0),
      unavailableTitles: books.filter((book) => book.available === 0).length,
    };

    res.json({
      success: true,
      data: {
        summary,
        books: books.map((book) => ({
          id: book._id,
          title: book.title,
          isbn: book.isbn,
          author: book.author?.name,
          category: book.category?.name,
          publisher: book.publisher?.name,
          quantity: book.quantity,
          available: book.available,
          location: book.location,
          publishedYear: book.publishedYear,
        })),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMembersReport = async (req, res) => {
  try {
    const members = await User.find({ role: 'member' })
      .select('-password')
      .sort({ createdAt: -1 });

    const memberIds = members.map((member) => member._id);

    const [activeBorrows, pendingFines] = await Promise.all([
      Borrow.aggregate([
        { $match: { user: { $in: memberIds }, status: { $in: ['issued', 'overdue'] } } },
        { $group: { _id: '$user', count: { $sum: 1 } } },
      ]),
      Fine.aggregate([
        {
          $match: {
            user: { $in: memberIds },
            paidStatus: false,
            waiveStatus: false,
          },
        },
        { $group: { _id: '$user', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
    ]);

    const activeBorrowMap = activeBorrows.reduce((acc, item) => {
      acc[item._id.toString()] = item.count;
      return acc;
    }, {});

    const pendingFineMap = pendingFines.reduce((acc, item) => {
      acc[item._id.toString()] = { total: item.total, count: item.count };
      return acc;
    }, {});

    const data = members.map((member) => ({
      id: member._id,
      name: member.name,
      email: member.email,
      phone: member.phone,
      status: member.status,
      borrowedCount: member.borrowedCount,
      activeBorrows: activeBorrowMap[member._id.toString()] || 0,
      pendingFines: pendingFineMap[member._id.toString()]?.total || 0,
      pendingFineCount: pendingFineMap[member._id.toString()]?.count || 0,
      memberSince: member.createdAt,
    }));

    res.json({
      success: true,
      data: {
        summary: {
          totalMembers: members.length,
          activeMembers: members.filter((member) => member.status === 'active').length,
          disabledMembers: members.filter((member) => member.status === 'disabled').length,
        },
        members: data,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSummaryReport = async (req, res) => {
  try {
    const [totalBooks, totalMembers, activeBorrows, returnedBorrows, totalFines, pendingFines] =
      await Promise.all([
        Book.countDocuments(),
        User.countDocuments({ role: 'member' }),
        Borrow.countDocuments({ status: 'issued' }),
        Borrow.countDocuments({ status: 'returned' }),
        Fine.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]),
        Fine.countDocuments({ paidStatus: false, waiveStatus: false }),
      ]);

    res.json({
      success: true,
      data: {
        totalBooks,
        totalMembers,
        activeBorrows,
        returnedBorrows,
        totalFinesAmount: totalFines[0]?.total || 0,
        pendingFines,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getBorrowReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = {};

    if (startDate && endDate) {
      // Set end date to the end of that day (23:59:59)
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      query.issueDate = { $gte: new Date(startDate), $lte: end };
    }

    const borrows = await Borrow.find(query)
      .populate('user', 'name email')
      .populate('book', 'title isbn')
      .sort({ issueDate: -1 });

    res.json({ success: true, data: borrows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.exportBooksExcel = async (req, res) => {
  try {
    const books = await Book.find()
      .populate('author', 'name')
      .populate('category', 'name')
      .populate('publisher', 'name');

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Books');

    worksheet.columns = [
      { header: 'Title', key: 'title', width: 30 },
      { header: 'ISBN', key: 'isbn', width: 15 },
      { header: 'Author', key: 'author', width: 20 },
      { header: 'Category', key: 'category', width: 15 },
      { header: 'Total Copies', key: 'totalCopies', width: 12 },
      { header: 'Available', key: 'availableCopies', width: 12 },
    ];

    books.forEach((book) => {
      worksheet.addRow({
        title: book.title,
        isbn: book.isbn,
        author: book.author?.name,
        category: book.category?.name,
        totalCopies: book.quantity,
        availableCopies: book.available,
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=books-report.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
