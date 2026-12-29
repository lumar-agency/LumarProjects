import type { Server as SocketIOServer } from 'socket.io';

let ioInstance: SocketIOServer | null = null;

export function registerSocketServer(io: SocketIOServer): void {
  ioInstance = io;
  io.on('connection', (socket) => {
    socket.emit('lan:connected', { timestamp: new Date().toISOString() });
  });
}

export function broadcastLanEvent(event: string, payload: unknown): void {
  ioInstance?.emit(event, payload);
}
