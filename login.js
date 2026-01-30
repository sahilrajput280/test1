// Import Firebase modules
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-auth.js";

// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyDMzTr9cxJgh-J6qqkXdVy6CpkmNHkLxeo",
    authDomain: "npd-agent-auth.firebaseapp.com",
    projectId: "npd-agent-auth",
    storageBucket: "npd-agent-auth.firebasestorage.app",
    messagingSenderId: "874758080771",
    appId: "1:874758080771:web:eaa54f6700f16278804136"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Check if user is already logged in
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User is signed in, redirect to main app
        window.location.href = 'index.html';
    }
});

// Get form elements
const loginForm = document.getElementById('login-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const loginButton = document.getElementById('login-button');
const errorMessage = document.getElementById('error-message');

// Handle form submission
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    // Validate inputs
    if (!email || !password) {
        showError('Please enter both email and password');
        return;
    }

    // Disable button and show loading state
    loginButton.disabled = true;
    loginButton.innerHTML = '<span class="loading-spinner"></span>Signing in...';
    hideError();

    try {
        // Sign in with Firebase
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        
        // Success - user will be redirected by onAuthStateChanged
        console.log('Login successful:', userCredential.user.email);
        
    } catch (error) {
        console.error('Login error:', error);
        
        // Handle specific error codes
        let errorMsg = 'Login failed. Please try again.';
        
        switch (error.code) {
            case 'auth/invalid-email':
                errorMsg = 'Invalid email address format';
                break;
            case 'auth/user-disabled':
                errorMsg = 'This account has been disabled. Please contact InfoStride for an extended trial.';
                break;
            case 'auth/user-not-found':
                errorMsg = 'No account found with this email';
                break;
            case 'auth/wrong-password':
                errorMsg = 'Incorrect password';
                break;
            case 'auth/invalid-credential':
                errorMsg = 'Invalid email or password';
                break;
            case 'auth/too-many-requests':
                errorMsg = 'Too many failed attempts. Please try again later';
                break;
            case 'auth/network-request-failed':
                errorMsg = 'Network error. Please check your connection';
                break;
        }
        
        showError(errorMsg);
        
        // Re-enable button
        loginButton.disabled = false;
        loginButton.innerHTML = 'Sign In';
    }
});

// Helper functions
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.add('show');
}

function hideError() {
    errorMessage.classList.remove('show');
}

// Clear error on input
emailInput.addEventListener('input', hideError);
passwordInput.addEventListener('input', hideError);
