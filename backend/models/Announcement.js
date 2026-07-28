import db from '../config/db.js';

export const Announcement = {
  async find(query = {}) {
    const snapshot = await db.collection('announcements').get();
    return snapshot.docs.map(doc => ({ id: doc.id, _id: doc.id, ...doc.data() }));
  },

  async create(data) {
    const newDoc = {
      ...data,
      createdAt: new Date().toISOString()
    };
    const docRef = await db.collection('announcements').add(newDoc);
    return { id: docRef.id, _id: docRef.id, ...newDoc };
  }
};

export default Announcement;
