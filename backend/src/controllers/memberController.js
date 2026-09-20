const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Borrow = require('../models/Borrow');
const Fine = require('../models/Fine');
const { ROLES } = require('../config/roles');
const { sendWelcomeEmail, sendPasswordResetNotification } = require('../utils/emailService');

const generateDefaultPassword = () => `Member@${crypto.randomBytes(4).toString('hex')}`;

const deleteProfilePicFile = (profilePicPath) => {
  if (!profilePicPath || !profilePicPath.startsWith('/uploads/profiles/')) return;
  const fullPath = path.join(__dirname, '../../', profilePicPath.replace(/^\//, ''));
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
};

const findMember = (id) => User.findOne({ _id: id, role: ROLES.MEMBER }).select('-password');

exports.getAllMembers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status } = req.query;
    const query = { role: ROLES.MEMBER };

    if (status) query.status = status;

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const members = await User.find(query)
      .select('-password')
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .sort({ createdAt: -1 });

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      data: members,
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

exports.getMemberById = async (req, res) => {
  try {
    const member = await findMember(req.params.id);
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    const [borrowHistory, fines] = await Promise.all([
      Borrow.find({ user: member._id })
        .populate('book', 'title isbn coverImage')
        .sort({ createdAt: -1 })
        .limit(20),
      Fine.find({ user: member._id })
        .populate('borrow')
        .sort({ createdAt: -1 }),
    ]);

    res.json({
      success: true,
      data: {
        member,
        borrowHistory,
        fines,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createMember = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const defaultPassword = password || generateDefaultPassword();

    const member = await User.create({
      name,
      email,
      phone,
      password: defaultPassword,
      role: ROLES.MEMBER,
      status: 'active',
    });

    try {
      await sendWelcomeEmail({
        to: member.email,
        name: member.name,
        password: defaultPassword,
      });
    } catch (emailError) {
      console.error('Failed to send welcome email:', emailError.message);
    }

    res.status(201).json({
      success: true,
      message: 'Member created successfully',
      data: {
        id: member._id,
        name: member.name,
        email: member.email,
        role: member.role,
        status: member.status,
        createdAt: member.createdAt,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateMember = async (req, res) => {
  try {
    const member = await User.findOne({ _id: req.params.id, role: ROLES.MEMBER });
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    const { name, email, status, resetPassword, password, phone } = req.body;

    if (email && email !== member.email) {
      const existingUser = await User.findOne({ email, _id: { $ne: member._id } });
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }
      member.email = email;
    }

    if (name !== undefined) member.name = name;
    if (phone !== undefined) member.phone = phone;
    if (status !== undefined) member.status = status;

    let generatedPassword = null;

    if (password) {
      member.password = password;
    } else if (resetPassword === true || resetPassword === 'true') {
      generatedPassword = generateDefaultPassword();
      member.password = generatedPassword;
    }

    await member.save();

    if (generatedPassword) {
      try {
        await sendPasswordResetNotification({
          to: member.email,
          name: member.name,
          password: generatedPassword,
        });
      } catch (emailError) {
        console.error('Failed to send password reset email:', emailError.message);
      }
    }

    const updatedMember = await findMember(member._id);

    res.json({
      success: true,
      message: 'Member updated successfully',
      data: updatedMember,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.disableMember = async (req, res) => {
  try {
    const member = await User.findOne({ _id: req.params.id, role: ROLES.MEMBER });
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    const activeBorrows = await Borrow.countDocuments({
      user: member._id,
      status: { $in: ['issued', 'overdue'] },
    });

    if (activeBorrows > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot disable member. ${activeBorrows} active borrow(s) exist`,
      });
    }

    member.status = 'disabled';
    await member.save();

    res.json({
      success: true,
      message: 'Member disabled successfully',
      data: {
        id: member._id,
        name: member.name,
        email: member.email,
        status: member.status,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteMember = async (req, res) => {
  return exports.disableMember(req, res);
};

exports.getMemberProfile = async (req, res) => {
  try {
    const member = await User.findById(req.user._id).select('-password');
    if (!member || member.role !== ROLES.MEMBER) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const [activeBorrows, totalBorrows, pendingFines, totalFinesAmount] = await Promise.all([
      Borrow.countDocuments({ user: member._id, status: { $in: ['issued', 'overdue'] } }),
      Borrow.countDocuments({ user: member._id }),
      Fine.countDocuments({ user: member._id, paidStatus: false, waiveStatus: false }),
      Fine.aggregate([
        { $match: { user: member._id, paidStatus: false, waiveStatus: false } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
    ]);

    res.json({
      success: true,
      data: {
        profile: member,
        stats: {
          activeBorrows,
          totalBorrows,
          borrowedCount: member.borrowedCount,
          pendingFines,
          totalFinesAmount: totalFinesAmount[0]?.total || 0,
          totalFines: member.totalFines,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateOwnProfile = async (req, res) => {
  try {
    const member = await User.findById(req.user._id);
    if (!member || member.role !== ROLES.MEMBER) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { name, phone, profilePic, removeProfilePic } = req.body;

    if (name !== undefined) member.name = name;
    if (phone !== undefined) member.phone = phone;

    const shouldRemove =
      removeProfilePic === 'true' ||
      removeProfilePic === true ||
      profilePic === '' ||
      profilePic === 'null';

    if (req.file) {
      deleteProfilePicFile(member.profilePic);
      member.profilePic = `/uploads/profiles/${req.file.filename}`;
    } else if (shouldRemove) {
      deleteProfilePicFile(member.profilePic);
      member.profilePic = '';
    } else if (profilePic !== undefined && !shouldRemove) {
      member.profilePic = profilePic;
    }

    await member.save();

    const updatedProfile = await User.findById(member._id).select('-password');

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: updatedProfile,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
