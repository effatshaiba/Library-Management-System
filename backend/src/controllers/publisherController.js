const Publisher = require('../models/Publisher');
const Book = require('../models/Book');

exports.createPublisher = async (req, res) => {
  try {
    const publisher = await Publisher.create(req.body);
    res.status(201).json({ success: true, message: 'Publisher created successfully', data: publisher });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllPublishers = async (req, res) => {
  try {
    const { search } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { address: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const publishers = await Publisher.find(query).sort({ name: 1 });
    res.json({ success: true, data: publishers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPublisherById = async (req, res) => {
  try {
    const publisher = await Publisher.findById(req.params.id);
    if (!publisher) {
      return res.status(404).json({ success: false, message: 'Publisher not found' });
    }
    res.json({ success: true, data: publisher });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updatePublisher = async (req, res) => {
  try {
    const publisher = await Publisher.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!publisher) {
      return res.status(404).json({ success: false, message: 'Publisher not found' });
    }

    res.json({ success: true, message: 'Publisher updated successfully', data: publisher });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deletePublisher = async (req, res) => {
  try {
    const booksUsingPublisher = await Book.countDocuments({ publisher: req.params.id });
    if (booksUsingPublisher > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete publisher. ${booksUsingPublisher} book(s) are assigned to them`,
      });
    }

    const publisher = await Publisher.findByIdAndDelete(req.params.id);
    if (!publisher) {
      return res.status(404).json({ success: false, message: 'Publisher not found' });
    }

    res.json({ success: true, message: 'Publisher deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
