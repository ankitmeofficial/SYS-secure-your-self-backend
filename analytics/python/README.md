# Python Analytics Module

This directory contains Python scripts for advanced anomaly detection and traffic analysis.

## Current Status

This is a **placeholder/stub** implementation. The scripts provide the structure for future ML-based anomaly detection but do not yet implement full machine learning algorithms.

## Files

- `analyze_logs.py` - Main analysis script with placeholder functions

## Future Enhancements

### Planned ML Integration

1. **Anomaly Detection**
   - Use `scikit-learn`'s `IsolationForest` for unsupervised anomaly detection
   - Implement statistical methods (Z-score, IQR) for threshold-based detection
   - Add time series analysis for pattern recognition

2. **Feature Engineering**
   - Request rate patterns
   - IP geolocation analysis
   - User agent patterns
   - Route access patterns

3. **Real-time Analysis**
   - Stream processing integration
   - Real-time scoring
   - Backend API integration

## Usage

### Current (Placeholder)

```python
from analyze_logs import load_logs_from_json, detect_anomalies

# Load logs
logs = load_logs_from_json('logs.json')

# Detect anomalies (currently returns empty, TODO: implement)
anomalies = detect_anomalies(logs)
```

### Future (After ML Implementation)

```python
from analyze_logs import detect_anomalies
from sklearn.ensemble import IsolationForest

# The detect_anomalies function will use IsolationForest
# to identify suspicious traffic patterns
anomalies = detect_anomalies(request_counts)
```

## Dependencies (Future)

When implementing ML features, install:

```bash
pip install scikit-learn numpy pandas
```

## Integration with Backend

In the future, this Python module can be called from the Node.js backend using:
- Child process execution
- REST API wrapper
- Message queue (Redis/RabbitMQ)

## Example Integration Flow

1. Backend exports recent logs to JSON
2. Python script analyzes logs using ML models
3. Results are returned to backend
4. Backend updates dashboard with anomaly alerts

