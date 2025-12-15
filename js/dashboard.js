function dashboard() {
    return {
        isAuthenticated: false,
        isLoading: false,
        userEmail: '',
        emails: {
            all: [],
            inbox: [],
            queue: [],
            protected: [],
            trash: []
        },
        selectedSection: 'inbox',

        async init() {
            this.isLoading = true;

            // Check if user is authenticated
            this.isAuthenticated = Auth.isTokenValid();
            if (this.isAuthenticated) {
                this.userEmail = Auth.getUserEmail() || '';
                await this.loadEmails();
            }

            this.isLoading = false;

            // Initialize Lucide icons
            this.$nextTick(() => {
                lucide.createIcons();
            });
        },

        async signOut() {
            Auth.signOut();
            this.isAuthenticated = false;
            this.userEmail = '';
            this.resetEmails();
            // Redirect to home
            window.location.href = '/';
        },

        async loadEmails() {
            try {
                const allEmails = await EmailDB.getAllEmails();
                this.organizeEmails(allEmails);
            } catch (error) {
                console.error('Failed to load emails:', error);
                this.resetEmails();
            }
        },

        organizeEmails(allEmails) {
            // Reset arrays
            this.emails = {
                all: [],
                inbox: [],
                queue: [],
                protected: [],
                trash: []
            };

            // Single pass through all emails
            for (const email of allEmails) {
                this.emails.all.push(email);

                if (email.isInQueue) {
                    this.emails.queue.push(email);
                } else if (email.isProtected) {
                    this.emails.protected.push(email);
                } else {
                    this.emails.inbox.push(email);
                }
                // TODO: add trash logic when isDeleted is implemented
            }
        },

        resetEmails() {
            this.emails = {
                all: [],
                inbox: [],
                queue: [],
                protected: [],
                trash: []
            };
        },

        selectSection(section) {
            this.selectedSection = section;
        },

        getSectionTitle() {
            const titles = {
                'inbox': 'Inbox',
                'filter1': 'Smart Filter 1',
                'filter2': 'Smart Filter 2',
                'filter3': 'Smart Filter 3',
                'queue': 'Queue',
                'trash': 'Trash',
                'protected': 'Protected Emails'
            };
            return titles[this.selectedSection] || 'Unknown';
        },

        getSectionEmails() {
            return this.emails[this.selectedSection] || [];
        },

        getSectionCount() {
            return this.emails[this.selectedSection]?.length || 0;
        },

        async loadEmailsFromGmail() {
            this.isLoading = true;
            try {
                // TODO: Implement email loading from Gmail API
                console.log('Loading emails from Gmail...');
                alert('Email loading not implemented yet');
            } catch (error) {
                console.error('Failed to load emails:', error);
                alert('Failed to load emails');
            }
            this.isLoading = false;
        }
    }
}