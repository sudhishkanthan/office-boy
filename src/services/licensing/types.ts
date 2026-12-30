export type SubscriptionPlanId = 'yearly' | 'lifetime' | 'demo';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  price: number; // Configurable testing price
  durationLabel: string;
  durationDays: number; // e.g. 365 or -1 for lifetime
}

export interface LicenseData {
  key: string;
  userUid: string;
  email: string;
  planId: SubscriptionPlanId;
  status: 'Active' | 'Expired' | 'Revoked';
  activationDate: string; // ISO string
  expiryDate?: string; // ISO string, undefined for lifetime
  createdAt: string;
}

export interface PaymentRequest {
  id: string; // generated firestore doc id or UTR
  userUid: string;
  email: string;
  name: string;
  planId: SubscriptionPlanId;
  amount: number;
  utrNumber: string;
  screenshotUrl?: string; // optional payment screenshot upload
  status: 'Awaiting Approval' | 'Approved' | 'Rejected';
  submittedTime: string; // ISO string
  rejectionReason?: string;
  licenseKey?: string; // key linked once approved
  reviewedBy?: string; // email of the super admin
  reviewedAt?: string; // ISO string
}

export interface UserSubscriptionInfo {
  validUntil?: number; // Runtime check deadline, never read as authority from Firestore
  uid: string;
  email: string;
  name: string;
  photoURL?: string;
  role: 'User' | 'SuperAdmin';
  licenseStatus: 'Active' | 'Expired' | 'Awaiting Approval' | 'Unlicensed' | 'Rejected';
  planId?: SubscriptionPlanId;
  licenseKey?: string;
  expiryDate?: string;
  registrationDate: string;
  lastRenewalDate?: string;
  utrNumber?: string;
  screenshotUrl?: string;
}

export interface SuperAdminStats {
  totalUsers: number;
  activeLicenses: number;
  expiredLicenses: number;
  pendingPayments: number;
  lifetimeCustomers: number;
  yearlyCustomers: number;
  monthlyRevenue: number;
  totalRevenue: number;
}
