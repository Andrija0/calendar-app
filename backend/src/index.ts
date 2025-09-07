import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/user.js';
import eventRoutes from './routes/events.js';
import config from './config/index.js';

const app = express();
app.use(cors({ origin: config.FRONTEND_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser(config.SESSION_SECRET));

app.use('/auth', authRoutes);
app.use('/api', userRoutes);
app.use('/api/events', eventRoutes);

const port = config.PORT;

app.listen(port, () => {
  console.log(`API listening on :${port}`);
});
