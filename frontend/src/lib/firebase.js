import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyDV3F8m8AvwrOL0ZKaTHA8pKRtWuR7y06E",
  authDomain: "food-share-ai-main.firebaseapp.com",
  projectId: "food-share-ai-main",
  storageBucket: "food-share-ai-main.firebasestorage.app",
  messagingSenderId: "151164167013",
  appId: "1:151164167013:web:480f41484e7305eb5bf78c",
  measurementId: "G-11Q1457ZM8"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

let messaging = null;
if (typeof window !== "undefined") {
  // Dynamically import to avoid Node.js errors during testing
  import('firebase/messaging')
    .then(({ getMessaging }) => {
      messaging = getMessaging(app);
    })
    .catch((err) => {
      console.error('Failed to initialize Firebase Messaging:', err);
    });
}
export { messaging };
export default app;
