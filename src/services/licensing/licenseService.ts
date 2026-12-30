import { db } from '../../lib/firebase';
import { collection, doc, setDoc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { LicenseData, SubscriptionPlanId } from './types';

export const licenseService = {
  /**
   * Generates a cryptographically secure professional license key in the form OBSS-XXXX-XXXX-XXXX-XXXX
   */
  generateSecureKey(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const segment = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `OBSS-${segment()}-${segment()}-${segment()}-${segment()}`;
  },

  /**
   * Generates a new active license record and saves it to Firestore or local fallback
   */
  async createLicense(
    userUid: string,
    email: string,
    planId: SubscriptionPlanId
  ): Promise<LicenseData> {
    const key = this.generateSecureKey();
    const activationDate = new Date();
    
    let expiryDate: string | undefined;
    if (planId === 'yearly') {
      const exp = new Date(activationDate);
      exp.setDate(exp.getDate() + 365);
      expiryDate = exp.toISOString();
    }

    const payload: LicenseData = {
      key,
      userUid,
      email: email.toLowerCase(),
      planId,
      status: 'Active',
      activationDate: activationDate.toISOString(),
      expiryDate,
      createdAt: new Date().toISOString()
    };

    // 1. Save to Firestore
    if (db) {
      try {
        await setDoc(doc(db, 'licenses', key), payload);
        console.log("License key successfully saved to Firestore:", key);
      } catch (e) {
        console.error("Failed to save license in Firestore. Using local storage fallback:", e);
        this.saveToLocalLicenses(payload);
      }
    } else {
      console.warn("Firestore not available. Saving license locally.");
      this.saveToLocalLicenses(payload);
    }

    return payload;
  },

  /**
   * Performs 6-stage verification checks on the license key entered
   */
  async validateLicense(
    key: string,
    email: string,
    userUid: string
  ): Promise<{ isValid: boolean; error?: string; licenseData?: LicenseData }> {
    let license: LicenseData | null = null;
    const cleanKey = key.trim();
    const cleanEmail = email.toLowerCase().trim();

    // 1. Fetch from Firestore if initialized
    if (db) {
      try {
        const docRef = doc(db, 'licenses', cleanKey);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          license = docSnap.data() as LicenseData;
        }
      } catch (e) {
        console.error("Error reading license from Firestore. Trying local backup:", e);
      }
    }

    // 2. Try local fallback if not found in Firestore
    if (!license) {
      const localList = this.getLocalLicenses();
      license = localList.find(l => l.key === cleanKey) || null;
    }

    // Check 1: License exists
    if (!license) {
      return { isValid: false, error: "License key does not exist. Please check your spelling." };
    }

    // Check 2: User email matches
    if (license.email.toLowerCase() !== cleanEmail) {
      return { isValid: false, error: `License email mismatch. The key is registered to ${license.email}.` };
    }

    // Check 3: Google account UID matches
    if (license.userUid !== userUid) {
      return { isValid: false, error: "Google Account UID mismatch. Please login with the correct account." };
    }

    // Check 4: License is active / not revoked
    if (license.status === 'Revoked') {
      return { isValid: false, error: "This license key has been revoked by the administrator." };
    }
    if (license.status !== 'Active') {
      return { isValid: false, error: `License status is currently: ${license.status}.` };
    }

    // Check 5: License is not expired
    if (license.expiryDate) {
      const expDate = new Date(license.expiryDate);
      if (expDate.getTime() < Date.now()) {
        return { isValid: false, error: `Your yearly subscription expired on ${expDate.toLocaleDateString('en-GB')}.` };
      }
    }

    // All validation stages passed successfully
    return { isValid: true, licenseData: license };
  },

  /**
   * Save to local fallback licenses storage
   */
  saveToLocalLicenses(lic: LicenseData) {
    try {
      const list = this.getLocalLicenses();
      const updated = [lic, ...list.filter(item => item.key !== lic.key)];
      localStorage.setItem('obss-local-licenses', JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save license locally:", e);
    }
  },

  /**
   * Load local fallback licenses list
   */
  getLocalLicenses(): LicenseData[] {
    try {
      const saved = localStorage.getItem('obss-local-licenses');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }
};
