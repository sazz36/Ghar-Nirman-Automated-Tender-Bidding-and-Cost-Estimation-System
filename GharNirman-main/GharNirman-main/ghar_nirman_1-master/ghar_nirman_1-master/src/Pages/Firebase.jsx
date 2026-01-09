// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDQoYuHnjucS0XngBCK-6of-zu1ma3DArc",
  authDomain: "gharnirman-3a8a4.firebaseapp.com",
  projectId: "gharnirman-3a8a4",
  storageBucket: "gharnirman-3a8a4.firebasestorage.app",
  messagingSenderId: "384421044335",
  appId: "1:384421044335:web:4acabac8ce0424bfbdad9a",
  measurementId: "G-6BS87EWBR0"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getFirestore(app);

// Handle Firebase auth errors silently (token refresh failures are common and non-critical)
auth.onAuthStateChanged((user) => {
  // This helps initialize auth state
}, (error) => {
  // Suppress token refresh errors (400 errors) - these are non-critical
  if (error.code === 'auth/network-request-failed' || 
      error.code === 'auth/too-many-requests' ||
      error.message?.includes('400')) {
    // Silently handle these common, non-critical errors
    console.debug('Firebase auth state change (non-critical):', error.code);
  } else {
    console.error('Firebase auth error:', error);
  }
});

export { app, analytics, auth, db };
