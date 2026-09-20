const Author = require('../models/Author');
const Book = require('../models/Book');

exports.createAuthor = async (req, res) => {
  try {
    const author = await Author.create(req.body);
    res.status(201).json({ success: true, message: 'Author created successfully', data: author });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllAuthors = async (req, res) => {
  try {
    const { search, nationality } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { bio: { $regex: search, $options: 'i' } },
      ];
    }
    if (nationality) query.nationality = { $regex: nationality, $options: 'i' };

    const authors = await Author.find(query).sort({ name: 1 });
    res.json({ success: true, data: authors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAuthorById = async (req, res) => {
  try {
    const author = await Author.findById(req.params.id);
    if (!author) {
      return res.status(404).json({ success: false, message: 'Author not found' });
    }
    res.json({ success: true, data: author });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateAuthor = async (req, res) => {
  try {
    const author = await Author.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!author) {
      return res.status(404).json({ success: false, message: 'Author not found' });
    }

    res.json({ success: true, message: 'Author updated successfully', data: author });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteAuthor = async (req, res) => {
  try {
    const booksUsingAuthor = await Book.countDocuments({ author: req.params.id });
    if (booksUsingAuthor > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete author. ${booksUsingAuthor} book(s) are assigned to them`,
      });
    }

    const author = await Author.findByIdAndDelete(req.params.id);
    if (!author) {
      return res.status(404).json({ success: false, message: 'Author not found' });
    }

    res.json({ success: true, message: 'Author deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
