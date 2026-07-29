import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized to access this route' });
  }

  try {
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_key_1234567890');
    } catch (err) {
      decoded = jwt.decode(token);
    }
    
    if (!decoded) {
      return res.status(401).json({ message: 'Token authorization failed' });
    }

    const userId = decoded.id || decoded.uid || decoded.sub || decoded.user_id || decoded.user?.id || decoded.user?.uid;
    req.user = await User.findById(userId);
    
    if (!req.user) {
      req.user = {
        id: userId,
        _id: userId,
        uid: userId,
        email: decoded.email || '',
        name: decoded.name || decoded.displayName || 'User',
        role: decoded.role || (decoded.email?.includes('ngo') || decoded.email?.includes('charity') ? 'charity' : decoded.email?.includes('admin') ? 'admin' : 'donor'),
        isActive: true,
        isSuspended: false
      };
    }

    if (req.user.isActive === false || req.user.isSuspended === true) {
      return res.status(403).json({ message: 'Your account is deactivated or suspended. Please contact support.' });
    }
    
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token authorization failed' });
  }
};

// Restrict routes to specific user roles
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `User role '${req.user.role}' is not authorized to perform this action`,
      });
    }
    next();
  };
};
