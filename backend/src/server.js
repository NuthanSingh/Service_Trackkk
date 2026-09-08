require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');

const port = process.env.PORT || 5000;

async function start() {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
    throw new Error('MONGODB_URI and JWT_SECRET must be set in backend/.env');
  }
  await mongoose.connect(process.env.MONGODB_URI);
  app.listen(port, () => console.log(`ServiceTrack API listening on http://localhost:${port}`));
}

start().catch((error) => {
  console.error(`Unable to start ServiceTrack API: ${error.message}`);
  process.exit(1);
});
