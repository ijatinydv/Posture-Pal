// This is the Service Worker file. It runs in the background.

self.addEventListener('install', (event) => {
  // Forces the waiting service worker to become the active service worker.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Ensures that the service worker takes control of the page as soon as it's activated.
  event.waitUntil(self.clients.claim());
});

let eyeBreakTimer = null;

// Listen for messages from the main application
self.addEventListener('message', (event) => {
    if (event.data && event.data.type) {
        switch (event.data.type) {
            case 'START_EYE_BREAK_TIMER':
                console.log('Service Worker: Starting eye break timer.');
                // Clear any existing timer before starting a new one
                if (eyeBreakTimer) clearTimeout(eyeBreakTimer);
                
                // Set a timer for 20 minutes (1200000 milliseconds)
                eyeBreakTimer = setTimeout(() => {
                    // When the timer fires, show a system notification
                    self.registration.showNotification('Posture Pal - Eye Break Time!', {
                        body: 'Look at something 20 feet away for 20 seconds.',
                        icon: 'icon48.png' // Make sure you have an icon in the root folder
                    });
                }, 1200000); 
                break;

            case 'STOP_EYE_BREAK_TIMER':
                console.log('Service Worker: Stopping eye break timer.');
                if (eyeBreakTimer) {
                    clearTimeout(eyeBreakTimer);
                    eyeBreakTimer = null;
                }
                break;
        }
    }
});
