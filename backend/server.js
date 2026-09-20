require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/config/db');
const superAdminCreate = require('./src/utils/superAdminCreate');
const { startReservationScheduler } = require('./src/utils/reservationScheduler');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    await superAdminCreate();
    startReservationScheduler();

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
};

startServer();
