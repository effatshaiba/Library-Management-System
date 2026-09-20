const DEFAULT_FINE_PER_DAY = 10;
const CURRENCY = 'BDT';

const calculateDaysOverdue = (dueDate, referenceDate = new Date()) => {
  const due = new Date(dueDate);
  const reference = new Date(referenceDate);

  if (reference <= due) {
    return 0;
  }

  const diffMs = reference - due;
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
};

const calculateFine = (dueDate, returnDate = new Date(), finePerDay = DEFAULT_FINE_PER_DAY) => {
  const daysOverdue = calculateDaysOverdue(dueDate, returnDate);
  const amount = daysOverdue * finePerDay;

  return {
    daysOverdue,
    amount,
    currency: CURRENCY,
    finePerDay,
  };
};

module.exports = {
  calculateFine,
  calculateDaysOverdue,
  DEFAULT_FINE_PER_DAY,
  CURRENCY,
};
