import os
import sys
from datetime import datetime, timedelta
from pymongo import MongoClient
from pymongo.errors import ConnectionFailure
from bson import ObjectId
import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
import json

# MongoDB connection 
MONGODB_URI = os.getenv('MONGODB_URI', 'mongodb://localhost:27017/traffic-monitor')
DB_NAME = MONGODB_URI.split('/')[-1].split('?')[0] if '/' in MONGODB_URI else 'traffic-monitor'

def connect_to_mongodb():
    """Connect to MongoDB and return database instance"""
    try:
        client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
        client.server_info()
        db = client[DB_NAME]
        print(f"[ML] Connected to MongoDB: {DB_NAME}")
        return db, client
    except ConnectionFailure as e:
        print(f"[ML] Error connecting to MongoDB: {e}")
        sys.exit(1)

def fetch_recent_logs(db, minutes=30):
    """
    Fetch RequestLog entries from the last N minutes
    Only fetch logs that have a websiteId (not null)
    """
    cutoff_time = datetime.utcnow() - timedelta(minutes=minutes)
    
    logs = list(db.requestlogs.find({
        'createdAt': { '$gte': cutoff_time },
        'websiteId': { '$ne': None, '$exists': True }
    }, {
        'websiteId': 1,
        'ip': 1,
        'createdAt': 1
    }))
    
    print(f"[ML] Fetched {len(logs)} request logs from last {minutes} minutes")
    return logs

def prepare_dataframe(logs):
    """
    Group logs by websiteId, ip, and minute
    Returns a dictionary: { websiteId: DataFrame }
    """
    if not logs:
        return {}
        
    df = pd.DataFrame(logs)
    df['createdAt'] = pd.to_datetime(df['createdAt'])
    df['minute'] = df['createdAt'].dt.floor('T')
    grouped = df.groupby(['websiteId', 'ip', 'minute']).size().reset_index(name='requestCount')
    websites_data = {}
    for website_id, group in grouped.groupby('websiteId'):

        website_id_str = str(website_id)
        website_df = group.copy()
        
        website_df['ip_encoded'] = website_df['ip'].apply(lambda x: hash(x) % 10000)
        

        min_time = website_df['minute'].min()
        website_df['minute_numeric'] = (website_df['minute'] - min_time).dt.total_seconds() / 60
        

        features_df = website_df[['ip_encoded', 'minute_numeric', 'requestCount']].copy()
        
        websites_data[website_id_str] = {
            'dataframe': features_df,
            'original': website_df[['ip', 'minute', 'requestCount']].copy(),
            'websiteId': website_id 
        }
    
    return websites_data

def detect_anomalies_per_website(website_id, data_dict, contamination=0.05):
    """
    Detect anomalies for a single website using IsolationForest
    
    Args:
        website_id: Website ID string
        data_dict: Dictionary with 'dataframe' and 'original' keys
        contamination: Expected proportion of outliers (default 0.05 = 5%)
    
    Returns:
        List of suspicious IPs for this website
    """
    features_df = data_dict['dataframe']
    original_df = data_dict['original']
    
    # Skip if too few data points
    if len(features_df) < 5:
        print(f"[ML] Website {website_id}: Skipped (only {len(features_df)} data points, need at least 5)")
        return []
    

    X = features_df.values
    

    try:
        model = IsolationForest(
            contamination=contamination,
            random_state=42,
            n_estimators=100
        )
        predictions = model.fit_predict(X)
        
        
        anomaly_indices = np.where(predictions == -1)[0]
        
        if len(anomaly_indices) == 0:
            return []
        

        suspicious_ips = original_df.iloc[anomaly_indices]['ip'].unique().tolist()
        
        print(f"[ML] Website {website_id}: Detected {len(suspicious_ips)} suspicious IPs out of {len(original_df['ip'].unique())} unique IPs")
        
        return suspicious_ips
    
    except Exception as e:
        print(f"[ML] Website {website_id}: Error in ML detection - {e}")
        return []

def save_blocked_ips(db, website_id, suspicious_ips):
    """
    Save suspicious IPs to BlockedIP collection
    Uses upsert to avoid duplicates
    """
    blocked_count = 0
    

    if isinstance(website_id, str):
        try:
            website_id = ObjectId(website_id)
        except:
            print(f"[ML] Invalid websiteId format: {website_id}")
            return 0
    
    for ip in suspicious_ips:
        try:

            result = db.blockedips.update_one(
                {
                    'websiteId': website_id,
                    'ip': ip
                },
                {
                    '$setOnInsert': {
                        'websiteId': website_id,
                        'ip': ip,
                        'reason': 'ML anomaly detection',
                        'blockedAt': datetime.utcnow()
                    }
                },
                upsert=True
            )
            
            if result.upserted_id:
                blocked_count += 1
                print(f"[ML] Blocked IP {ip} for website {website_id}")
        
        except Exception as e:
            print(f"[ML] Error blocking IP {ip} for website {website_id}: {e}")
    
    return blocked_count

def main():
    """Main execution function"""
    print("=" * 60)
    print("[ML] Starting Multi-Tenant Anomaly Detection")
    print("=" * 60)
    
    db, client = connect_to_mongodb()
    
    try:
        logs = fetch_recent_logs(db, minutes=30)
        
        if not logs:
            print("[ML] No logs found in the last 30 minutes")
            return
        
        websites_data = prepare_dataframe(logs)
        
        if not websites_data:
            print("[ML] No valid website data to process")
            return
        
        print(f"[ML] Processing {len(websites_data)} websites")
        
        total_suspicious = 0
        processed_websites = 0
        
        for website_id_str, data_dict in websites_data.items():
            try:
                website_id_obj = data_dict.get('websiteId')
                if not website_id_obj:
                    try:
                        website_id_obj = ObjectId(website_id_str)
                    except:
                        print(f"[ML] Invalid websiteId: {website_id_str}, skipping")
                        continue
                

                suspicious_ips = detect_anomalies_per_website(website_id_str, data_dict)
                
                if suspicious_ips:

                    blocked_count = save_blocked_ips(db, website_id_obj, suspicious_ips)
                    total_suspicious += blocked_count
                    processed_websites += 1
                else:
                    processed_websites += 1
                    
            except Exception as e:
                print(f"[ML] Error processing website {website_id_str}: {e}")
                continue
        
        # Print summary
        print("=" * 60)
        print(f"[ML] ML processed websites: {processed_websites}")
        print(f"[ML] Suspicious IPs detected: {total_suspicious}")
        print("=" * 60)
        
    except Exception as e:
        print(f"[ML] Fatal error: {e}")
        import traceback
        traceback.print_exc()
    
    finally:
        client.close()
        print("[ML] MongoDB connection closed")

if __name__ == '__main__':
    main()

