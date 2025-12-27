import { io } from 'socket.io-client';

// Initialize socket connection (autoConnect: false - connect manually after login)
const socket = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000', {
  autoConnect: false
});

// Helper hook for socket connection management
export const useSocket = () => {
  const connect = () => {
    if (!socket.connected) {
      socket.connect();
    }
  };

  const disconnect = () => {
    if (socket.connected) {
      socket.disconnect();
    }
  };

  return { socket, connect, disconnect };
};

export default socket;
