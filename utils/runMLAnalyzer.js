import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { fileURLToPath } from 'url';

const execAsync = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Run ML anomaly detection Python script
 * @returns {Promise<{success: boolean, output?: string, error?: string}>}
 */
export const runML = async () => {
  try {
    // Get the path to the Python script
    const scriptPath = path.join(__dirname, '..', 'analysis', 'detect_anomalies.py');
    
    // Determine Python command (try python3 first, fallback to python)
    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    
    // Execute Python script
    const { stdout, stderr } = await execAsync(`${pythonCmd} "${scriptPath}"`, {
      cwd: path.join(__dirname, '..', '..'),
      env: {
        ...process.env,
        // Pass MongoDB URI to Python script
        MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/traffic-monitor'
      },
      maxBuffer: 10 * 1024 * 1024 // 10MB buffer
    });
    
    if (stderr && !stderr.includes('[ML]')) {
      console.error('[ML Runner] Python stderr:', stderr);
    }
    
    if (stdout) {
      console.log('[ML Runner] Python output:');
      console.log(stdout);
    }
    
    return {
      success: true,
      output: stdout,
      error: stderr || null
    };
  } catch (error) {
    console.error('[ML Runner] Error running ML analyzer:', error.message);
    
    // Check if Python is installed
    if (error.message.includes('python3') || error.message.includes('python')) {
      console.error('[ML Runner] Python may not be installed or not in PATH');
      console.error('[ML Runner] Please install Python 3 and required packages:');
      console.error('[ML Runner]   pip install pymongo pandas numpy scikit-learn');
    }
    
    return {
      success: false,
      error: error.message
    };
  }
};

