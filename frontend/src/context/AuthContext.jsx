import React, { createContext, useState, useEffect, useContext } from 'react';
import { auth, db } from '../lib/firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged, 
  sendPasswordResetEmail 
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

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
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          const userData = userDoc.exists() ? userDoc.data() : {};
          setUser({
            uid: firebaseUser.uid,
            _id: firebaseUser.uid,
            id: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: userData.displayName || firebaseUser.displayName || '',
            name: userData.name || firebaseUser.displayName || '',
            fullName: userData.fullName || '',
            role: userData.role || 'donor',
            organization: userData.organization || '',
            address: userData.address || '',
            phone: userData.phone || '',
            ...userData,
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
      const userDoc = await getDoc(doc(db, 'users', uid));
      const userData = userDoc.exists() ? userDoc.data() : {};

      const updatedUser = {
        uid,
        _id: uid,
        id: uid,
        email: userCredential.user.email,
        displayName: userData.displayName || userCredential.user.displayName || '',
        name: userData.name || userCredential.user.displayName || '',
        fullName: userData.fullName || '',
        role: userData.role || role || 'donor',
        organization: userData.organization || '',
        address: userData.address || '',
        ...userData,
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

      const newProfile = {
        email,
        name: name || displayName || 'User',
        displayName: displayName || name || '',
        fullName: fullName || '',
        role: role || 'donor',
        organization: organization || '',
        address: address || '',
        phone: phone || '',
        isSuspended: false,
        isActive: true,
        ngoVerificationStatus: (role === 'charity' || role === 'ngo') ? 'pending' : 'verified',
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, 'users', uid), newProfile);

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
