import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import mongoose from 'mongoose';

// Local Imports
import { connectDB } from './config/database.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import leadRoutes from './routes/leadRoutes.js';

// Load environment variables early
dotenv.config();

// ==========================================
// ENVIRONMENT VALIDATION
// ==========================================
const checkRequiredEnvVars = () => {
  const required = ['MONGODB_URI', 'JWT_SECRET', 'PORT'];
  const missing = required.filter((req) => !process.env[req]);
  if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
};
checkRequiredEnvVars();

// Create the Express application instance
const app = express();

// ==========================================
// 1. SECURITY & LOGGING MIDDLEWARES
// ==========================================

// Helmet sets various HTTP headers for basic security enhancements
app.use(helmet());

// Morgan logs incoming HTTP requests
if (process.env.NODE_ENV === 'production') {
  app.use(morgan('combined'));
} else {
  app.use(morgan('dev'));
}

// Enable CORS with allowed origins
const allowedOrigins = [process.env.FRONTEND_URL, 'https://your-app.vercel.app'];
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));

// Rate Limiting
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests, please try again later.'
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many auth attempts.'
});

app.use('/api/', generalLimiter);
app.use('/api/auth/', authLimiter);

// ==========================================
// 2. BODY PARSER & SANITIZATION MIDDLEWARES
// ==========================================

// Parse incoming JSON requests and limit payload size to 10kb (prevent DOS)
app.use(express.json({ limit: '10kb' }));
// Parse urlencoded bodies (e.g. form submissions)
app.use(express.urlencoded({ extended: true }));

// MongoDB Injection Protection (sanitizes req.body, req.query, req.params)
app.use(mongoSanitize());

// ==========================================
// 3. API ROUTES
// ==========================================

// Basic health check route for load balancers or uptime monitoring
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date()
  });
});

// Register feature routes
app.use('/api/auth', authRoutes);
app.use('/api/leads', leadRoutes);

// ==========================================
// 4. ERROR HANDLING
// ==========================================

// The global error handler must be registered LAST, after all routes and standard middleware
app.use(errorHandler);

// ==========================================
// 5. DATABASE CONNECTION & SERVER START
// ==========================================

const PORT = process.env.PORT || 5000;
const MODE = process.env.NODE_ENV || 'development';

let server;

// Connect to MongoDB Atlas first, then start the server
connectDB().then(() => {
  server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT} in ${MODE} mode`);
  });
});

// ==========================================
// 6. GRACEFUL SHUTDOWN
// ==========================================

const gracefulShutdown = () => {
  console.log('Server shutting down gracefully');
  if (server) {
    server.close(async () => {
      console.log('HTTP server closed.');
      try {
        await mongoose.connection.close();
        console.log('MongoDB connection closed.');
        process.exit(0);
      } catch (err) {
        console.error('Error closing MongoDB connection:', err);
        process.exit(1);
      }
    });
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);
