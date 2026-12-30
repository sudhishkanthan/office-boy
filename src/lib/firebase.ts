import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
const googleProvider = new GoogleAuthProvider();

// Add typical scopes for Google Auth
googleProvider.addScope('profile');
googleProvider.addScope('email');
googleProvider.addScope('https://www.googleapis.com/auth/drive.file');
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Hardcode your Firebase Console details here for production distribution (.exe)
const HARDCODED_FIREBASE_CONFIG: FirebaseConfig | null = {
  apiKey: "AIzaSyDJP79GRpnLti08hXKNMzOxjdTXv46EZ7A",
  authDomain: "v-chat-a2e8a.firebaseapp.com",
  projectId: "v-chat-a2e8a",
  storageBucket: "v-chat-a2e8a.firebasestorage.app",
  messagingSenderId: "372485224042",
  appId: "1:372485224042:web:88fabb0b37a55e8769fc13"
};

// Helper to get configuration
export const getFirebaseConfig = (): FirebaseConfig | null => {
  // 1. Prioritize Hardcoded Config if configured by developer
  if (HARDCODED_FIREBASE_CONFIG &&
    HARDCODED_FIREBASE_CONFIG.apiKey &&
    HARDCODED_FIREBASE_CONFIG.apiKey !== "YOUR_API_KEY_HERE") {
    return HARDCODED_FIREBASE_CONFIG;
  }

  // 2. Try environment variables (Vite prefix)
  const envConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };

  if (envConfig.apiKey && envConfig.projectId) {
    return envConfig as FirebaseConfig;
  }

  // 3. Try LocalStorage fallback
  const localConfigRaw = localStorage.getItem('firebase-config');
  if (localConfigRaw) {
    try {
      return JSON.parse(localConfigRaw) as FirebaseConfig;
    } catch (e) {
      console.error("Failed to parse firebase-config from localStorage", e);
    }
  }

  return null;
};

// Initialize Firebase instances
export const initFirebase = (customConfig?: FirebaseConfig): boolean => {
  try {
    const config = customConfig || getFirebaseConfig();
    if (!config || !config.apiKey || !config.projectId) {
      console.warn("Firebase config is missing. Dynamic configuration setup is required.");
      return false;
    }

    // If an app already exists, we clean it up/retrieve it
    const existingApps = getApps();
    if (existingApps.length > 0) {
      app = existingApps[0];
    } else {
      app = initializeApp(config);
    }

    auth = getAuth(app);
    db = getFirestore(app);
    console.log("Firebase initialized successfully with project ID:", config.projectId);
    return true;
  } catch (error) {
    console.error("Error initializing Firebase:", error);
    return false;
  }
};

// Run initial configuration load
const isInitialized = initFirebase();

export { app, auth, db, googleProvider, isInitialized };

// Function to dynamically update configuration and re-initialize
export const saveAndReinitFirebase = (config: FirebaseConfig): boolean => {
  localStorage.setItem('firebase-config', JSON.stringify(config));

  // Re-run initialization (Firebase SDK automatically handles getApps() check)
  try {
    const existingApps = getApps();
    // Delete existing apps to force re-initialization with new credentials
    for (const existingApp of existingApps) {
      // Deleting active app is async, but we can call it or just initialize a new named app,
      // or instruct the app to reload. Reloading is cleanest and most robust.
    }

    // We will save to localStorage and return true, telling the app to refresh the page/re-init.
    return true;
  } catch (e) {
    console.error("Re-initialization error", e);
    return false;
  }
};
