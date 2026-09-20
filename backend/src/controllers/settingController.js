const Setting = require('../models/Setting');
const { DEFAULT_SETTINGS } = require('../utils/librarySettings');

const getOrCreateSettings = async () => {
  let settings = await Setting.findOne();
  if (!settings) {
    settings = await Setting.create(DEFAULT_SETTINGS);
  }
  return settings;
};

exports.getSettings = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({ success: true, data: settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const allowedFields = [
      'maxBorrowLimit',
      'maxBorrowDays',
      'finePerDay',
      'reservationExpiryDays',
      'libraryName',
      'libraryAddress',
      'libraryContact',
      'libraryEmail',
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid settings provided to update' });
    }

    let settings = await Setting.findOne();

    if (!settings) {
      settings = await Setting.create({ ...DEFAULT_SETTINGS, ...updates });
    } else {
      Object.assign(settings, updates);
      await settings.save();
    }

    res.json({
      success: true,
      message: 'Settings updated successfully',
      data: settings,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};
