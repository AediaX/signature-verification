// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDnNC1_wj6hnaMJ4txEnhH2bkca4n0Xxfc",
  authDomain: "project1-434ce.firebaseapp.com",
  databaseURL: "https://project1-434ce-default-rtdb.firebaseio.com",
  projectId: "project1-434ce",
  storageBucket: "project1-434ce.firebasestorage.app",
  messagingSenderId: "279995427710",
  appId: "1:279995427710:web:42ce5255d4e2b04d0c212f",
  measurementId: "G-8J8CY3ZS7N"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);