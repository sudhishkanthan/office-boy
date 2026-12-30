import { db } from '../../lib/firebase';
import { doc, getDocFromServer, runTransaction } from 'firebase/firestore';
import type { LicenseData, UserSubscriptionInfo } from './types';
import { graceMs, normalize, verify } from './policy';

const cacheKey = (uid: string) => 'office-boy-verified-v1:' + uid;
export function clearVerified(uid: string) {
  localStorage.removeItem(cacheKey(uid));
  for (const field of ['status','plan','key','expiry']) localStorage.removeItem('license_' + field + '_' + uid);
}

function bound(info: UserSubscriptionInfo, at: number): UserSubscriptionInfo {
  return {...info, validUntil: Math.min(at + graceMs, info.expiryDate ? Date.parse(info.expiryDate) : Infinity)};
}

export const licenseService = {
  generateSecureKey(): string {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let value = '';
    while (value.length < 16) {
      const byte = crypto.getRandomValues(new Uint8Array(1))[0];
      if (byte < 252) value += alphabet[byte % 36];
    }
    return 'OBSS-' + value.match(/.{4}/g)!.join('-');
  },

  async check(uid: string, email: string, name: string, photoURL?: string): Promise<UserSubscriptionInfo> {
    const fresh: UserSubscriptionInfo = {uid,email:normalize(email),name,role:'User',
      licenseStatus:'Unlicensed',registrationDate:new Date().toISOString(),...(photoURL ? {photoURL} : {})};
    const store = db;
    try {
      if (!store) throw Error('Licensing database unavailable');
      const ref = doc(store,'users',uid);
      const profile = await getDocFromServer(ref);
      if (!profile.exists()) {
        clearVerified(uid);
        await runTransaction(store,async tx => {
          if (!(await tx.get(ref)).exists()) tx.set(ref,fresh);
        });
        return fresh;
      }
      const info = profile.data() as UserSubscriptionInfo;
      const prior = localStorage.getItem(cacheKey(uid));
      if (info.licenseStatus !== 'Active' || !info.licenseKey || info.uid !== uid ||
          normalize(info.email) !== fresh.email || (prior && JSON.parse(prior).info.licenseKey !== info.licenseKey))
        clearVerified(uid);
      const license = info.licenseStatus === 'Active' && info.licenseKey
        ? (await getDocFromServer(doc(store,'licenses',info.licenseKey))).data() as LicenseData | undefined
        : undefined;
      const checked = verify(info,license,uid,email);
      clearVerified(uid);
      if (checked.licenseStatus === 'Active') {
        try {
          localStorage.setItem(cacheKey(uid),JSON.stringify({info:checked,license,at:Date.now()}));
        } catch { /* Online verification still succeeded. */ }
      }
      localStorage.setItem('license_status_' + uid,checked.licenseStatus);
      return bound(checked,Date.now());
    } catch (error: any) {
      if (!['unavailable','deadline-exceeded'].includes(error?.code)) {
        clearVerified(uid);
        return fresh;
      }
      try {
        const cached = JSON.parse(localStorage.getItem(cacheKey(uid)) || 'null');
        const age = Date.now() - cached?.at;
        if (age >= 0 && age < graceMs) return bound(verify(cached.info,cached.license,uid,email),cached.at);
      } catch { /* Unreadable cache grants no access. */ }
      return fresh;
    }
  },

  async validateLicense(key: string,email: string,uid: string) {
    const info = await this.check(uid,email,email);
    if (info.licenseStatus !== 'Active' || info.licenseKey !== key.trim().toUpperCase())
      return {isValid:false,error:'This key is invalid, expired, revoked or belongs to another account.'};
    return {isValid:true,licenseData:{key:info.licenseKey,planId:info.planId,expiryDate:info.expiryDate}};
  }
};
