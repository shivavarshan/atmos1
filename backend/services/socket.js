// Centralize socket handlers
module.exports = function(io) {
  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Join room
    socket.on('join_room', ({ room }) => {
      socket.join(room);
      console.log(`Socket ${socket.id} joined room: ${room}`);
    });

    // Leave room
    socket.on('leave_room', ({ room }) => {
      socket.leave(room);
      console.log(`Socket ${socket.id} left room: ${room}`);
    });

    // Kudos submitted via REST; but can also be submitted via socket
    socket.on('submit_kudos', (payload) => {
      // Optional: server-side validation
      // For now, we rely on REST API for persistence
      // This can be used for real-time preview or validation
      io.to(`company-${payload.companyId}`).emit('new_kudos', payload);
    });

    // Question submitted (also handled via REST, but socket can be used for real-time)
    socket.on('submit_question', (q) => {
      // Persist via REST API, but broadcast via socket
      io.to(`all-hands-${q.companyId}`).emit('question_submitted', q);
    });

    // Upvote question
    socket.on('upvote_question', ({ companyId, questionId, upvotes }) => {
      io.to(`all-hands-${companyId}`).emit('question_upvoted', { questionId, upvotes });
    });

    // Listen for kudos/question updates and deletions (broadcasted from REST routes)
    // These are handled in the routes themselves, but socket can also emit directly

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id);
    });
  });
};

