// Express application setup with security middleware, routes, and error handling
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { ApiError } from './utils/ApiError.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// Allow frontend on Vercel to load proxied images and user artworks
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: env.clientOrigin,
  })
);

app.use(morgan('dev'));
app.use(express.json());

// Health check endpoint for Render deploy and waking up the server
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// TODO: Mount feature routes here (auth, collection, exhibitions, comments, userArtworks, admin)

// 404 handler for unknown routes
app.use((req, res, next) => {
  next(new ApiError(404, 'NOT_FOUND', `Route ${req.originalUrl} not found`));
});

app.use(errorHandler);

export default app;
