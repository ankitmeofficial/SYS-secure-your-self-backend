import mongoose from 'mongoose';

const requestLogSchema = new mongoose.Schema({
  websiteId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Website',
    required: false, // TODO: Make required once tracking integration is complete
    index: true
  },
  ip: {
    type: String,
    required: true,
    index: true
  },
  route: {
    type: String,
    required: true
  },
  method: {
    type: String,
    required: true
  },
  userAgent: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
requestLogSchema.index({ websiteId: 1 }); // For ML analysis grouping
requestLogSchema.index({ websiteId: 1, ip: 1 }); // For per-website, per-IP queries
requestLogSchema.index({ websiteId: 1, ip: 1, createdAt: -1 }); // For DDoS detection
requestLogSchema.index({ websiteId: 1, createdAt: -1 }); // For time-based queries (analytics)
requestLogSchema.index({ websiteId: 1, route: 1, createdAt: -1 }); // For top routes analytics
requestLogSchema.index({ createdAt: 1 }); // For ML time window queries

const RequestLog = mongoose.model('RequestLog', requestLogSchema);

export default RequestLog;

