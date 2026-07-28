import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../backend/.env') });

if (!getApps().length) {
  initializeApp({
    projectId: process.env.FIREBASE_PROJECT_ID || 'foodshare-ai-production'
  });
}

const db = getFirestore();

const seedDatabase = async () => {
  console.log('Connecting to Firebase Cloud Firestore for database seeding...');
  try {
    // Seed Donors
    const donorRef1 = db.collection('users').doc('donor1_seed');
    await donorRef1.set({
      name: 'Fresh Foods Grocer',
      email: 'donor@foodshare.com',
      role: 'donor',
      organization: 'Fresh Foods Inc.',
      address: '200 Emerald Way, Green City',
      createdAt: new Date().toISOString()
    });

    const donorRef2 = db.collection('users').doc('donor2_seed');
    await donorRef2.set({
      name: 'Daily Bread Bakery',
      email: 'bakery@foodshare.com',
      role: 'donor',
      organization: 'Daily Bread Bakers',
      address: '45 Yeast Boulevard, Flour Town',
      createdAt: new Date().toISOString()
    });

    // Seed Charity
    const charityRef = db.collection('users').doc('charity1_seed');
    await charityRef.set({
      name: 'Mercy Soup Kitchen',
      email: 'charity@foodshare.com',
      role: 'charity',
      organization: 'Mercy Foundation',
      address: '88 Kindness Road, Care City',
      createdAt: new Date().toISOString()
    });

    // Seed Donations
    await db.collection('donations').doc('donation1_seed').set({
      title: 'Fresh Veggies and Fruits Box',
      description: 'Mixed crate of organic tomatoes, cucumbers, apples, and bananas. Perfect condition.',
      foodType: 'produce',
      quantity: '15 kg',
      expiryTime: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
      pickupAddress: '200 Emerald Way, Green City',
      latitude: 17.4129,
      longitude: 78.4452,
      donorId: 'donor1_seed',
      donorName: 'Fresh Foods Grocer',
      status: 'Pending',
      createdAt: new Date().toISOString()
    });

    await db.collection('donations').doc('donation2_seed').set({
      title: 'Assorted Sourdough Loaves',
      description: 'Freshly baked sourdough bread and baguettes. Great for dinner services.',
      foodType: 'bakery',
      quantity: '20 loaves',
      expiryTime: new Date(Date.now() + 16 * 60 * 60 * 1000).toISOString(),
      pickupAddress: '45 Yeast Boulevard, Flour Town',
      latitude: 17.3984,
      longitude: 78.5020,
      donorId: 'donor2_seed',
      donorName: 'Daily Bread Bakery',
      status: 'Pending',
      createdAt: new Date().toISOString()
    });

    console.log('Firebase Cloud Firestore database seeding complete!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding Firebase Cloud Firestore:', error);
    process.exit(1);
  }
};

seedDatabase();
