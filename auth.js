// Shared authentication checker
// This script should be included at the top of protected pages

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-auth.js";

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

// Check authentication status
onAuthStateChanged(auth, (user) => {
    if (!user) {
        // User is not signed in, redirect to login
        window.location.href = 'login.html';
    } else {
        // User is signed in
        console.log('Authenticated user:', user.email);
        
        // Show the page content (remove loading state if present)
        document.body.style.visibility = 'visible';
    }
});

// Logout function - can be called from anywhere
window.logoutUser = async function() {
    try {
        await signOut(auth);
        console.log('User logged out successfully');
        window.location.href = 'login.html';
    } catch (error) {
        console.error('Logout error:', error);
        alert('Failed to logout. Please try again.');
    }
};

// Optional: Add logout button dynamically to header
document.addEventListener('DOMContentLoaded', () => {
    const headerActions = document.querySelector('.header-actions');
    if (headerActions) {
        const logoutBtn = document.createElement('button');
        logoutBtn.className = 'action-btn';
        logoutBtn.title = 'Logout';
        logoutBtn.onclick = window.logoutUser;
        logoutBtn.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
        `;
        headerActions.appendChild(logoutBtn);
    }
});

// Hide page content initially to prevent flash
document.body.style.visibility = 'hidden';
