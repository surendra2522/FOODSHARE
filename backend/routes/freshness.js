import express from 'express';
import { processFreshnessAnalysis } from '../services/freshnessAiService.js';

const router = express.Router();

// @desc    Analyze food image with 4-step Vision AI pipeline
// @route   POST /api/freshness/analyze
// @access  Public / Private
router.post('/analyze', async (req, res) => {
  try {
    const { imageBase64, filename, mimeType } = req.body || {};

    if (!imageBase64 && (!req.files || !req.files.image)) {
      console.warn('[Freshness] Rejecting request: No image payload provided.');
      return res.status(400).json({
        success: false,
        error: 'No image file received',
        message: 'No image payload was received by the backend server.'
      });
    }

    let buffer = null;
    if (imageBase64) {
      let cleanBase64 = typeof imageBase64 === 'string' ? imageBase64 : '';
      if (cleanBase64.includes(';base64,')) {
        cleanBase64 = cleanBase64.split(';base64,').pop();
      }
      cleanBase64 = cleanBase64.replace(/\s/g, '');
      buffer = Buffer.from(cleanBase64, 'base64');
    } else if (req.files && req.files.image) {
      buffer = req.files.image.data;
    }

    if (!buffer || buffer.length === 0) {
      console.warn('[Freshness] Rejecting request: Empty image buffer.');
      return res.status(400).json({
        success: false,
        error: 'Empty image buffer',
        message: 'The received image buffer was empty or invalid.'
      });
    }

    const fname = filename || req.body?.name || 'food_sample.jpg';
    const mtype = mimeType || req.body?.type || 'image/jpeg';

    const result = await processFreshnessAnalysis(buffer, fname, mtype);
    return res.json(result);
  } catch (error) {
    console.error('[Freshness] Error processing freshness analysis:', error);
    return res.status(400).json({
      success: false,
      error: error.message || 'Analysis Error',
      message: error.message || 'Freshness analysis unavailable. Please try again.'
    });
  }
});

export default router;
