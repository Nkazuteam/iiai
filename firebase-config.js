// Firebase configuration
// This is a PUBLIC demo configuration for testing purposes
// For production use, replace with your own Firebase configuration

const firebaseConfig = {
    apiKey: "AIzaSyBkQ_8gB1Y3vL9GtqRPwDgUxR-HvxkbWd8",
    authDomain: "debate-arena-demo.firebaseapp.com",
    databaseURL: "https://debate-arena-demo-default-rtdb.firebaseio.com",
    projectId: "debate-arena-demo",
    storageBucket: "debate-arena-demo.appspot.com",
    messagingSenderId: "581234567890",
    appId: "1:581234567890:web:abc123def456ghi789"
};

// Note: This is a demo configuration with public read/write rules
// Anyone can use this for testing, but data may be deleted periodically
// For your own private games, create your own Firebase project

// Initialize Firebase
let database = null;
let firebaseEnabled = false;

try {
    firebase.initializeApp(firebaseConfig);
    database = firebase.database();
    firebaseEnabled = true;
    console.log("Firebase initialized successfully");
} catch (error) {
    console.error("Firebase initialization error:", error);
    console.warn("The app will run in local-only mode (single device only).");
}