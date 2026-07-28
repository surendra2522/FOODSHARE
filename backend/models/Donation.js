import db from '../config/db.js';

let inMemoryDonations = [
  {
    id: 'don_1',
    _id: 'don_1',
    title: 'Surplus Fresh Rice & Meals',
    description: 'Packed fresh meals ready for immediate pickup.',
    foodType: 'prepared',
    quantity: '25 Meals',
    pickupAddress: 'Community Kitchen, Hyderabad',
    latitude: 17.3850,
    longitude: 78.4867,
    expiryTime: new Date(Date.now() + 6 * 3600 * 1000).toISOString(),
    status: 'Pending',
    createdAt: new Date().toISOString(),
    donorName: 'balu',
    donorId: 'user_donor_1'
  }
];

export const Donation = {
  async find(query = {}) {
    try {
      const snapshot = await db.collection('donations').get();
      let donations = snapshot.docs.map(doc => ({ id: doc.id, _id: doc.id, ...doc.data() }));

      if (query.donor) {
        donations = donations.filter(d => d.donor === query.donor || d.donorId === query.donor);
      }
      if (query.claimedBy) {
        donations = donations.filter(d => d.claimedBy === query.claimedBy || d.assignedNgoId === query.claimedBy);
      }
      if (query.status) {
        donations = donations.filter(d => d.status === query.status);
      }

      return donations;
    } catch (err) {
      console.warn('[FIRESTORE WARN] Donation.find fallback:', err.message);
      let list = [...inMemoryDonations];
      if (query.donor) list = list.filter(d => d.donor === query.donor || d.donorId === query.donor);
      if (query.claimedBy) list = list.filter(d => d.claimedBy === query.claimedBy || d.assignedNgoId === query.claimedBy);
      if (query.status) list = list.filter(d => d.status === query.status);
      return list;
    }
  },

  async findById(id) {
    if (!id) return null;
    try {
      const doc = await db.collection('donations').doc(id).get();
      if (doc.exists) {
        return { id: doc.id, _id: doc.id, ...doc.data() };
      }
    } catch (err) {
      console.warn('[FIRESTORE WARN] Donation.findById fallback:', err.message);
    }
    return inMemoryDonations.find(d => String(d.id || d._id) === String(id)) || null;
  },

  async distinct(field, query = {}) {
    const list = await this.find(query);
    const set = new Set();
    list.forEach(item => {
      if (item[field]) set.add(item[field]);
    });
    return Array.from(set);
  },

  async countDocuments(query = {}) {
    const list = await this.find(query);
    return list.length;
  },

  async create(data) {
    const id = data.id || ('don_' + Date.now());
    const newDonation = {
      id,
      _id: id,
      ...data,
      status: data.status || 'Pending',
      createdAt: data.createdAt || new Date().toISOString(),
      updatedAt: data.updatedAt || new Date().toISOString()
    };
    try {
      await db.collection('donations').doc(id).set(newDonation);
    } catch (err) {
      console.warn('[FIRESTORE WARN] Storing donation in fallback memory:', err.message);
    }
    inMemoryDonations.unshift(newDonation);
    return newDonation;
  },

  async findByIdAndUpdate(id, updateData) {
    try {
      await db.collection('donations').doc(id).update(updateData);
    } catch (err) {}
    const idx = inMemoryDonations.findIndex(d => String(d.id || d._id) === String(id));
    if (idx !== -1) {
      inMemoryDonations[idx] = { ...inMemoryDonations[idx], ...updateData };
      return inMemoryDonations[idx];
    }
    return this.findById(id);
  },

  async findByIdAndDelete(id) {
    try {
      await db.collection('donations').doc(id).delete();
    } catch (err) {}
    inMemoryDonations = inMemoryDonations.filter(d => String(d.id || d._id) !== String(id));
    return true;
  }
};

export default Donation;
