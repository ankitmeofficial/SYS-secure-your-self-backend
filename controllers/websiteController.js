import Website from '../models/Website.js';
import RequestLog from '../models/RequestLog.js';
import BlockedIP from '../models/BlockedIP.js';
import { generateWebsiteKey } from '../utils/generateWebsiteKey.js';

/**
 * Create a new website for the logged-in user
 */
export const createWebsite = async (req, res) => {
  try {
    const { name, url, mode } = req.body;
    const userId = req.user._id;

    // Validation
    if (!name || !url || !mode) {
      return res.status(400).json({
        success: false,
        message: 'Name, URL, and mode are required'
      });
    }

    // Validate mode
    if (!['live', 'localhost'].includes(mode)) {
      return res.status(400).json({
        success: false,
        message: 'Mode must be either "live" or "localhost"'
      });
    }

    // Validate URL format (basic validation)
    try {
      new URL(url);
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: 'Invalid URL format'
      });
    }

    // Generate unique websiteKey
    let websiteKey;
    let isUnique = false;
    let attempts = 0;
    const maxAttempts = 10;

    while (!isUnique && attempts < maxAttempts) {
      websiteKey = generateWebsiteKey();
      const existing = await Website.findOne({ websiteKey });
      if (!existing) {
        isUnique = true;
      }
      attempts++;
    }

    if (!isUnique) {
      return res.status(500).json({
        success: false,
        message: 'Failed to generate unique website key. Please try again.'
      });
    }

    // Create website with default DDoS threshold settings
    const website = await Website.create({
      userId,
      name: name.trim(),
      url: url.trim(),
      mode,
      websiteKey,
      ddosThreshold: 20, // Default: 20 requests
      ddosWindowSeconds: 20 // Default: 20 seconds
    });

    res.status(201).json({
      success: true,
      message: 'Website added successfully',
      website: {
        id: website._id,
        name: website.name,
        url: website.url,
        mode: website.mode,
        websiteKey: website.websiteKey,
        createdAt: website.createdAt,
        ddosThreshold: website.ddosThreshold || 20,
        ddosWindowSeconds: website.ddosWindowSeconds || 20
      }
    });
  } catch (error) {
    console.error('Error creating website:', error.message);
    
    // Handle duplicate key error
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Website key already exists. Please try again.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error creating website',
      error: error.message
    });
  }
};

/**
 * Get all websites for the logged-in user
 */
export const getMyWebsites = async (req, res) => {
  try {
    const userId = req.user._id;

    const websites = await Website.find({ userId })
      .sort({ createdAt: -1 })
      .select('name url mode websiteKey createdAt ddosThreshold ddosWindowSeconds')
      .lean();

    res.json({
      success: true,
      count: websites.length,
      websites: websites.map(website => ({
        id: website._id,
        name: website.name,
        url: website.url,
        mode: website.mode,
        websiteKey: website.websiteKey,
        createdAt: website.createdAt,
        ddosThreshold: website.ddosThreshold || 20,
        ddosWindowSeconds: website.ddosWindowSeconds || 20
      }))
    });
  } catch (error) {
    console.error('Error fetching websites:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error fetching websites',
      error: error.message
    });
  }
};

/**
 * Test integration status for a website
 * Checks if the website has sent any tracking requests in the last 10 minutes
 */
export const testIntegration = async (req, res) => {
  try {
    const { websiteId } = req.params;
    const userId = req.user._id;

    // Validate websiteId
    if (!websiteId) {
      return res.status(400).json({
        success: false,
        message: 'Website ID is required'
      });
    }

    // Find website and verify ownership
    const website = await Website.findOne({ _id: websiteId, userId });

    if (!website) {
      return res.status(404).json({
        success: false,
        message: 'Website not found or you do not have permission to access it'
      });
    }

    // Check for recent request logs (within last 10 minutes)
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const recentLog = await RequestLog.findOne({
      websiteId: website._id,
      createdAt: { $gte: tenMinutesAgo }
    })
      .sort({ createdAt: -1 })
      .lean();

    const status = recentLog ? 'connected' : 'not_connected';

    res.json({
      success: true,
      status,
      website: {
        id: website._id.toString(),
        name: website.name,
        websiteKey: website.websiteKey,
        mode: website.mode
      },
      lastSeen: recentLog ? recentLog.createdAt : null
    });
  } catch (error) {
    console.error('Error testing integration:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error testing integration',
      error: error.message
    });
  }
};

