
// src/firebase.js

import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// Firebase configuration - tracnghiem-new
const firebaseConfig = {
  apiKey: "AIzaSyCVZAtoCovMFOHUz7YQtzPDQ3I641yWUpY",
  authDomain: "tracnghiem-new.firebaseapp.com",
  projectId: "tracnghiem-new",
  storageBucket: "tracnghiem-new.firebasestorage.app",
  messagingSenderId: "602852190516",
  appId: "1:602852190516:web:8f6ac60c10c6b34ccd5d61",
};

// Initialize Firebase
const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// Initialize Firestore and Authentication
const db = getFirestore(app);
const auth = getAuth(app);

export { app, db, auth };
