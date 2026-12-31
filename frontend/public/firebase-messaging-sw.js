/* Firebase Cloud Messaging service worker for background notifications (Admin Web). */
importScripts('https://www.gstatic.com/firebasejs/11.6.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.6.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyA-c7aR-L7BzJQv8P0TxtNoszxZ9ZY2fr4',
  authDomain: 'happy-health-24.firebaseapp.com',
  projectId: 'happy-health-24',
  storageBucket: 'happy-health-24.firebasestorage.app',
  messagingSenderId: '1022525800497',
  appId: '1:1022525800497:web:3a7788e81acf59de9fd510',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(payload => {
  const title = payload.notification?.title || 'Happy Health 24 Admin';
  const body = payload.notification?.body || '';
  self.registration.showNotification(title, {
    body,
    data: payload.data || {},
  });
});
