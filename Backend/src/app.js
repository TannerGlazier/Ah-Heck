import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import { ZodError } from 'zod';

import gamesRouter from './routes/games.js';
import playersRouter from './routes/players.js';

export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(morgan('dev'));
  app.use(express.json());

  app.get('/api/health', (_request, response) => {
    response.json({
      status: 'ok',
      service: 'ah-heck-backend',
      now: new Date().toISOString(),
    });
  });

  app.use('/api/games', gamesRouter);
  app.use('/api/players', playersRouter);

  app.use((error, _request, response, _next) => {
    if (error instanceof ZodError) {
      return response.status(400).json({
        message: 'Validation failed.',
        issues: error.issues,
      });
    }

    if (error instanceof Error) {
      const statusCode = error.statusCode || 500;
      return response.status(statusCode).json({
        message: error.message,
      });
    }

    return response.status(500).json({
      message: 'Something went wrong.',
    });
  });

  return app;
}
