const Borrow = require('../models/Borrow');
const Fine = require('../models/Fine');

exports.getBorrowHistory = async (req, res) => {
  try {
    const { userId, page = 1, limit = 20 } = req.query;
    const query = userId ? { user: userId } : {};

    const history = await Borrow.find(query)
      .populate('user', 'name email membershipId')
      .populate('book', 'title isbn')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await Borrow.countDocuments(query);

    res.json({ success: true, data: history, pagination: { page: +page, limit: +limit, total } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getUserHistory = async (req, res) => {
  try {
    const userId = req.params.userId || req.user._id;

    const [borrows, fines] = await Promise.all([
      Borrow.find({ user: userId })
        .populate('book', 'title isbn')
        .sort({ createdAt: -1 }),
      Fine.find({ user: userId }).sort({ createdAt: -1 }),
    ]);

    res.json({ success: true, data: { borrows, fines } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
