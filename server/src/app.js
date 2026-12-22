// Express application setup with security middleware, routes, and error handling
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { ApiError } from './utils/ApiError.js';
import { errorHandler } from './middleware/errorHandler.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import collectionRoutes from './routes/collection.js';
import userCollectionRoutes from './routes/collections.js';
import commentRoutes from './routes/comments.js';
import curatorRoutes from './routes/curators.js';
import exhibitionRoutes from './routes/exhibitions.js';
import notificationRoutes from './routes/notifications.js';
import publicationRoutes from './routes/publications.js';
import userArtworkRoutes from './routes/userArtworks.js';
import userRoutes from './routes/users.js';

const app = express();

// Render is behind a proxy; this lets us see the real IP so rate limits work
app.set('trust proxy', 1);

// Allow frontend on Vercel to load proxied images and user artworks
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Only the frontend's own addresses (CLIENT_ORIGIN, comma-separated) may call the API and use the
// images as WebGL textures; the answer names the one address that asked
app.use(
  cors({
    origin: env.clientOrigins,
  })
);

if (env.nodeEnv !== 'test') app.use(morgan('dev'));
app.use(express.json({ limit: '100kb' }));

// Health check endpoint for Render deploy and waking up the server
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/collection', collectionRoutes);
app.use('/api/collections', userCollectionRoutes);
app.use('/api/exhibitions', exhibitionRoutes);
app.use('/api/publications', publicationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/user-artworks', userArtworkRoutes);
app.use('/api/users', userRoutes);
app.use('/api/curators', curatorRoutes);
app.use('/api/admin', adminRoutes);

// 404 handler for unknown routes
app.use((req, res, next) => {
  next(new ApiError(404, 'NOT_FOUND', `Route ${req.originalUrl} not found`));
});

app.use(errorHandler);

export default app;