/**
 * Update DDoS threshold settings for a website
 */
export const updateDDoSThreshold = async (req, res) => {
  try {
    const { id } = req.params;
    const { ddosThreshold, ddosWindowSeconds } = req.body;
    const userId = req.user._id;

    // Validate and convert inputs
    let validatedThreshold = ddosThreshold;
    let validatedWindow = ddosWindowSeconds;

    if (ddosThreshold !== undefined && ddosThreshold !== null) {
      // Convert string to number if needed
      validatedThreshold = typeof ddosThreshold === 'string' ? parseInt(ddosThreshold, 10) : ddosThreshold;
      
      if (isNaN(validatedThreshold) || typeof validatedThreshold !== 'number' || validatedThreshold < 1 || validatedThreshold > 1000) {
        return res.status(400).json({
          success: false,
          message: 'DDoS threshold must be a number between 1 and 1000'
        });
      }
    }

    if (ddosWindowSeconds !== undefined && ddosWindowSeconds !== null) {
      // Convert string to number if needed
      validatedWindow = typeof ddosWindowSeconds === 'string' ? parseInt(ddosWindowSeconds, 10) : ddosWindowSeconds;
      
      if (isNaN(validatedWindow) || typeof validatedWindow !== 'number' || validatedWindow < 1 || validatedWindow > 300) {
        return res.status(400).json({
          success: false,
          message: 'DDoS window must be a number between 1 and 300 seconds'
        });
      }
    }

    // Find website and verify ownership
    const website = await Website.findOne({ _id: id, userId });

    if (!website) {
      return res.status(404).json({
        success: false,
        message: 'Website not found or you do not have permission to update it'
      });
    }

    // Update threshold settings
    const updateData = {};
    if (validatedThreshold !== undefined && validatedThreshold !== null) {
      updateData.ddosThreshold = validatedThreshold;
    }
    if (validatedWindow !== undefined && validatedWindow !== null) {
      updateData.ddosWindowSeconds = validatedWindow;
    }

    // Ensure at least one field is being updated
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one threshold setting must be provided'
      });
    }

    const updatedWebsite = await Website.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    ).select('name url mode websiteKey ddosThreshold ddosWindowSeconds');

    res.json({
      success: true,
      message: 'DDoS threshold settings updated successfully',
      website: {
        id: updatedWebsite._id,
        name: updatedWebsite.name,
        ddosThreshold: updatedWebsite.ddosThreshold,
        ddosWindowSeconds: updatedWebsite.ddosWindowSeconds
      }
    });
  } catch (error) {
    console.error('Error updating DDoS threshold:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error updating DDoS threshold',
      error: error.message
    });
  }
};

/**
 * Delete a website and all associated data
 */
export const deleteWebsite = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    // Find website and verify ownership
    const website = await Website.findOne({ _id: id, userId });

    if (!website) {
      return res.status(404).json({
        success: false,
        message: 'Website not found or you do not have permission to delete it'
      });
    }

    const websiteId = website._id;

    // Delete all associated request logs
    const logsDeleted = await RequestLog.deleteMany({ websiteId });
    console.log(`Deleted ${logsDeleted.deletedCount} request logs for website ${websiteId}`);

    // Delete all associated blocked IPs
    const blockedIPsDeleted = await BlockedIP.deleteMany({ websiteId });
    console.log(`Deleted ${blockedIPsDeleted.deletedCount} blocked IPs for website ${websiteId}`);

    // Delete the website
    await Website.deleteOne({ _id: websiteId });

    res.json({
      success: true,
      message: 'Website deleted successfully',
      deleted: {
        website: true,
        requestLogs: logsDeleted.deletedCount,
        blockedIPs: blockedIPsDeleted.deletedCount
      }
    });
  } catch (error) {
    console.error('Error deleting website:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error deleting website',
      error: error.message
    });
  }
};

