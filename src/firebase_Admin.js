import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCeRgQYCaMLt15zsWKkrJ0PJDyeQXHIgFY",
  authDomain: "quanly-nhapxuat-bantru-2.firebaseapp.com",
  projectId: "quanly-nhapxuat-bantru-2",
  storageBucket: "quanly-nhapxuat-bantru-2.firebasestorage.app",
  messagingSenderId: "532960156751",
  appId: "1:532960156751:web:34e78267294cfb8ed15e3a"
};

// Chỉ khởi tạo nếu chưa có app nào
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Lấy Firestore và Auth
const db = getFirestore(app);
const auth = getAuth(app);

// Export thêm app để import được ở các file khác
export { app, db, auth };
