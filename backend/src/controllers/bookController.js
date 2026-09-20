const Book = require('../models/Book');
const Borrow = require('../models/Borrow');
const Category = require('../models/Category');
const Author = require('../models/Author');
const Publisher = require('../models/Publisher');

const getAvailabilityStatus = (book) => {
  if (book.available > 0) return 'available';
  return 'unavailable';
};

const buildBookQuery = (filters = {}) => {
  const {
    search,
    title,
    isbn,
    category,
    author,
    publisher,
    publishedYear,
    minQuantity,
    maxQuantity,
    availability,
  } = filters;

  const query = {};

  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { isbn: { $regex: search, $options: 'i' } },
    ];
  }

  if (title) query.title = { $regex: title, $options: 'i' };
  if (isbn) query.isbn = { $regex: isbn, $options: 'i' };
  if (category) query.category = category;
  if (author) query.author = author;
  if (publisher) query.publisher = publisher;
  if (publishedYear) query.publishedYear = Number(publishedYear);

  if (minQuantity !== undefined || maxQuantity !== undefined) {
    query.quantity = {};
    if (minQuantity !== undefined) query.quantity.$gte = Number(minQuantity);
    if (maxQuantity !== undefined) query.quantity.$lte = Number(maxQuantity);
  }

  if (availability === 'available') query.available = { $gt: 0 };
  if (availability === 'unavailable') query.available = 0;

  return query;
};

const getSortOptions = (sortBy = 'createdAt', sortOrder = 'desc') => {
  const sortField = ['title', 'isbn', 'createdAt', 'publishedYear', 'quantity', 'available'].includes(sortBy)
    ? sortBy
    : 'createdAt';
  return { [sortField]: sortOrder === 'asc' ? 1 : -1 };
};

const formatBookResponse = (book) => {
  const bookObj = book.toObject ? book.toObject() : book;
  return {
    ...bookObj,
    availabilityStatus: getAvailabilityStatus(bookObj),
  };
};

const validateReferences = async ({ category, author, publisher }) => {
  if (category) {
    const categoryExists = await Category.findById(category);
    if (!categoryExists) throw new Error('Category not found');
  }
  if (author) {
    const authorExists = await Author.findById(author);
    if (!authorExists) throw new Error('Author not found');
  }
  if (publisher) {
    const publisherExists = await Publisher.findById(publisher);
    if (!publisherExists) throw new Error('Publisher not found');
  }
};

exports.createBook = async (req, res) => {
  try {
    const { title, isbn, category, author, publisher, quantity, location, description, publishedYear } = req.body;

    const existingBook = await Book.findOne({ isbn });
    if (existingBook) {
      return res.status(400).json({ success: false, message: 'A book with this ISBN already exists' });
    }

    await validateReferences({ category, author, publisher });

    const parsedQuantity = Number(quantity);
    const bookData = {
      title,
      isbn,
      category,
      author,
      publisher,
      quantity: parsedQuantity,
      available: parsedQuantity,
      location,
      description,
      publishedYear: publishedYear ? Number(publishedYear) : undefined,
    };

    if (req.file) {
      bookData.coverImage = `/uploads/books/${req.file.filename}`;
    }

    const book = await Book.create(bookData);
    const populatedBook = await Book.findById(book._id)
      .populate('category', 'name status')
      .populate('author', 'name nationality')
      .populate('publisher', 'name email');

    res.status(201).json({
      success: true,
      message: 'Book created successfully',
      data: formatBookResponse(populatedBook),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllBooks = async (req, res) => {
  try {
    const { page = 1, limit = 10, sortBy, sortOrder } = req.query;
    const query = buildBookQuery(req.query);
    const sort = getSortOptions(sortBy, sortOrder);

    const books = await Book.find(query)
      .populate('category', 'name')
      .populate('author', 'name')
      .populate('publisher', 'name')
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .sort(sort);

    const total = await Book.countDocuments(query);

    res.json({
      success: true,
      data: books.map(formatBookResponse),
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

exports.getBookById = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id)
      .populate('category', 'name description status')
      .populate('author', 'name bio birthYear nationality')
      .populate('publisher', 'name address contact email');

    if (!book) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }

    res.json({ success: true, data: formatBookResponse(book) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateBook = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }

    const { isbn, category, author, publisher, quantity, location, description, publishedYear, title } = req.body;

    if (isbn && isbn !== book.isbn) {
      const existingBook = await Book.findOne({ isbn, _id: { $ne: book._id } });
      if (existingBook) {
        return res.status(400).json({ success: false, message: 'A book with this ISBN already exists' });
      }
    }

    await validateReferences({
      category: category || book.category,
      author: author || book.author,
      publisher: publisher || book.publisher,
    });

    if (title !== undefined) book.title = title;
    if (isbn !== undefined) book.isbn = isbn;
    if (category !== undefined) book.category = category;
    if (author !== undefined) book.author = author;
    if (publisher !== undefined) book.publisher = publisher;
    if (location !== undefined) book.location = location;
    if (description !== undefined) book.description = description;
    if (publishedYear !== undefined) book.publishedYear = Number(publishedYear);

    if (quantity !== undefined) {
      const newQuantity = Number(quantity);
      const borrowedCount = book.quantity - book.available;

      if (newQuantity < borrowedCount) {
        return res.status(400).json({
          success: false,
          message: `Cannot reduce quantity below ${borrowedCount} (currently issued copies)`,
        });
      }

      book.quantity = newQuantity;
      book.available = newQuantity - borrowedCount;
    }

    if (req.file) {
      book.coverImage = `/uploads/books/${req.file.filename}`;
    }

    await book.save();

    const updatedBook = await Book.findById(book._id)
      .populate('category', 'name status')
      .populate('author', 'name nationality')
      .populate('publisher', 'name email');

    res.json({
      success: true,
      message: 'Book updated successfully',
      data: formatBookResponse(updatedBook),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteBook = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }

    const activeBorrows = await Borrow.countDocuments({
      book: book._id,
      status: { $in: ['issued', 'overdue'] },
    });

    if (activeBorrows > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete book. ${activeBorrows} active borrow record(s) exist`,
      });
    }

    await book.deleteOne();

    res.json({ success: true, message: 'Book deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.searchBooks = async (req, res) => {
  try {
    const { page = 1, limit = 10, sortBy, sortOrder } = req.query;
    const query = buildBookQuery(req.query);
    const sort = getSortOptions(sortBy, sortOrder);

    const books = await Book.find(query)
      .populate('category', 'name')
      .populate('author', 'name')
      .populate('publisher', 'name')
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .sort(sort);

    const total = await Book.countDocuments(query);

    res.json({
      success: true,
      data: books.map(formatBookResponse),
      filters: {
        title: req.query.title || null,
        isbn: req.query.isbn || null,
        category: req.query.category || null,
        author: req.query.author || null,
        publisher: req.query.publisher || null,
        publishedYear: req.query.publishedYear || null,
        availability: req.query.availability || null,
      },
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
