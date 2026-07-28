import db from '../config/db.js';

export const Notification = {
  async find(query = {}) {
    let collectionRef = db.collection('notifications');
    if (query.userId) {
      const snapshot = await collectionRef.where('userId', '==', query.userId).get();
      return snapshot.docs.map(doc => ({ id: doc.id, _id: doc.id, ...doc.data() }));
    }
    const snapshot = await collectionRef.get();
    return snapshot.docs.map(doc => ({ id: doc.id, _id: doc.id, ...doc.data() }));
  },

  async create(data) {
    const newNotif = {
      ...data,
      read: false,
      createdAt: new Date().toISOString()
    };
    const docRef = await db.collection('notifications').add(newNotif);
    return { id: docRef.id, _id: docRef.id, ...newNotif };
  }
};

export default Notification;
