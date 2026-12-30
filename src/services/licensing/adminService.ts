import { db, auth } from '../../lib/firebase';
import { collection, doc, getDocsFromServer, query, where, runTransaction, deleteField } from 'firebase/firestore';
import type { PaymentRequest, LicenseData, SuperAdminStats, UserSubscriptionInfo } from './types';
import { clearVerified, licenseService } from './licenseService';
import { emailService } from './emailService';
import { administrator, issue, normalize, verify } from './policy';

function adminStore(expected?: string) {
  const session = auth?.currentUser;
  if (!db || !session?.emailVerified || !session.email || !administrator(session.email) ||
      (expected && normalize(expected) !== normalize(session.email)))
    throw Error('Sign in with a verified administrator account.');
  return db;
}

async function review(id: string, reviewer: string, reason?: string) {
  const store = adminStore(reviewer);
  const key = licenseService.generateSecureKey();
  return runTransaction(store,async tx => {
    const ref = doc(store,'payment_requests',id);
    const request = (await tx.get(ref)).data() as PaymentRequest | undefined;
    if (!request || request.id !== id || request.status !== 'Awaiting Approval')
      throw Error('Payment is missing or already reviewed.');
    const userRef = doc(store,'users',request.userUid);
    const user = (await tx.get(userRef)).data();
    if (!user || user.uid !== request.userUid || normalize(user.email) !== normalize(request.email) ||
        (user.pendingPaymentId && user.pendingPaymentId !== id))
      throw Error('Payment does not match this account.');
    const audit = {reviewedBy:reviewer,reviewedAt:new Date().toISOString()};
    const event = doc(store,'license_events',id);
    if (reason !== undefined) {
      if (!reason.trim()) throw Error('A rejection reason is required.');
      tx.update(ref,{...audit,status:'Rejected',rejectionReason:reason});
      tx.update(userRef,{pendingPaymentId:deleteField(),
        ...(user.licenseStatus === 'Active' ? {} : {licenseStatus:'Rejected'})});
      tx.set(event,{...audit,uid:user.uid,status:'Rejected'});
      return {request,license:null};
    }
    const previous = user.licenseKey ? doc(store,'licenses',user.licenseKey) : null;
    const prior = previous ? (await tx.get(previous)).data() as LicenseData | undefined : undefined;
    const next = doc(store,'licenses',key);
    if ((await tx.get(next)).exists()) throw Error('Key collision. Retry approval.');
    const license = issue(request,key,prior);
    if (previous && prior) tx.update(previous,{status:'Revoked',...audit});
    tx.set(next,license);
    tx.update(ref,{...audit,status:'Approved',licenseKey:key});
    tx.update(userRef,{licenseStatus:'Active',planId:license.planId,licenseKey:key,
      expiryDate:license.expiryDate ?? deleteField(),pendingPaymentId:deleteField(),
      lastRenewalDate:license.activationDate,utrNumber:request.utrNumber});
    tx.set(event,{...audit,uid:user.uid,status:'Approved',planId:license.planId,previousKey:user.licenseKey || null});
    return {request,license};
  });
}

export const adminService = {
  async getUsersList(): Promise<UserSubscriptionInfo[]> {
    const store = adminStore();
    const [users,licenses] = await Promise.all(['users','licenses'].map(name =>
      getDocsFromServer(collection(store,name))));
    const keys = new Map(licenses.docs.map(row => [row.id,row.data() as LicenseData]));
    return users.docs.map(row => {
      const info = row.data() as UserSubscriptionInfo;
      return verify(info,keys.get(info.licenseKey || ''),row.id,info.email);
    });
  },

  async getPaymentRequests(): Promise<PaymentRequest[]> {
    return (await getDocsFromServer(collection(adminStore(),'payment_requests'))).docs
      .map(row => row.data() as PaymentRequest);
  },

  async getDashboardStats(users: UserSubscriptionInfo[], payments: PaymentRequest[]): Promise<SuperAdminStats> {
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
        const date = new Date(p.reviewedAt || p.submittedTime);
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

  async approvePayment(requestId: string, adminEmail: string) {
    const {request,license} = await review(requestId,adminEmail);
    if (!license) throw Error('No licence issued.');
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

  async rejectPayment(requestId: string, reason: string, adminEmail: string) {
    const {request} = await review(requestId,adminEmail,reason);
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

  async deleteUserAndLicense(uid: string) {
    const store = adminStore();
    const outstanding = await getDocsFromServer(query(collection(store,'payment_requests'),where('userUid','==',uid)));
    const keys = await getDocsFromServer(query(collection(store,'licenses'),where('userUid','==',uid)));
    const event = doc(collection(store,'license_events'));
    await runTransaction(store,async tx => {
      const ref = doc(store,'users',uid);
      const account = (await tx.get(ref)).data();
      if (!account) throw Error('User no longer exists.');
      const ids = new Set(keys.docs.map(row => row.id));
      if (account.licenseKey) ids.add(account.licenseKey);
      const records = await Promise.all([...ids].map(id => tx.get(doc(store,'licenses',id))));
      for (const record of records) {
        if (record.exists() && record.data().userUid === uid) tx.update(record.ref,{status:'Revoked'});
      }
      for (const payment of outstanding.docs) tx.delete(payment.ref);
      if (account.pendingPaymentId) tx.delete(doc(store,'payment_requests',account.pendingPaymentId));
      tx.set(event,{uid,status:'Revoked',reviewedAt:new Date().toISOString(),reviewedBy:auth!.currentUser!.email});
      tx.delete(ref);
    });
    clearVerified(uid);
  }
};
