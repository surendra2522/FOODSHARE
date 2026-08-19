import React, { createContext, useState, useEffect, useContext } from 'react';
import { auth, db } from '../lib/firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged, 
  sendPasswordResetEmail 
} from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';

const AuthContext = createContext(null);

const formatAuthError = (err) => {
  if (!err) return 'An unexpected error occurred. Please try again.';
  const code = err.code || '';
  if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
    return 'Invalid email or password. Please check your credentials.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email address already exists.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Please use at least 6 characters.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many unsuccessful attempts. Please try again later.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network connection error. Please check your internet connection.';
  }
  if (code === 'auth/user-disabled') {
    return 'This account has been disabled. Please contact support.';
  }
  return err.message || 'Authentication operation failed.';
};

export const getUserDisplayName = (userObj, fallback = 'User') => {
  const isInvalidName = (val) => {
    if (!val || typeof val !== 'string') return true;
    const trimmed = val.trim();
    if (!trimmed) return true;
    if (/^\d+$/.test(trimmed)) return true;
    if (/^(user_|doc_|id_|[0-9a-fA-F]{24})$/i.test(trimmed)) return true;
    return false;
  };

  const candidates = [
    userObj?.displayName,
    userObj?.name,
    userObj?.fullName,
    auth?.currentUser?.displayName,
  ];

  for (const candidate of candidates) {
    if (candidate && typeof candidate === 'string' && !isInvalidName(candidate)) {
      return candidate.trim();
    }
  }

  return fallback;
};

const fetchOrCreateUserProfile = async (firebaseUser, defaultRole = 'donor') => {
  if (!firebaseUser || !firebaseUser.uid) return null;
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);

  try {
    const userDoc = await getDoc(userRef);
    if (userDoc.exists()) {
      return userDoc.data();
    }

    // Fallback email lookup if doc at users/{uid} does not exist
    if (firebaseUser.email) {
      console.log(`users/${uid} not found. Searching by email: ${firebaseUser.email}`);
      const qSnap = await getDocs(query(collection(db, 'users'), where('email', '==', firebaseUser.email.trim()), limit(1)));
      if (!qSnap.empty) {
        const foundDocData = qSnap.docs[0].data();
        const migratedProfile = { ...foundDocData, uid };
        await setDoc(userRef, migratedProfile, { merge: true });
        return migratedProfile;
      }
    }

    // Auto-create minimal profile if document missing
    console.log(`Auto-creating missing profile for ${firebaseUser.email} at users/${uid}`);
    const resolvedName = firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'User');
    const newProfile = {
      uid,
      email: firebaseUser.email || '',
      name: resolvedName,
      displayName: resolvedName,
      fullName: resolvedName,
      role: defaultRole,
      organization: '',
      address: '',
      phone: '',
      isSuspended: false,
      isActive: true,
      ngoVerificationStatus: defaultRole === 'ngo' ? 'pending' : 'verified',
      createdAt: new Date().toISOString(),
    };
    await setDoc(userRef, newProfile, { merge: true });
    return newProfile;
  } catch (err) {
    console.error('Error fetching or creating user profile:', err);
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Subscribe to Firebase Auth state for automatic session persistence
  useEffect(() => {
    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 2000);

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      clearTimeout(safetyTimer);
      if (firebaseUser) {
        try {
          const userData = await fetchOrCreateUserProfile(firebaseUser) || {};
          const rawRole = (userData.role || 'donor').toLowerCase().trim();
          const normalizedRole = (rawRole === 'charity') ? 'ngo' : rawRole;
          const resolvedName = userData.name || userData.fullName || userData.displayName || firebaseUser.displayName || 'User';

          setUser({
            uid: firebaseUser.uid,
            _id: firebaseUser.uid,
            id: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: userData.displayName || resolvedName,
            name: resolvedName,
            fullName: userData.fullName || resolvedName,
            role: normalizedRole,
            organization: userData.organization || '',
            address: userData.address || '',
            phone: userData.phone || '',
            ...userData,
            role: normalizedRole,
          });
        } catch (err) {
          console.error('Error fetching user profile from Firestore:', err);
          setUser({
            uid: firebaseUser.uid,
            _id: firebaseUser.uid,
            id: firebaseUser.uid,
            email: firebaseUser.email,
            role: 'donor'
          });
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => {
      clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, []);

  const login = async (email, password, role) => {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const uid = userCredential.user.uid;
      const targetRole = (role === 'charity' || role === 'ngo') ? 'ngo' : (role || 'donor');
      const userData = await fetchOrCreateUserProfile(userCredential.user, targetRole) || {};

      const rawRole = (userData.role || targetRole).toLowerCase().trim();
      const normalizedRole = (rawRole === 'charity') ? 'ngo' : rawRole;
      const resolvedName = userData.name || userData.fullName || userData.displayName || userCredential.user.displayName || 'User';

      const updatedUser = {
        uid,
        _id: uid,
        id: uid,
        email: userCredential.user.email,
        displayName: userData.displayName || resolvedName,
        name: resolvedName,
        fullName: userData.fullName || resolvedName,
        role: normalizedRole,
        organization: userData.organization || '',
        address: userData.address || '',
        ...userData,
        role: normalizedRole,
      };
      setUser(updatedUser);
      return { success: true, user: updatedUser };
    } catch (err) {
      return { success: false, message: formatAuthError(err) };
    }
  };

  const register = async (userData) => {
    try {
      const { email, password, name, role, organization, address, phone, displayName, fullName } = userData;
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const uid = userCredential.user.uid;

      const rawRole = (role || 'donor').toLowerCase().trim();
      const normalizedRole = (rawRole === 'charity') ? 'ngo' : rawRole;
      const resolvedName = name || displayName || fullName || 'User';

      const rawLat = userData.latitude ?? userData.lat ?? userData.location?.latitude ?? userData.location?.lat;
      const rawLng = userData.longitude ?? userData.lng ?? userData.location?.longitude ?? userData.location?.lng;
      const parsedLat = rawLat !== undefined ? parseFloat(rawLat) : (normalizedRole === 'ngo' ? 17.4129 : undefined);
      const parsedLng = rawLng !== undefined ? parseFloat(rawLng) : (normalizedRole === 'ngo' ? 78.4452 : undefined);

      const newProfile = {
        uid,
        email,
        name: resolvedName,
        displayName: displayName || resolvedName,
        fullName: fullName || resolvedName,
        role: normalizedRole,
        organization: organization || '',
        address: address || '',
        phone: phone || '',
        ...(parsedLat !== undefined && !isNaN(parsedLat) ? { latitude: parsedLat } : {}),
        ...(parsedLng !== undefined && !isNaN(parsedLng) ? { longitude: parsedLng } : {}),
        isSuspended: false,
        isActive: true,
        ngoVerificationStatus: normalizedRole === 'ngo' ? 'pending' : 'verified',
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, 'users', uid), newProfile, { merge: true });

      const createdUser = {
        uid,
        _id: uid,
        id: uid,
        ...newProfile,
      };
      setUser(createdUser);
      return { success: true, user: createdUser };
    } catch (err) {
      return { success: false, message: formatAuthError(err) };
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      localStorage.removeItem('foodshare_token');
      setUser(null);
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const resetPassword = async (email) => {
    try {
      await sendPasswordResetEmail(auth, email);
      return { success: true };
    } catch (err) {
      return { success: false, message: formatAuthError(err) };
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, resetPassword, setUser, getUserDisplayName }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
