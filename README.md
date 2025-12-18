# Traffic Monitor Backend

Backend API server for Website Traffic Monitor & DDoS Protection Dashboard with ML-based anomaly detection.

## Prerequisites

### Node.js Dependencies
All Node.js dependencies are automatically installed via `npm install`.

### Python Dependencies (Required for ML Anomaly Detection)

The ML anomaly detection system requires Python 3.7+ with the following packages:

```bash
pip install pymongo pandas numpy scikit-learn
```

Or using pip3:

```bash
pip3 install pymongo pandas numpy scikit-learn
```

**Note:** Make sure Python is in your system PATH. The ML system will automatically detect `python3` on Linux/Mac or `python` on Windows.

## Environment Variables

Create a `.env` file in the backend directory:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/traffic-monitor
JWT_SECRET=your-secret-key-here
```

## Installation

1. Install Node.js dependencies:
```bash
npm install
```

2. Install Python dependencies:
```bash
pip install pymongo pandas numpy scikit-learn
```

## Running the Server

### Development Mode (with auto-reload):
```bash
npm run dev
```

### Production Mode:
```bash
npm start
```

## ML Anomaly Detection System

The system includes an automated ML-based anomaly detection that:

- Runs every 2 minutes via cron job
- Analyzes request logs from the last 30 minutes
- Uses IsolationForest algorithm to detect suspicious IPs per website
- Automatically blocks detected suspicious IPs
- Processes each website independently (multi-tenant)

### ML Script Location
- Python script: `backend/analysis/detect_anomalies.py`
- Node.js runner: `backend/utils/runMLAnalyzer.js`
- Sync utility: `backend/utils/syncMLBlocks.js`

### Manual ML Execution

You can manually run the ML analysis:

```bash
python3 backend/analysis/detect_anomalies.py
```

Or on Windows:

```bash
python backend/analysis/detect_anomalies.py
```

## API Endpoints

- `GET /api/health` - Health check
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/websites` - Get user's websites
- `POST /api/websites` - Create website
- `GET /api/logs` - Get request logs
- `GET /api/ips/blocked` - Get blocked IPs
- `POST /api/ips/block` - Manually block an IP
- `GET /api/analytics/*` - Analytics endpoints
- `POST /api/track` - Track website visit (public endpoint)

## Project Structure

```
backend/
├── analysis/
│   └── detect_anomalies.py    # ML anomaly detection script
├── config/
│   └── db.js                   # MongoDB connection
├── controllers/
│   ├── trackingController.js   # Tracking logic
│   └── websiteController.js    # Website CRUD
├── middleware/
│   ├── blockIPMiddleware.js    # IP blocking middleware
│   ├── detectDDOSMiddleware.js # DDoS detection
│   ├── logRequestMiddleware.js # Request logging
│   └── verifyToken.js          # JWT verification
├── models/
│   ├── BlockedIP.js            # Blocked IP model
│   ├── RequestLog.js           # Request log model
│   ├── User.js                 # User model
│   └── Website.js              # Website model
├── routes/
│   ├── analytics.js            # Analytics routes
│   ├── auth.js                 # Authentication routes
│   ├── health.js               # Health check
│   ├── ips.js                  # IP management routes
│   ├── logs.js                 # Log routes
│   ├── trackingRoutes.js       # Tracking routes
│   └── websiteRoutes.js        # Website routes
├── utils/
│   ├── generateWebsiteKey.js   # Generate tracking keys
│   ├── ipUtils.js              # IP extraction utilities
│   ├── runMLAnalyzer.js        # ML script runner
│   ├── syncMLBlocks.js         # ML blocks sync
│   └── validateTrackPayload.js # Payload validation
└── server.js                   # Main server file
```

## Database Indexes

The RequestLog model includes optimized indexes for:
- ML analysis grouping by websiteId
- Per-website, per-IP queries
- DDoS detection (time-based)
- Time window queries for ML

## Troubleshooting

### ML Script Not Running

1. Verify Python is installed:
```bash
python3 --version
```

2. Verify Python packages are installed:
```bash
python3 -c "import pymongo, pandas, numpy, sklearn; print('All packages installed')"
```

3. Check MongoDB connection in `.env` file

4. Check server logs for ML runner errors

### MongoDB Connection Issues

- Verify MongoDB is running
- Check `MONGODB_URI` in `.env` file
- Ensure MongoDB is accessible from the server

