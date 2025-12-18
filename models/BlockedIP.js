import mongoose from 'mongoose';

const blockedIPSchema = new mongoose.Schema({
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
  reason: {
    type: String,
    required: true
  },
  blockedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Compound index for unique IP per website (not globally unique)
blockedIPSchema.index({ websiteId: 1, ip: 1 }, { unique: true });
blockedIPSchema.index({ websiteId: 1, blockedAt: -1 });

const BlockedIP = mongoose.model('BlockedIP', blockedIPSchema);

export default BlockedIP;

