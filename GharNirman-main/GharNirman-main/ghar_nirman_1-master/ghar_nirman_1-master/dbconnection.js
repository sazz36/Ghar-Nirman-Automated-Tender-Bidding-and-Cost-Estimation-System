import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/tender_evaluation";

const dbConnect = async () => {
  try {
    await mongoose.connect(MONGO_URI, {
      connectTimeoutMS: 10000, // 10s timeout for initial connection
      serverSelectionTimeoutMS: 10000, // 10s timeout for server selection
    });
    console.log("✅ MongoDB Connected Successfully...");
    return true;
  } catch (error) {
    console.error("❌ MongoDB Connection Error:", error.message);
    console.log("\n⚠️  Server will start without database connection. Some features may not work.");
    console.log("\n📝 To fix this:");
    console.log("   1. Install MongoDB: https://www.mongodb.com/try/download/community");
    console.log("   2. Start MongoDB service: mongod (or use MongoDB as a service)");
    console.log("   3. Or use MongoDB Atlas (cloud): Set MONGO_URI in .env file");
    console.log("   4. Example .env: MONGO_URI=mongodb://localhost:27017/tender_evaluation\n");
    // Don't exit process, just log the error
    return false;
  }
};

export default dbConnect;
