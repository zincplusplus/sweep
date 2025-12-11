// Email database using IndexedDB
export type EmailRecord = {
  id: string;              // Gmail message ID (primary key)
  month: string;           // "2020/3" - which month we found it in
  from?: string;
  to?: string;
  subject?: string;
  date?: string;
  sizeEstimate?: number;   // size in bytes from Gmail API
  listUnsubscribeValue?: string; // actual unsubscribe header value (truthy = newsletter)
  scannedAt: number;       // when first discovered
  detailsFetchedAt?: number; // when details were added
};

export type SenderStats = {
  name: string;              // domain or email address
  emailCount: number;
  totalSize: number;         // in bytes
  totalSizeFormatted: string; // e.g., "45.2 MB"
  sampleEmails: EmailRecord[]; // up to 10 sample emails
};

export type ScanProgress = {
  id: 'current_scan';
  lastSuccessfulMonth: string; // "2020/3"
  timestamp: number;
};

class EmailDB {
  private db: IDBDatabase | null = null;
  private readonly dbName = 'EmailScanDB';
  private readonly version = 3;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create emails table
        if (!db.objectStoreNames.contains('emails')) {
          const emailStore = db.createObjectStore('emails', { keyPath: 'id' });
          emailStore.createIndex('month', 'month', { unique: false });
          emailStore.createIndex('from', 'from', { unique: false });
          emailStore.createIndex('listUnsubscribeValue', 'listUnsubscribeValue', { unique: false });
        }

        // Create scan progress table
        if (!db.objectStoreNames.contains('scanProgress')) {
          db.createObjectStore('scanProgress', { keyPath: 'id' });
        }

        // Create review queue table
        if (!db.objectStoreNames.contains('reviewQueue')) {
          db.createObjectStore('reviewQueue', { keyPath: 'id' });
        }

