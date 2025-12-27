require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const socketio = require('socket.io');
const connectDB = require('./config/db');

const app = express();
const server = http.createServer(app);
const io = socketio(server, {
  cors: {
    origin: process.env.FRONTEND_URL || '*',
    methods: ['GET', 'POST']
  }
});

// Connect to database
connectDB();

// Middleware
app.use(cors());
app.use(express.json());

// Attach io to app for use in routes
app.set('io', io);

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/kudos', require('./routes/kudos'));
app.use('/api/pulse', require('./routes/pulse'));
app.use('/api/pulse/schedules', require('./routes/pulseSchedule')); // Fixed: /schedules not /schedule
app.use('/api/qna', require('./routes/qna'));
app.use('/api/users', require('./routes/users'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/moderate', require('./routes/moderate'));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Socket service loader
require('./services/socket')(io);

// Initialize pulse scheduler
require('./services/scheduler')(io);

// Error handler middleware (must be last)
const errorHandler = require('./middleware/errorHandler');
app.use(errorHandler);

// Ensure database indexes exist
const Pulse = require('./models/Pulse');
Pulse.collection.createIndex({ team: 1, createdAt: -1 });
Pulse.collection.createIndex({ companyId: 1, createdAt: -1 });
Pulse.collection.createIndex({ hashedUserId: 1 });

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log('Database indexes created/verified');
});

