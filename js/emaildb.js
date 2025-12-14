// IndexedDB Email Database
const EmailDB = {
    db: null,
    dbName: 'InboxResetDB',
    version: 1,

    // Initialize the database
    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);

            request.onerror = () => {
                reject(new Error('Failed to open database'));
            };

            request.onsuccess = () => {
                this.db = request.result;
                resolve();
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Create emails table
                if (!db.objectStoreNames.contains('emails')) {
                    const emailStore = db.createObjectStore('emails', { keyPath: 'id' });
                    emailStore.createIndex('from', 'from', { unique: false });
                    emailStore.createIndex('subject', 'subject', { unique: false });
                    emailStore.createIndex('date', 'date', { unique: false });
                }

                // Create settings table for app configuration
                if (!db.objectStoreNames.contains('settings')) {
                    db.createObjectStore('settings', { keyPath: 'key' });
                }
            };
        });
    },

    // Ensure database is initialized
    async ensureInitialized() {
        if (!this.db) {
            await this.init();
        }
    },

    // Get email count
    async getEmailCount() {
        await this.ensureInitialized();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['emails'], 'readonly');
            const store = transaction.objectStore('emails');
            const request = store.count();

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    },

    // Get all emails
    async getAllEmails() {
        await this.ensureInitialized();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['emails'], 'readonly');
            const store = transaction.objectStore('emails');
            const request = store.getAll();

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    },

    // Add or update an email
    async saveEmail(email) {
        await this.ensureInitialized();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['emails'], 'readwrite');
            const store = transaction.objectStore('emails');
            const request = store.put(email);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve();
        });
    },

    // Add multiple emails at once
    async saveEmails(emails) {
        await this.ensureInitialized();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['emails'], 'readwrite');
            const store = transaction.objectStore('emails');

            let completed = 0;
            const total = emails.length;

            if (total === 0) {
                resolve();
                return;
            }

            emails.forEach(email => {
                const request = store.put(email);

                request.onerror = () => reject(request.error);
                request.onsuccess = () => {
                    completed++;
                    if (completed === total) {
                        resolve();
                    }
                };
            });
        });
    },

    // Get email by ID
    async getEmail(id) {
        await this.ensureInitialized();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['emails'], 'readonly');
            const store = transaction.objectStore('emails');
            const request = store.get(id);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    },

    // Delete email by ID
    async deleteEmail(id) {
        await this.ensureInitialized();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['emails'], 'readwrite');
            const store = transaction.objectStore('emails');
            const request = store.delete(id);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve();
        });
    },

    // Clear all emails
    async clearAllEmails() {
        await this.ensureInitialized();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['emails'], 'readwrite');
            const store = transaction.objectStore('emails');
            const request = store.clear();

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve();
        });
    },

    // Search emails by field
    async searchEmails(field, value) {
        await this.ensureInitialized();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['emails'], 'readonly');
            const store = transaction.objectStore('emails');

            let request;
            if (store.indexNames.contains(field)) {
                request = store.index(field).getAll(value);
            } else {
                // Fallback to getting all and filtering
                request = store.getAll();
            }

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                let results = request.result;

                // If we couldn't use an index, filter manually
                if (!store.indexNames.contains(field)) {
                    results = results.filter(email =>
                        email[field] && email[field].includes(value)
                    );
                }

                resolve(results);
            };
        });
    },

    // Get/Set settings
    async getSetting(key) {
        await this.ensureInitialized();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['settings'], 'readonly');
            const store = transaction.objectStore('settings');
            const request = store.get(key);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                const result = request.result;
                resolve(result ? result.value : null);
            };
        });
    },

    async setSetting(key, value) {
        await this.ensureInitialized();

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['settings'], 'readwrite');
            const store = transaction.objectStore('settings');
            const request = store.put({ key, value });

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve();
        });
    }
};