        // Create protected emails table
        if (!db.objectStoreNames.contains('protectedEmails')) {
          db.createObjectStore('protectedEmails', { keyPath: 'id' });
        }
      };
    });
  }

  async addEmail(email: EmailRecord): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readwrite');
      const store = transaction.objectStore('emails');
      const request = store.put(email);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async addEmails(emails: EmailRecord[]): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readwrite');
      const store = transaction.objectStore('emails');

      let completed = 0;
      let hasError = false;

      emails.forEach(email => {
        const request = store.put(email);
        request.onerror = () => {
          if (!hasError) {
            hasError = true;
            reject(request.error);
          }
        };
        request.onsuccess = () => {
          completed++;
          if (completed === emails.length && !hasError) {
            resolve();
          }
        };
      });
    });
  }

  async getEmail(id: string): Promise<EmailRecord | null> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readonly');
      const store = transaction.objectStore('emails');
      const request = store.get(id);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || null);
    });
  }

  async emailExists(id: string): Promise<boolean> {
    const email = await this.getEmail(id);
    return email !== null;
  }

  async saveScanProgress(lastSuccessfulMonth: string): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const progress: ScanProgress = {
      id: 'current_scan',
      lastSuccessfulMonth,
      timestamp: Date.now()
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['scanProgress'], 'readwrite');
      const store = transaction.objectStore('scanProgress');
      const request = store.put(progress);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async loadScanProgress(): Promise<ScanProgress | null> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['scanProgress'], 'readonly');
      const store = transaction.objectStore('scanProgress');
      const request = store.get('current_scan');

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || null);
    });
  }

  async clearScanProgress(): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['scanProgress'], 'readwrite');
      const store = transaction.objectStore('scanProgress');
      const request = store.delete('current_scan');

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async getAllEmails(): Promise<EmailRecord[]> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readonly');
      const store = transaction.objectStore('emails');
      const request = store.getAll();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  async getEmailCount(): Promise<number> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readonly');
      const store = transaction.objectStore('emails');
      const request = store.count();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  async getEmailsWithoutDetailsCount(): Promise<number> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readonly');
      const store = transaction.objectStore('emails');
      const request = store.openCursor();
      let count = 0;

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          const email = cursor.value as EmailRecord;
          if (!email.detailsFetchedAt) {
            count++;
          }
          cursor.continue();
        } else {
          resolve(count);
        }
      };
    });
  }

  async getEmailsWithDetailsCount(): Promise<number> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readonly');
      const store = transaction.objectStore('emails');
      const request = store.openCursor();
      let count = 0;

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          const email = cursor.value as EmailRecord;
          if (email.detailsFetchedAt) {
            count++;
          }
          cursor.continue();
        } else {
          resolve(count);
        }
      };
    });
  }

  async clearAllEmails(): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readwrite');
      const store = transaction.objectStore('emails');
      const request = store.clear();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async getFirstEmailWithoutDetails(): Promise<EmailRecord | null> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readonly');
      const store = transaction.objectStore('emails');
      const request = store.openCursor();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          const email = cursor.value as EmailRecord;
          // Check if this email doesn't have details fetched yet
          if (!email.detailsFetchedAt) {
            resolve(email);
            return;
          }
          cursor.continue();
        } else {
          // No more emails without details
          resolve(null);
        }
      };
    });
  }

  async getEmailsWithoutDetails(limit: number = 50): Promise<EmailRecord[]> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readonly');
      const store = transaction.objectStore('emails');
      const request = store.openCursor();
      const emails: EmailRecord[] = [];

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor && emails.length < limit) {
          const email = cursor.value as EmailRecord;
          // Check if this email doesn't have details fetched yet
          if (!email.detailsFetchedAt) {
            emails.push(email);
          }
          cursor.continue();
        } else {
          // Reached limit or no more emails
          resolve(emails);
        }
      };
    });
  }

  async updateEmailWithDetails(
    id: string,
    details: {
      from?: string;
      to?: string;
      subject?: string;
      date?: string;
      sizeEstimate?: number;
      listUnsubscribeValue?: string;
    }
  ): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const email = await this.getEmail(id);
    if (!email) throw new Error(`Email with ID ${id} not found`);

    const updatedEmail: EmailRecord = {
      ...email,
      ...details,
      detailsFetchedAt: Date.now()
    };

    await this.addEmail(updatedEmail);
  }

  // Helper function to extract domain from email address
  private extractDomain(fromField: string): string {
    if (!fromField) return 'unknown';

    // Extract email from "Name <email@domain.com>" format
    const emailMatch = fromField.match(/<(.+?)>$/);
    const email = emailMatch ? emailMatch[1] : fromField;

    // Extract domain from email
    const domainMatch = email.match(/@(.+)$/);
    return domainMatch ? domainMatch[1].toLowerCase() : 'unknown';
  }

  // Helper function to extract display name from email
  private extractDisplayName(fromField: string): string {
    if (!fromField) return 'unknown';

    const match = fromField.match(/^(.+?)<(.+?)>$/);
    if (match) {
      return match[1].trim();
    }
    return fromField;
  }

  // Helper function to format file size
  private formatSize(bytes: number): string {
    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    } else if (bytes >= 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    } else {
      return `${bytes} B`;
    }
  }

  async getSendersByDomain(): Promise<SenderStats[]> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readonly');
      const store = transaction.objectStore('emails');
      const request = store.openCursor();

      const domainStats = new Map<string, {
        emailCount: number;
        totalSize: number;
        sampleEmails: EmailRecord[];
      }>();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          const email = cursor.value as EmailRecord;

          // Only process emails with details
          if (email.detailsFetchedAt && email.from) {
            const domain = this.extractDomain(email.from);

            if (!domainStats.has(domain)) {
              domainStats.set(domain, {
                emailCount: 0,
                totalSize: 0,
                sampleEmails: []
              });
            }

            const stats = domainStats.get(domain)!;
            stats.emailCount++;
            stats.totalSize += email.sizeEstimate || 0;

            // Keep all emails
            stats.sampleEmails.push(email);
          }

          cursor.continue();
        } else {
          // Convert to SenderStats array and sort by total size descending
          const results: SenderStats[] = Array.from(domainStats.entries()).map(([domain, stats]) => ({
            name: domain,
            emailCount: stats.emailCount,
            totalSize: stats.totalSize,
            totalSizeFormatted: this.formatSize(stats.totalSize),
            sampleEmails: stats.sampleEmails
          })).sort((a, b) => b.totalSize - a.totalSize);

          resolve(results);
        }
      };
    });
  }

  async getSendersByIndividual(): Promise<SenderStats[]> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['emails'], 'readonly');
      const store = transaction.objectStore('emails');
      const request = store.openCursor();

      const senderStats = new Map<string, {
        emailCount: number;
        totalSize: number;
        sampleEmails: EmailRecord[];
        actualEmail: string;
      }>();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          const email = cursor.value as EmailRecord;

          // Only process emails with details
          if (email.detailsFetchedAt && email.from) {
            const displayName = this.extractDisplayName(email.from);
            const emailMatch = email.from.match(/<(.+?)>$/);
            const actualEmail = emailMatch ? emailMatch[1] : email.from;

            if (!senderStats.has(displayName)) {
              senderStats.set(displayName, {
                emailCount: 0,
                totalSize: 0,
                sampleEmails: [],
                actualEmail: actualEmail
              });
            }

            const stats = senderStats.get(displayName)!;
            stats.emailCount++;
            stats.totalSize += email.sizeEstimate || 0;

            // Keep all emails
            stats.sampleEmails.push(email);
          }

          cursor.continue();
        } else {
          // Convert to SenderStats array and sort by total size descending
          const results: SenderStats[] = Array.from(senderStats.entries()).map(([sender, stats]) => ({
            name: stats.actualEmail, // Use actual email address instead of display name
            emailCount: stats.emailCount,
            totalSize: stats.totalSize,
            totalSizeFormatted: this.formatSize(stats.totalSize),
            sampleEmails: stats.sampleEmails
          })).sort((a, b) => b.totalSize - a.totalSize);

          resolve(results);
        }
      };
    });
  }

  // Review queue methods
  async getReviewQueue(): Promise<string[]> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['reviewQueue'], 'readonly');
      const store = transaction.objectStore('reviewQueue');
      const request = store.get('review_queue');

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const result = request.result;
        resolve(result ? result.emailIds || [] : []);
      };
    });
  }

  async setReviewQueue(emailIds: string[]): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['reviewQueue'], 'readwrite');
      const store = transaction.objectStore('reviewQueue');
      const request = store.put({
        id: 'review_queue',
        emailIds: emailIds
      });

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async addToReviewQueue(emailIds: string[]): Promise<void> {
    const currentQueue = await this.getReviewQueue();
    const newQueue = [...new Set([...currentQueue, ...emailIds])];
    return this.setReviewQueue(newQueue);
  }

  async removeFromReviewQueue(emailIds: string[]): Promise<void> {
    const currentQueue = await this.getReviewQueue();
    const emailIdSet = new Set(emailIds);
    const newQueue = currentQueue.filter(id => !emailIdSet.has(id));
    return this.setReviewQueue(newQueue);
  }

  // Protected emails methods
  async getProtectedEmails(): Promise<string[]> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['protectedEmails'], 'readonly');
      const store = transaction.objectStore('protectedEmails');
      const request = store.get('protected_emails');

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const result = request.result;
        resolve(result ? result.emailIds || [] : []);
      };
    });
  }

  async setProtectedEmails(emailIds: string[]): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['protectedEmails'], 'readwrite');
      const store = transaction.objectStore('protectedEmails');
      const request = store.put({
        id: 'protected_emails',
        emailIds: emailIds
      });

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async addToProtectedEmails(emailIds: string[]): Promise<void> {
    const currentProtected = await this.getProtectedEmails();
    const newProtected = [...new Set([...currentProtected, ...emailIds])];
    return this.setProtectedEmails(newProtected);
  }

  async removeFromProtectedEmails(emailIds: string[]): Promise<void> {
    const currentProtected = await this.getProtectedEmails();
    const emailIdSet = new Set(emailIds);
    const newProtected = currentProtected.filter(id => !emailIdSet.has(id));
    return this.setProtectedEmails(newProtected);
  }
}

