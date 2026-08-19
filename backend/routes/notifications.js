import express from 'express';
import db from '../config/db.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Helper to extract clean user ID
const getUserId = (user) => String(user?.id || user?._id || user?.uid || '');

// @desc    Get all notifications for authenticated user
// @route   GET /api/notifications
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const userId = getUserId(req.user);
    const userRole = req.user.role;

    const snapshot = await db.collection('notifications').get();
    const list = snapshot.docs
      .map(doc => {
        const data = doc.data();
        const readBy = Array.isArray(data.readBy) ? data.readBy : [];
        const isRead = !!(data.isRead || data.read || readBy.includes(userId));
        return {
          id: doc.id,
          _id: doc.id,
          ...data,
          isRead,
          read: isRead,
        };
      })
      .filter(n => {
        const nUserId = String(n.userId || '');
        if (nUserId === userId) return true;
        if (nUserId === 'all') return true;
        if (nUserId === 'ngo' && (userRole === 'charity' || userRole === 'ngo')) return true;
        if (nUserId === 'donor' && userRole === 'donor') return true;
        if (nUserId === 'admin' && userRole === 'admin') return true;
        return false;
      })
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    return res.json({ success: true, notifications: list });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch notifications' });
  }
});

// @desc    Mark all notifications as read for logged-in user
// @route   PATCH /api/notifications/read-all
// @access  Private
router.patch('/read-all', protect, async (req, res) => {
  console.log('Incoming request: PATCH /api/notifications/read-all');
  try {
    const userId = getUserId(req.user);
    const userRole = req.user?.role || 'donor';

    console.log('Authenticated user:', { userId, userRole });

    if (!userId) {
      return res.status(401).json({ success: false, message: 'User authorization required' });
    }

    const snapshot = await db.collection('notifications').get();
    const batch = db.batch();
    let count = 0;

    snapshot.docs.forEach(docSnap => {
      const data = docSnap.data();
      const nUserId = String(data.userId || '');
      const isForUser = !data.userId || 
                        nUserId === userId || 
                        nUserId === 'all' || 
                        (nUserId === 'ngo' && (userRole === 'charity' || userRole === 'ngo')) ||
                        (nUserId === 'donor' && userRole === 'donor') ||
                        (nUserId === 'admin' && userRole === 'admin');

      const readBy = Array.isArray(data.readBy) ? data.readBy.map(String) : [];
      const alreadyRead = !!(data.isRead || data.read || readBy.includes(userId));

      if (isForUser && !alreadyRead) {
        const nowIso = new Date().toISOString();
        const updatedReadBy = Array.from(new Set([...readBy, userId]));
        batch.update(docSnap.ref, {
          isRead: true,
          read: true,
          readAt: nowIso,
          updatedAt: nowIso,
          readBy: updatedReadBy
        });
        count++;
      }
    });

    console.log('Firestore update count:', count);

    if (count > 0) {
      await batch.commit();
      console.log('Batch commit result: SUCCESS');
    } else {
      console.log('Batch commit result: NO_UNREAD_DOCS');
    }

    return res.json({
      success: true,
      message: 'All notifications marked as read',
      count
    });
  } catch (error) {
    console.error('Error marking all notifications read:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to mark notifications as read. Please try again.'
    });
  }
});

// @desc    Mark single notification as read for logged-in user
// @route   PATCH /api/notifications/:id/read
// @access  Private
router.patch('/:id/read', protect, async (req, res) => {
  try {
    const userId = getUserId(req.user);
    const docRef = db.collection('notifications').doc(req.params.id);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    const data = docSnap.data();
    const readBy = Array.isArray(data.readBy) ? data.readBy : [];
    const nowIso = new Date().toISOString();

    await docRef.update({
      isRead: true,
      read: true,
      readAt: nowIso,
      updatedAt: nowIso,
      readBy: Array.from(new Set([...readBy, userId]))
    });

    return res.json({ success: true, message: 'Notification marked as read' });
  } catch (error) {
    console.error('Error marking notification read:', error);
    return res.status(500).json({ success: false, message: 'Unable to mark notifications as read.' });
  }
});

// @desc    Delete single notification document
// @route   DELETE /api/notifications/:id
// @access  Private
router.delete('/:id', protect, async (req, res) => {
  try {
    const docRef = db.collection('notifications').doc(req.params.id);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    await docRef.delete();
    return res.json({ success: true, message: 'Notification deleted successfully' });
  } catch (error) {
    console.error('Error deleting notification:', error);
    return res.status(500).json({ success: false, message: 'Unable to delete notification.' });
  }
});

export default router;
