import db from '../config/db.js';
import bcrypt from 'bcryptjs';

let inMemoryUsers = [];

export const User = {
  async findOne(query = {}) {
    if (query.email) {
      try {
        const snapshot = await db.collection('users').where('email', '==', query.email).get();
        if (!snapshot.empty) {
          const doc = snapshot.docs[0];
          return { id: doc.id, _id: doc.id, ...doc.data() };
        }
      } catch (err) {
        console.warn('[FIRESTORE WARN] User.findOne fallback:', err.message);
      }
      return inMemoryUsers.find(u => u.email === query.email) || null;
    }
    return null;
  },

  async findById(id) {
    if (!id) return null;
    try {
      const doc = await db.collection('users').doc(id).get();
      if (doc.exists) {
        return { id: doc.id, _id: doc.id, ...doc.data() };
      }
    } catch (err) {
      console.warn('[FIRESTORE WARN] User.findById fallback:', err.message);
    }
    return inMemoryUsers.find(u => String(u.id || u._id) === String(id)) || null;
  },

  async find(query = {}) {
    try {
      const snapshot = await db.collection('users').get();
      let users = snapshot.docs.map(doc => ({ id: doc.id, _id: doc.id, ...doc.data() }));
      if (query.role) {
        if (Array.isArray(query.role)) {
          users = users.filter(u => query.role.includes(u.role));
        } else if (query.role !== 'all') {
          users = users.filter(u => u.role === query.role);
        }
      }
      return users;
    } catch (err) {
      console.warn('[FIRESTORE WARN] User.find fallback:', err.message);
      let list = [...inMemoryUsers];
      if (query.role) {
        if (Array.isArray(query.role)) {
          list = list.filter(u => query.role.includes(u.role));
        } else if (query.role !== 'all') {
          list = list.filter(u => u.role === query.role);
        }
      }
      return list;
    }
  },

  async countDocuments(query = {}) {
    const list = await this.find(query);
    return list.length;
  },

  async create(userData) {
    let hashedPassword = userData.password || '';
    if (userData.password) {
      const salt = await bcrypt.genSalt(10);
      hashedPassword = await bcrypt.hash(userData.password, salt);
    }
    const id = 'user_' + Date.now();
    const newUser = {
      id,
      _id: id,
      name: userData.name || '',
      email: userData.email || '',
      password: hashedPassword,
      role: userData.role || 'donor',
      organization: userData.organization || '',
      address: userData.address || '',
      isActive: true,
      isSuspended: false,
      ngoVerificationStatus: userData.ngoVerificationStatus || 'unverified',
      createdAt: new Date().toISOString()
    };
    try {
      await db.collection('users').doc(id).set(newUser);
    } catch (err) {
      console.warn('[FIRESTORE WARN] Storing user in fallback memory:', err.message);
    }
    inMemoryUsers.unshift(newUser);
    return newUser;
  },

  async matchPassword(enteredPassword, hashedPassword) {
    if (!enteredPassword || !hashedPassword) return false;
    return await bcrypt.compare(enteredPassword, hashedPassword);
  },

  async findByIdAndUpdate(id, updateData) {
    try {
      await db.collection('users').doc(id).update(updateData);
    } catch (err) {}
    const idx = inMemoryUsers.findIndex(u => String(u.id || u._id) === String(id));
    if (idx !== -1) {
      inMemoryUsers[idx] = { ...inMemoryUsers[idx], ...updateData };
      return inMemoryUsers[idx];
    }
    return this.findById(id);
  }
};

export default User;
