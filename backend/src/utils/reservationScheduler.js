const { expireReservations } = require('./reservationService');

const SCHEDULE_INTERVAL_MS = 60 * 60 * 1000;

const startReservationScheduler = () => {
  const runExpiryCheck = async () => {
    try {
      const expiredCount = await expireReservations();
      if (expiredCount > 0) {
        console.log(`Auto-cancelled ${expiredCount} expired reservation(s)`);
      }
    } catch (error) {
      console.error('Reservation expiry check failed:', error.message);
    }
  };

  runExpiryCheck();
  setInterval(runExpiryCheck, SCHEDULE_INTERVAL_MS);
  console.log('Reservation scheduler started (runs every hour)');
};

module.exports = { startReservationScheduler };
