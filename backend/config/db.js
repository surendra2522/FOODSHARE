import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Initialize Firebase Admin SDK
if (!getApps().length) {
  initializeApp({
    projectId: process.env.FIREBASE_PROJECT_ID || 'foodshare-ai-production'
  });
  console.log('[FIREBASE ADMIN] Initialized Cloud Firestore engine successfully.');
}

export const db = getFirestore();
export default db;
