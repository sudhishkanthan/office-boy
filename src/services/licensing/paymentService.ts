import { db } from '../../lib/firebase';
import { doc, runTransaction } from 'firebase/firestore';
import { validPayment, normalize } from './policy';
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
   * Saves a payment request submission to Firestore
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
    utrNumber = utrNumber.trim().toUpperCase();
    const requestId = `pay-${utrNumber || Date.now()}`;
    const payload: PaymentRequest = {
      id: requestId,
      userUid,
      email: email.toLowerCase(),
      name,
      planId,
      amount,
      utrNumber,
      ...(screenshotUrl ? {screenshotUrl} : {}),
      status: 'Awaiting Approval',
      submittedTime: new Date().toISOString()
    };

    validPayment(payload);
    if (screenshotUrl && (!screenshotUrl.startsWith('data:image/jpeg;base64,') || screenshotUrl.length > 700000))
      throw Error('Invalid receipt attachment.');
    const store = db;
    if (!store) throw Error('Connect to the licensing database before submitting.');
    await runTransaction(store,async tx => {
      const payment = doc(store,'payment_requests',requestId);
      const user = doc(store,'users',userUid);
      if ((await tx.get(payment)).exists()) throw Error('Transaction reference already submitted.');
      const account = (await tx.get(user)).data();
      if (!account || account.uid !== userUid || normalize(account.email) !== normalize(email))
        throw Error('Sign in to your registered account and retry.');
      if (account.licenseStatus === 'Awaiting Approval' || account.pendingPaymentId)
        throw Error('A payment is already awaiting review.');
      if (account.licenseStatus === 'Active' && account.planId === 'lifetime')
        throw Error('Lifetime plan already active.');
      tx.set(payment,payload);
      tx.update(user,{pendingPaymentId:requestId,
        ...(account.licenseStatus !== 'Active' ? {licenseStatus:'Awaiting Approval'} : {})});
    });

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
  }
};
