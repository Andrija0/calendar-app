import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/user.js';
import eventRoutes from './routes/events.js';

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use(cookieParser(process.env.SESSION_SECRET));

app.use('/auth', authRoutes);
app.use('/api', userRoutes);
app.use('/api/events', eventRoutes);

const port = Number(process.env.PORT || 4000);

app.listen(port, () => {
  console.log(`API listening on :${port}`);
});
