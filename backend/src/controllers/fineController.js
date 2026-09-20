const Fine = require('../models/Fine');
const User = require('../models/User');
const Borrow = require('../models/Borrow');
const { ROLES } = require('../config/roles');

const buildFineQuery = (status, userId) => {
  const query = {};

  if (userId) {
    query.user = userId;
  }

  if (status === 'paid') {
    query.paidStatus = true;
  } else if (status === 'waived') {
    query.waiveStatus = true;
  } else if (status === 'unpaid' || status === 'pending') {
    query.paidStatus = false;
    query.waiveStatus = false;
  }

  return query;
};

const fetchFines = async (query, page, limit) => {
  const fines = await Fine.find(query)
    .populate('user', 'name email')
    .populate({
      path: 'borrow',
      populate: { path: 'book', select: 'title isbn' },
    })
    .limit(Number(limit))
    .skip((Number(page) - 1) * Number(limit))
    .sort({ createdAt: -1 });

  const total = await Fine.countDocuments(query);

  return { fines, total };
};

exports.getAllFines = async (req, res) => {
  try {
    const { status, page = 1, limit = 10, userId } = req.query;
    const query = buildFineQuery(status, userId);

    if (req.user.role === ROLES.MEMBER) {
      query.user = req.user._id;
    } else if (userId) {
      query.user = userId;
    }

    const { fines, total } = await fetchFines(query, page, limit);

    res.json({
      success: true,
      data: fines,
      pagination: { page: Number(page), limit: Number(limit), total },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMyFines = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const query = buildFineQuery(status, req.user._id);
    const { fines, total } = await fetchFines(query, page, limit);

    res.json({
      success: true,
      data: fines,
      pagination: { page: Number(page), limit: Number(limit), total },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getFineById = async (req, res) => {
  try {
    const fine = await Fine.findById(req.params.id)
      .populate('user', 'name email')
      .populate({
        path: 'borrow',
        populate: { path: 'book', select: 'title isbn' },
      });

    if (!fine) {
      return res.status(404).json({ success: false, message: 'Fine not found' });
    }

    if (
      req.user.role === ROLES.MEMBER &&
      fine.user._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    res.json({ success: true, data: fine });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const markFinePaid = async (fine, paymentMethod = 'online') => {
  fine.paidStatus = true;
  fine.paidDate = new Date();
  fine.paymentMethod = paymentMethod;
  await fine.save();

  const member = await User.findById(fine.user);
  if (member && member.totalFines >= fine.amount) {
    member.totalFines -= fine.amount;
    await member.save();
  }

  return fine;
};

exports.payFine = async (req, res) => {
  try {
    const fine = await Fine.findById(req.params.id);

    if (!fine) {
      return res.status(404).json({ success: false, message: 'Fine not found' });
    }

    if (req.user.role === ROLES.MEMBER && fine.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only pay your own fines' });
    }

    if (fine.paidStatus || fine.waiveStatus) {
      return res.status(400).json({ success: false, message: 'Fine cannot be paid (already paid or waived)' });
    }

    const { paymentMethod = 'online', paymentReference } = req.body || {};
    const paidFine = await markFinePaid(fine, paymentReference || paymentMethod);

    res.json({
      success: true,
      message: 'Fine paid successfully',
      data: paidFine,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.collectFine = async (req, res) => {
  try {
    const fine = await Fine.findById(req.params.id);

    if (!fine) {
      return res.status(404).json({ success: false, message: 'Fine not found' });
    }

    if (fine.paidStatus || fine.waiveStatus) {
      return res.status(400).json({ success: false, message: 'Fine cannot be collected (already paid or waived)' });
    }

    const { paymentMethod = 'cash' } = req.body || {};
    const paidFine = await markFinePaid(fine, paymentMethod);

    res.json({
      success: true,
      message: 'Fine collected successfully',
      data: paidFine,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.waiveFine = async (req, res) => {
  try {
    const fine = await Fine.findById(req.params.id);

    if (!fine || fine.paidStatus || fine.waiveStatus) {
      return res.status(400).json({ success: false, message: 'Fine cannot be waived (already paid or waived)' });
    }

    fine.waiveStatus = true;
    await fine.save();

    res.json({ success: true, data: fine });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createFine = async (req, res) => {
  try {
    const { userId, borrowId, amount, reason } = req.body;

    if (!userId || !borrowId || amount === undefined) {
      return res.status(400).json({ success: false, message: 'userId, borrowId, and amount are required' });
    }

    const borrow = await Borrow.findById(borrowId);
    if (!borrow) {
      return res.status(404).json({ success: false, message: 'Borrow record not found' });
    }

    const fine = await Fine.create({
      user: userId,
      borrow: borrowId,
      amount: Number(amount),
      reason: reason || 'Manual fine',
    });

    const populated = await Fine.findById(fine._id)
      .populate('user', 'name email')
      .populate({ path: 'borrow', populate: { path: 'book', select: 'title isbn' } });

    res.status(201).json({ success: true, message: 'Fine created successfully', data: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateFine = async (req, res) => {
  try {
    const fine = await Fine.findById(req.params.id);

    if (!fine) {
      return res.status(404).json({ success: false, message: 'Fine not found' });
    }

    if (fine.paidStatus || fine.waiveStatus) {
      return res.status(400).json({ success: false, message: 'Cannot update a paid or waived fine' });
    }

    const { amount, reason } = req.body;
    if (amount !== undefined) fine.amount = Number(amount);
    if (reason !== undefined) fine.reason = reason;

    await fine.save();

    const populated = await Fine.findById(fine._id)
      .populate('user', 'name email')
      .populate({ path: 'borrow', populate: { path: 'book', select: 'title isbn' } });

    res.json({ success: true, message: 'Fine updated successfully', data: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteFine = async (req, res) => {
  try {
    const fine = await Fine.findById(req.params.id);

    if (!fine) {
      return res.status(404).json({ success: false, message: 'Fine not found' });
    }

    if (fine.paidStatus) {
      return res.status(400).json({ success: false, message: 'Cannot delete a paid fine' });
    }

    await fine.deleteOne();

    res.json({ success: true, message: 'Fine deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
