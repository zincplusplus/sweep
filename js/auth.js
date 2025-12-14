// Gmail OAuth Authentication
const Auth = {
    token: null,
    expiry: 0,
    userEmail: null,
    userPicture: null,

    // Initialize from session storage
    init() {
        try {
            const stored = sessionStorage.getItem('inbox_reset_auth');
            if (stored) {
                const data = JSON.parse(stored);
                this.token = data.token;
                this.expiry = data.expiry || 0;
                this.userEmail = data.email;
                this.userPicture = data.picture;
            }
        } catch (error) {
            console.error('Failed to load auth from storage:', error);
        }
    },

    // Save to session storage
    save() {
        try {
            sessionStorage.setItem('inbox_reset_auth', JSON.stringify({
                token: this.token,
                expiry: this.expiry,
                email: this.userEmail,
                picture: this.userPicture
            }));
        } catch (error) {
            console.error('Failed to save auth to storage:', error);
        }
    },

    // Check if token is valid and not expired
    isTokenValid() {
        return this.token && Date.now() < this.expiry;
    },

    // Get user email
    getUserEmail() {
        return this.userEmail;
    },

    // Get user picture
    getUserPicture() {
        return this.userPicture;
    },

    // Get access token
    getToken() {
        return this.token;
    },

    // Sign in with Gmail
    async signIn() {
        return new Promise((resolve, reject) => {
            // Load Google API if not already loaded
            if (typeof google === 'undefined') {
                this.loadGoogleAPI().then(() => {
                    this.performSignIn(resolve, reject);
                }).catch(reject);
            } else {
                this.performSignIn(resolve, reject);
            }
        });
    },

    // Load Google API script
    loadGoogleAPI() {
        return new Promise((resolve, reject) => {
            if (typeof google !== 'undefined') {
                resolve();
                return;
            }

            const script = document.createElement('script');
            script.src = 'https://accounts.google.com/gsi/client';
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
    },

    // Perform the actual sign in
    performSignIn(resolve, reject) {
        try {
            const client = google.accounts.oauth2.initTokenClient({
                client_id: this.getClientId(),
                scope: 'openid email https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.modify',
                callback: (response) => {
                    if (response.error) {
                        reject(new Error(response.error));
                        return;
                    }

                    this.token = response.access_token;
                    this.expiry = Date.now() + (response.expires_in - 60) * 1000; // Expire 1 min early

                    // Fetch user info
                    this.fetchUserInfo().then(() => {
                        this.save();
                        resolve();
                    }).catch(reject);
                },
                error_callback: (error) => {
                    reject(new Error(error.message || 'Authentication failed'));
                }
            });

            client.requestAccessToken({ prompt: 'consent' });
        } catch (error) {
            reject(error);
        }
    },

    // Fetch user profile info
    async fetchUserInfo() {
        if (!this.token) throw new Error('No access token');

        const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: {
                'Authorization': `Bearer ${this.token}`
            }
        });

        if (!response.ok) {
            throw new Error('Failed to fetch user info');
        }

        const data = await response.json();
        this.userEmail = data.email;
        this.userPicture = data.picture;
    },

    // Sign out
    signOut() {
        // Revoke token if available
        if (this.token && typeof google !== 'undefined') {
            try {
                google.accounts.oauth2.revoke(this.token);
            } catch (error) {
                console.error('Failed to revoke token:', error);
            }
        }

        // Clear local state
        this.token = null;
        this.expiry = 0;
        this.userEmail = null;
        this.userPicture = null;

        // Clear storage
        try {
            sessionStorage.removeItem('inbox_reset_auth');
        } catch (error) {
            console.error('Failed to clear auth storage:', error);
        }
    },

    // Get Google Client ID
    getClientId() {
        // Client ID is safe to expose publicly
        const clientId = '250069687416-rodromjndidnrt67d3s746m39is2oj5o.apps.googleusercontent.com';
        return clientId;
    }
};

// Initialize auth on load
Auth.init();