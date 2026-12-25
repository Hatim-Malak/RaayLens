require('dotenv').config();

const { connectDB } = require('./config/db');
const { ensureIndexes } = require('./models/model.index');
const createApp = require('./app');

async function startServer() {
  const port = Number(process.env.PORT || 5000);
  await connectDB();
  await ensureIndexes();

  const app = createApp();
  app.listen(port, () => {
    console.log(`RaayLens Backend listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RaayLens Backend:', err);
  process.exit(1);
});
