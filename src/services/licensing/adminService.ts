import { db } from '../../lib/firebase';
import { collection, doc, getDoc, getDocs, updateDoc, setDoc, query, where, deleteDoc } from 'firebase/firestore';
import { PaymentRequest, LicenseData, SuperAdminStats, UserSubscriptionInfo } from './types';
import { licenseService } from './licenseService';
import { emailService } from './emailService';
import { paymentService } from './paymentService';

export const adminService = {
  /**
   * Retrieves all users currently stored in the system (Firestore or localStorage fallback)
   */
  async getUsersList(): Promise<UserSubscriptionInfo[]> {
    const list: UserSubscriptionInfo[] = [];

    // 1. Load from Firestore
    if (db) {
      try {
        const querySnapshot = await getDocs(collection(db, 'users'));
        querySnapshot.forEach((docSnap) => {
          list.push(docSnap.data() as UserSubscriptionInfo);
        });
        if (list.length > 0) return list;
      } catch (e) {
        console.error("Failed to fetch users list from Firestore:", e);
      }
    }

    // 2. Load from localStorage
    try {
      const saved = localStorage.getItem('obss-local-users');
      if (saved) return JSON.parse(saved);
    } catch {}

    // Mock initial list if completely empty for offline evaluation
    const mockUsersList: UserSubscriptionInfo[] = [
      {
        uid: 'uid-test1',
        name: 'Sudhish Kenth',
        email: 'sudhishkenth@gmail.com',
        role: 'SuperAdmin',
        licenseStatus: 'Active',
        planId: 'lifetime',
        licenseKey: 'OBSS-A1B2-C3D4-E5F6',
        registrationDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        lastRenewalDate: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString()
      },
      {
        uid: 'uid-test2',
        name: 'Nasa Sabraish',
        email: 'nasasabraish@gmail.com',
        role: 'SuperAdmin',
        licenseStatus: 'Active',
        planId: 'yearly',
        licenseKey: 'OBSS-X9Y8-Z7W6-V5U4',
        registrationDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
        lastRenewalDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
        expiryDate: new Date(Date.now() + 305 * 24 * 60 * 60 * 1000).toISOString()
      },
      {
        uid: 'uid-test3',
        name: 'Vijay Kumar',
        email: 'vijay.kumar@gmail.com',
        role: 'User',
        licenseStatus: 'Unlicensed',
        registrationDate: new Date().toISOString()
      }
    ];
    this.saveUsersToLocal(mockUsersList);
    return mockUsersList;
  },

  /**
   * Helper to write users list to local storage
   */
  saveUsersToLocal(users: UserSubscriptionInfo[]) {
    try {
      localStorage.setItem('obss-local-users', JSON.stringify(users));
    } catch {}
  },

  /**
   * Fetch all payment requests (Firestore or Local fallback)
   */
  async getPaymentRequests(): Promise<PaymentRequest[]> {
    const list: PaymentRequest[] = [];
    if (db) {
      try {
        const querySnapshot = await getDocs(collection(db, 'payment_requests'));
        querySnapshot.forEach((docSnap) => {
          list.push(docSnap.data() as PaymentRequest);
        });
        if (list.length > 0) return list;
      } catch (e) {
        console.error("Failed to fetch payment requests from Firestore:", e);
      }
    }

    return paymentService.getLocalRequests();
  },

  /**
   * Retrieves dashboard statistics by aggregating data
   */
  async getDashboardStats(): Promise<SuperAdminStats> {
    const users = await this.getUsersList();
    const payments = await this.getPaymentRequests();

    const totalUsers = users.length;
    const activeLicenses = users.filter(u => u.licenseStatus === 'Active').length;
    const expiredLicenses = users.filter(u => u.licenseStatus === 'Expired').length;
    const pendingPayments = payments.filter(p => p.status === 'Awaiting Approval').length;
    
    const lifetimeCustomers = users.filter(u => u.licenseStatus === 'Active' && u.planId === 'lifetime').length;
    const yearlyCustomers = users.filter(u => u.licenseStatus === 'Active' && u.planId === 'yearly').length;

    // Calculate revenue from approved payments
    const approvedPayments = payments.filter(p => p.status === 'Approved');
    const totalRevenue = approvedPayments.reduce((sum, p) => sum + p.amount, 0);

    // Calculate monthly revenue (this calendar month)
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const monthlyRevenue = approvedPayments
      .filter(p => {
        const date = new Date(p.submittedTime);
        return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
      })
      .reduce((sum, p) => sum + p.amount, 0);

    return {
      totalUsers,
      activeLicenses,
      expiredLicenses,
      pendingPayments,
      lifetimeCustomers,
      yearlyCustomers,
      monthlyRevenue,
      totalRevenue
    };
  },

  /**
   * Approves a user's pending payment request
   * 1. Generate active license key
   * 2. Associate the key with user metadata
   * 3. Update request status to Approved
   * 4. Update user record to Active
   * 5. Send License Key congratulations email
   */
  async approvePayment(requestId: string, adminEmail: string): Promise<void> {
    let request: PaymentRequest | null = null;

    // 1. Fetch request details
    if (db) {
      try {
        const docSnap = await getDoc(doc(db, 'payment_requests', requestId));
        if (docSnap.exists()) {
          request = docSnap.data() as PaymentRequest;
        }
      } catch (e) {
        console.error("Failed to read request from Firestore:", e);
      }
    }

    if (!request) {
      const localList = paymentService.getLocalRequests();
      request = localList.find(r => r.id === requestId) || null;
    }

    if (!request) {
      throw new Error(`Payment request with ID ${requestId} not found.`);
    }

    // 2. Generate license key
    const license = await licenseService.createLicense(
      request.userUid,
      request.email,
      request.planId
    );

    // 3. Update payment request status
    request.status = 'Approved';
    request.licenseKey = license.key;
    request.reviewedBy = adminEmail;
    request.reviewedAt = new Date().toISOString();

    if (db) {
      try {
        await setDoc(doc(db, 'payment_requests', requestId), request);
      } catch (e) {
        console.error("Failed to update payment request in Firestore:", e);
        paymentService.saveToLocalRequests(request);
      }
    } else {
      paymentService.saveToLocalRequests(request);
    }

    // 4. Update user profile to active
    const users = await this.getUsersList();
    const userIndex = users.findIndex(u => u.uid === request!.userUid);
    const updatedUser: UserSubscriptionInfo = {
      uid: request.userUid,
      email: request.email,
      name: request.name,
      role: (request.email === 'sudhishkenth@gmail.com' || request.email === 'nasasabraish@gmail.com') ? 'SuperAdmin' : 'User',
      licenseStatus: 'Active',
      planId: request.planId,
      licenseKey: license.key,
      expiryDate: license.expiryDate,
      registrationDate: userIndex !== -1 ? users[userIndex].registrationDate : new Date().toISOString(),
      lastRenewalDate: new Date().toISOString(),
      utrNumber: request.utrNumber,
      screenshotUrl: request.screenshotUrl
    };

    if (userIndex !== -1) {
      users[userIndex] = updatedUser;
    } else {
      users.push(updatedUser);
    }
    
    if (db) {
      try {
        await setDoc(doc(db, 'users', request.userUid), updatedUser);
      } catch (e) {
        console.error("Failed to update user in Firestore:", e);
        this.saveUsersToLocal(users);
      }
    } else {
      this.saveUsersToLocal(users);
    }

    // 5. Send congratulations license email
    const planName = request.planId === 'lifetime' ? 'Lifetime Subscription' : 'Yearly Subscription';
    try {
      await emailService.sendLicenseApprovedEmail(
        request.name,
        request.email,
        planName,
        license.key,
        license.activationDate,
        license.expiryDate
      );
    } catch (e) {
      console.error("Failed to send license email:", e);
    }
  },

  /**
   * Declines a user's pending payment request
   * 1. Update request status to Rejected and save reason
   * 2. Update user status to Rejected
   * 3. Send email notifying user
   */
  async rejectPayment(requestId: string, reason: string, adminEmail: string): Promise<void> {
    let request: PaymentRequest | null = null;

    if (db) {
      try {
        const docSnap = await getDoc(doc(db, 'payment_requests', requestId));
        if (docSnap.exists()) {
          request = docSnap.data() as PaymentRequest;
        }
      } catch (e) {
        console.error("Failed to read request from Firestore:", e);
      }
    }

    if (!request) {
      const localList = paymentService.getLocalRequests();
      request = localList.find(r => r.id === requestId) || null;
    }

    if (!request) {
      throw new Error(`Payment request with ID ${requestId} not found.`);
    }

    // Update request
    request.status = 'Rejected';
    request.rejectionReason = reason;
    request.reviewedBy = adminEmail;
    request.reviewedAt = new Date().toISOString();

    if (db) {
      try {
        await setDoc(doc(db, 'payment_requests', requestId), request);
      } catch (e) {
        console.error("Failed to update request in Firestore:", e);
        paymentService.saveToLocalRequests(request);
      }
    } else {
      paymentService.saveToLocalRequests(request);
    }

    // Update user profile
    const users = await this.getUsersList();
    const userIndex = users.findIndex(u => u.uid === request!.userUid);
    const updatedUser: UserSubscriptionInfo = {
      uid: request.userUid,
      email: request.email,
      name: request.name,
      role: (request.email === 'sudhishkenth@gmail.com' || request.email === 'nasasabraish@gmail.com') ? 'SuperAdmin' : 'User',
      licenseStatus: 'Rejected',
      registrationDate: userIndex !== -1 ? users[userIndex].registrationDate : new Date().toISOString(),
      utrNumber: request.utrNumber,
      screenshotUrl: request.screenshotUrl
    };

    if (userIndex !== -1) {
      users[userIndex] = updatedUser;
    } else {
      users.push(updatedUser);
    }

    if (db) {
      try {
        await setDoc(doc(db, 'users', request.userUid), updatedUser);
      } catch (e) {
        console.error("Failed to update user in Firestore:", e);
        this.saveUsersToLocal(users);
      }
    } else {
      this.saveUsersToLocal(users);
    }

    // Send rejection notification email
    const planName = request.planId === 'lifetime' ? 'Lifetime Subscription' : 'Yearly Subscription';
    try {
      await emailService.sendPaymentRejectedEmail(
        request.name,
        request.email,
        planName,
        reason
      );
    } catch (e) {
      console.error("Failed to send rejection email:", e);
    }
  },

  /**
   * Saves or registers a user when they sign in to track registration date and details
   */
  async registerUserOnLogin(uid: string, email: string, name: string, photoURL?: string): Promise<UserSubscriptionInfo> {
    let existingUser: UserSubscriptionInfo | null = null;
    const users = await this.getUsersList();

    // Find if already exists
    const idx = users.findIndex(u => u.uid === uid);
    if (idx !== -1) {
      existingUser = users[idx];
      // update name or photo
      existingUser.name = name;
      existingUser.photoURL = photoURL || existingUser.photoURL;
    } else {
      // create new record
      existingUser = {
        uid,
        email: email.toLowerCase(),
        name,
        photoURL,
        role: (email.toLowerCase() === 'sudhishkenth@gmail.com' || email.toLowerCase() === 'nasasabraish@gmail.com') ? 'SuperAdmin' : 'User',
        licenseStatus: 'Unlicensed',
        registrationDate: new Date().toISOString()
      };
      users.push(existingUser);
    }

    // Save
    if (db) {
      try {
        await setDoc(doc(db, 'users', uid), existingUser);
      } catch (e) {
        console.error("Failed to save registered user to Firestore:", e);
        this.saveUsersToLocal(users);
      }
    } else {
      this.saveUsersToLocal(users);
    }

    return existingUser;
  },

  /**
   * Completely removes a user profile and deletes their license from the database
   */
  async deleteUserAndLicense(uid: string): Promise<void> {
    // 1. Delete from Firestore if db is available
    if (db) {
      try {
        await deleteDoc(doc(db, 'users', uid));
        
        // Also delete any payment requests matching this user from Firestore
        const q = query(collection(db, 'payment_requests'), where('userUid', '==', uid));
        const querySnapshot = await getDocs(q);
        for (const docSnap of querySnapshot.docs) {
          await deleteDoc(doc(db, 'payment_requests', docSnap.id));
        }
      } catch (e) {
        console.error("Failed to delete user and license from Firestore:", e);
      }
    }

    // 2. Delete from local storage users list fallback
    try {
      const users = await this.getUsersList();
      const updatedUsers = users.filter(u => u.uid !== uid);
      this.saveUsersToLocal(updatedUsers);
    } catch (e) {
      console.error("Failed to update local storage users list:", e);
    }

    // 3. Delete from local payment requests backup fallback
    try {
      const localPayments = paymentService.getLocalRequests();
      const updatedPayments = localPayments.filter(p => p.userUid !== uid);
      paymentService.saveToLocalRequestsRaw(updatedPayments);
    } catch (e) {
      console.error("Failed to update local storage payment requests:", e);
    }

    // 4. Force clear key/status for this user in localStorage if we are running in their client
    try {
      localStorage.removeItem(`license_status_${uid}`);
      localStorage.removeItem(`license_plan_${uid}`);
      localStorage.removeItem(`license_key_${uid}`);
      localStorage.removeItem(`license_expiry_${uid}`);
    } catch {}
  }
};
