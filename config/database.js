import mongoose from 'mongoose';
import dotenv from 'dotenv';

// Ensure environment variables are loaded
dotenv.config();

/**
 * Connects to MongoDB Atlas using the URI specified in environment variables.
 * Exits the process if the connection fails.
 */
export const connectDB = async () => {
  try {
    // Attempt connection with the requested options
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    
    // Log success message with the host
    console.log(`MongoDB Atlas Connected: ${conn.connection.host}`);
  } catch (error) {
    // Log the error and immediately exit the process
    console.error(`Error connecting to MongoDB: ${error.message}`);
    process.exit(1);
  }
};
