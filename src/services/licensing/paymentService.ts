import { db } from '../../lib/firebase';
import { collection, doc, setDoc, getDoc, addDoc, getDocs, query, where } from 'firebase/firestore';
import { PaymentRequest, SubscriptionPlanId } from './types';
import { LICENSING_CONFIG } from './config';
import { emailService } from './emailService';

export const paymentService = {
  /**
   * Generates standard UPI pay deep link
   * upi://pay?pa=sudhishkenth-1@okaxis&pn=Office%20Boy%2520Licensing&am=10.00&cu=INR&tn=Office%2520Boy%2520Yearly%252520Plan
   */
  generateUPIUrl(planId: SubscriptionPlanId, amount: number, userEmail: string): string {
    const pa = LICENSING_CONFIG.upiId;
    const pn = encodeURIComponent(LICENSING_CONFIG.payeeName);
    const tn = encodeURIComponent(`OBSS Office Boy ${planId} plan for ${userEmail}`);
    return `upi://pay?pa=${pa}&pn=${pn}&am=${amount.toFixed(2)}&cu=INR&tn=${tn}`;
  },

  /**
   * Returns a QR code image URL that displays the UPI payment link
   */
  generateQRCodeImageUrl(upiUrl: string): string {
    return `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(upiUrl)}`;
  },

  /**
   * Saves a payment request submission to Firestore and falls back to localStorage
   */
  async submitPaymentRequest(
    userUid: string,
    email: string,
    name: string,
    planId: SubscriptionPlanId,
    amount: number,
    utrNumber: string,
    screenshotUrl?: string
  ): Promise<string> {
    const requestId = `pay-${utrNumber || Date.now()}`;
    const payload: PaymentRequest = {
      id: requestId,
      userUid,
      email: email.toLowerCase(),
      name,
      planId,
      amount,
      utrNumber,
      screenshotUrl,
      status: 'Awaiting Approval',
      submittedTime: new Date().toISOString()
    };

    // 1. Save to Firestore if database is initialized
    if (db) {
      try {
        const docRef = doc(db, 'payment_requests', requestId);
        await setDoc(docRef, payload);
        console.log("Payment request saved to Firestore:", requestId);
      } catch (e) {
        console.error("Failed to save payment request to Firestore, using local fallback:", e);
        this.saveToLocalRequests(payload);
      }
    } else {
      console.warn("Firestore not available. Saving payment request locally.");
      this.saveToLocalRequests(payload);
    }

    // 2. Immediately send confirmation email
    const planName = planId === 'lifetime' ? 'Lifetime Plan' : 'Yearly Plan';
    try {
      await emailService.sendPaymentReceivedEmail(
        name,
        email,
        planName,
        amount,
        payload.submittedTime
      );
    } catch (e) {
      console.error("Failed to send confirmation email:", e);
    }

    return requestId;
  },

  /**
   * Helper to write payment requests to local storage when firestore is unavailable
   */
  saveToLocalRequests(req: PaymentRequest) {
    try {
      const saved = localStorage.getItem('obss-local-payment-requests');
      const list = saved ? JSON.parse(saved) : [];
      const updated = [req, ...list.filter((item: any) => item.id !== req.id)];
      localStorage.setItem('obss-local-payment-requests', JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to write payment requests to localStorage:", e);
    }
  },

  /**
   * Helper to fetch local storage payment requests
   */
  getLocalRequests(): PaymentRequest[] {
    try {
      const saved = localStorage.getItem('obss-local-payment-requests');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  },

  /**
   * Helper to write raw list of payment requests to local storage
   */
  saveToLocalRequestsRaw(requests: PaymentRequest[]) {
    try {
      localStorage.setItem('obss-local-payment-requests', JSON.stringify(requests));
    } catch (e) {
      console.error("Failed to write raw payment requests list to localStorage:", e);
    }
  }
};