// Helper function to parse Gmail API message and extract details
export function parseEmailDetails(gmailMessage: any) {
  const headers = gmailMessage.payload?.headers || [];

  // Find specific headers
  const fromHeader = headers.find((h: any) => h.name === 'From')?.value;
  const toHeader = headers.find((h: any) => h.name === 'To')?.value;
  const subjectHeader = headers.find((h: any) => h.name === 'Subject')?.value;
  const dateHeader = headers.find((h: any) => h.name === 'Date')?.value;
  const listUnsubscribeHeader = headers.find((h: any) => h.name === 'List-Unsubscribe')?.value;

  return {
    from: fromHeader,
    to: toHeader,
    subject: subjectHeader,
    date: dateHeader,
    sizeEstimate: gmailMessage.sizeEstimate,
    listUnsubscribeValue: listUnsubscribeHeader || undefined
  };
}

// Helper function to check if scan is complete
export async function isScanComplete(): Promise<boolean> {
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1; // getMonth() returns 0-11

  const savedProgress = await emailDB.loadScanProgress();
  const emailCount = await emailDB.getEmailCount();

  // If we have saved progress, check if it's up to current month
  if (savedProgress) {
    const [lastYear, lastMonth] = savedProgress.lastSuccessfulMonth.split('/').map(Number);
    return lastYear >= currentYear && lastMonth >= currentMonth;
  }

  // If no saved progress but we have emails, assume scan was completed and cleared
  // This happens when scan finishes successfully and clearScanProgress() is called
  if (emailCount > 0) {
    return true;
  }

  return false;
}

// Helper function to find the last month we have email data for
export async function getLastMonthWithData(): Promise<string | null> {
  const emails = await emailDB.getAllEmails();

  if (emails.length === 0) {
    return null;
  }

  // Get all unique months and find the latest one
  const months = [...new Set(emails.map(email => email.month))];

  // Sort months in descending order (latest first)
  months.sort((a, b) => {
    const [aYear, aMonth] = a.split('/').map(Number);
    const [bYear, bMonth] = b.split('/').map(Number);

    if (aYear !== bYear) {
      return bYear - aYear; // Sort by year descending
    }
    return bMonth - aMonth; // Sort by month descending
  });

  return months[0] || null;
}

// Singleton instance
export const emailDB = new EmailDB();
