import mongoose from 'mongoose';

const websiteSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  url: {
    type: String,
    required: true,
    trim: true
  },
  mode: {
    type: String,
    enum: ['live', 'localhost'],
    required: true
  },
  websiteKey: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  ddosThreshold: {
    type: Number,
    default: 20,
    min: 1,
    max: 1000
  },
  ddosWindowSeconds: {
    type: Number,
    default: 20,
    min: 1,
    max: 300
  }
}, {
  timestamps: true
});

// Index for efficient querying by userId
websiteSchema.index({ userId: 1, createdAt: -1 });

const Website = mongoose.model('Website', websiteSchema);

export default Website;

