import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: env.CLIENT_URL, credentials: true } });
  io.use((socket, next) => {
    try {
      const payload = jwt.verify(socket.handshake.auth?.token || '', env.JWT_ACCESS_SECRET);
      socket.data.userId = String(payload.sub);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });
  io.on('connection', (socket) => socket.join(`user:${socket.data.userId}`));
  return io;
}

// Events: email:new, email:classified, draft:ready, automation:executed, notification:new
export const emitToUser = (userId, event, payload) => { io?.to(`user:${userId}`).emit(event, payload); };
export const closeSocket = () => new Promise((r) => (io ? io.close(() => { io = null; r(); }) : r()));
