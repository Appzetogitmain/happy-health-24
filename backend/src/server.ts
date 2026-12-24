import http from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';

async function bootstrap() {
  const app = createApp();
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
  });

  io.on('connection', socket => {
    console.log(`[socket] Client connected: ${socket.id}`);

    socket.on('disconnect', reason => {
      console.log(`[socket] Client disconnected: ${socket.id} (${reason})`);
    });
  });

  try {
    await connectDatabase();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (env.NODE_ENV === 'production') {
      console.error(`[mongo] Failed to connect in production: ${message}`);
      process.exit(1);
    }
    console.warn(`[mongo] Could not connect on startup (${message}). Continuing in degraded mode.`);
  }

  server.listen(env.PORT, () => {
    console.log(`[api] Happy Health 24 backend listening on http://localhost:${env.PORT}`);
    console.log(`[api] Health check: http://localhost:${env.PORT}/api/v1/health`);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`[api] Received ${signal}, shutting down...`);

    io.close();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });

    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

void bootstrap();
