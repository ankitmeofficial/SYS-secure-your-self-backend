import mongoose from 'mongoose';
import dotenv from 'dotenv';
import RequestLog from '../models/RequestLog.js';
import connectDB from '../config/db.js';

dotenv.config();

// Sample IP addresses for testing
const SAMPLE_IPS = [
  '192.168.1.100',
  '192.168.1.101',
  '192.168.1.102',
  '10.0.0.50',
  '10.0.0.51',
  '172.16.0.10',
  '172.16.0.11',
  '203.0.113.1',
  '203.0.113.2',
  '198.51.100.1',
];

// Sample routes
const SAMPLE_ROUTES = [
  '/api/test/ping',
  '/api/health',
  '/api/logs/recent',
  '/api/analytics/summary',
  '/dashboard',
  '/api/ips/blocked',
  '/',
];

// Sample methods
const METHODS = ['GET', 'POST', 'GET', 'GET', 'GET', 'GET', 'GET']; // Mostly GET

// Sample user agents
const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36',
  'curl/7.68.0',
  'PostmanRuntime/7.28.4',
];

const getRandomElement = (array) => array[Math.floor(Math.random() * array.length)];

const generateRandomDate = (startMinutesAgo, endMinutesAgo) => {
  const now = Date.now();
  const start = now - (startMinutesAgo * 60 * 1000);
  const end = now - (endMinutesAgo * 60 * 1000);
  return new Date(start + Math.random() * (end - start));
};

const seedLogs = async () => {
  try {
    console.log('Connecting to MongoDB...');
    await connectDB();
    
    console.log('Generating dummy request logs...');
    const logs = [];
    const now = Date.now();
    const startTime = now - (60 * 60 * 1000); // 60 minutes ago
    const endTime = now;
    
    // Generate logs for the past 60 minutes
    // Create more logs in recent time (last 10 minutes) to simulate active traffic
    const totalLogs = 5000; // Total number of logs to generate
    
    for (let i = 0; i < totalLogs; i++) {
      // Bias towards recent times (last 10 minutes get 40% of logs)
      let minutesAgo;
      if (Math.random() < 0.4) {
        // Last 10 minutes
        minutesAgo = Math.random() * 10;
      } else {
        // Past 10-60 minutes
        minutesAgo = 10 + Math.random() * 50;
      }
      
      const createdAt = new Date(now - (minutesAgo * 60 * 1000));
      
      logs.push({
        ip: getRandomElement(SAMPLE_IPS),
        route: getRandomElement(SAMPLE_ROUTES),
        method: getRandomElement(METHODS),
        userAgent: getRandomElement(USER_AGENTS),
        createdAt,
      });
    }
    
    console.log(`Inserting ${logs.length} logs into database...`);
    await RequestLog.insertMany(logs);
    
    console.log('✅ Successfully seeded request logs!');
    console.log(`   - Total logs created: ${logs.length}`);
    console.log(`   - Time range: Last 60 minutes`);
    console.log(`   - Unique IPs: ${SAMPLE_IPS.length}`);
    
    // Show some statistics
    const recentLogs = await RequestLog.countDocuments({
      createdAt: { $gte: new Date(now - 10 * 60 * 1000) }
    });
    console.log(`   - Logs in last 10 minutes: ${recentLogs}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding logs:', error);
    process.exit(1);
  }
};

// Run if called directly
seedLogs();

export default seedLogs;

