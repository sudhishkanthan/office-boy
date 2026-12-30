import type { LicenseData, PaymentRequest, UserSubscriptionInfo } from './types';
import { LICENSING_CONFIG as config } from './config.ts';

export const normalize = (email: string) => email.trim().toLowerCase();
export const reviewer = (email: string) => config.reviewerEmails.includes(normalize(email));
export const administrator = (email: string) => config.superAdmins.includes(normalize(email));
export const graceMs = config.offlineGraceHours * 3600000;

export function verify(info: UserSubscriptionInfo, license: LicenseData | undefined,
  uid: string, email: string, now = Date.now()): UserSubscriptionInfo {
  const denied: UserSubscriptionInfo = {...info, licenseStatus:'Unlicensed'};
  if (info.uid !== uid || normalize(info.email) !== normalize(email)) return denied;
  if (info.licenseStatus !== 'Active') return info;
  if (!license || !license.key || info.licenseKey !== license.key ||
      license.userUid !== uid || normalize(license.email) !== normalize(email) ||
      info.planId !== license.planId || license.status !== 'Active') {
    return license?.status === 'Expired' ? {...denied,licenseStatus:'Expired'} : denied;
  }
  if (license.planId === 'lifetime') return license.expiryDate || info.expiryDate ? denied : info;
  if (license.planId !== 'yearly') return denied;
  const end = Date.parse(license.expiryDate || '');
  if (!Number.isFinite(end) || (info.expiryDate && Date.parse(info.expiryDate) !== end)) return denied;
  return {...info, expiryDate:license.expiryDate, licenseStatus:now < end ? 'Active' : 'Expired'};
}

export function validPayment(request: PaymentRequest) {
  const plan = config.plans.find(p => p.id === request.planId && p.id !== 'demo');
  if (!plan || !request.userUid || !request.email || request.amount !== plan.price ||
      !/^[a-z0-9_-]{6,64}$/i.test(request.utrNumber) || request.id !== 'pay-' + request.utrNumber)
    throw Error('Invalid plan, amount or transaction reference.');
  return plan;
}

export function issue(request: PaymentRequest, key: string, prior?: LicenseData, now = Date.now()): LicenseData {
  const plan = validPayment(request);
  if (request.status !== 'Awaiting Approval') throw Error('Payment has already been reviewed.');
  if (prior && (prior.userUid !== request.userUid || normalize(prior.email) !== normalize(request.email)))
    throw Error('Previous licence belongs to another account.');
  if (prior?.status === 'Active' && prior.planId === 'lifetime') throw Error('Lifetime plan already active.');
  const start = prior?.status === 'Active' && prior.planId === 'yearly'
    ? Math.max(now, Date.parse(prior.expiryDate || '')) : now;
  const date = new Date(now).toISOString();
  return {key, userUid:request.userUid, email:normalize(request.email), planId:plan.id,
    status:'Active', activationDate:date, createdAt:date,
    ...(plan.id === 'yearly' ? {expiryDate:new Date(start + plan.durationDays * 86400000).toISOString()} : {})};
}
