import BlockedIP from '../models/BlockedIP.js';

/**
 * Sync ML-detected blocks and ensure no duplicates
 * Reads BlockedIP entries added by ML and provides summary
 */
export const syncMLBlocks = async () => {
  try {
    // Find all ML-detected blocks
    const mlBlocks = await BlockedIP.find({
      reason: 'ML anomaly detection'
    })
      .populate('websiteId', 'name url')
      .lean();
    
    // Group by websiteId and IP to check for duplicates
    const blockMap = new Map();
    const duplicates = [];
    
    mlBlocks.forEach(block => {
      // Handle both populated and non-populated websiteId
      const websiteId = block.websiteId?._id?.toString() || block.websiteId?.toString() || 'unknown';
      const key = `${websiteId}_${block.ip}`;
      if (blockMap.has(key)) {
        duplicates.push(block);
      } else {
        blockMap.set(key, block);
      }
    });
    
    // Remove duplicates if any
    if (duplicates.length > 0) {
      console.log(`[ML Sync] Found ${duplicates.length} duplicate ML blocks, removing...`);
      for (const dup of duplicates) {
        await BlockedIP.deleteOne({ _id: dup._id });
      }
    }
    
    // Group by website for summary
    const byWebsite = new Map();
    mlBlocks.forEach(block => {
      const websiteId = block.websiteId?._id?.toString() || block.websiteId?.toString() || 'unknown';
      if (!byWebsite.has(websiteId)) {
        byWebsite.set(websiteId, {
          websiteName: block.websiteId?.name || 'Unknown',
          count: 0,
          ips: []
        });
      }
      const website = byWebsite.get(websiteId);
      website.count++;
      website.ips.push(block.ip);
    });
    
    // Print summary
    console.log('[ML Sync] ML Block Summary:');
    console.log(`[ML Sync] Total ML blocks: ${mlBlocks.length}`);
    console.log(`[ML Sync] Unique websites with ML blocks: ${byWebsite.size}`);
    
    byWebsite.forEach((data, websiteId) => {
      console.log(`[ML Sync]   - ${data.websiteName}: ${data.count} blocked IPs`);
    });
    
    return {
      success: true,
      totalBlocks: mlBlocks.length,
      uniqueWebsites: byWebsite.size,
      duplicatesRemoved: duplicates.length
    };
  } catch (error) {
    console.error('[ML Sync] Error syncing ML blocks:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
};

