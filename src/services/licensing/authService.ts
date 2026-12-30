import { auth, googleProvider } from '../../lib/firebase';
import { signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { LICENSING_CONFIG } from './config';

export const authService = {
  /**
   * Triggers Google Sign In popup
   */
  async loginWithGoogle(): Promise<{ email: string; name: string; uid: string; photoURL?: string }> {
    if (!auth) {
      throw new Error("Firebase Auth is not initialized. Please verify configuration.");
    }
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    if (!user.email) {
      throw new Error("Google account does not have a verified email address.");
    }
    return {
      email: user.email.toLowerCase(),
      name: user.displayName || 'Google User',
      uid: user.uid,
      photoURL: user.photoURL || undefined
    };
  },

  /**
   * Signs the current user out of Firebase
   */
  async logout(): Promise<void> {
    if (auth) {
      await signOut(auth);
    }
    localStorage.removeItem('remembered-user');
    localStorage.removeItem('remembered-user-id');
  },

  /**
   * Helper to verify if an email belongs to the developer super admins
   */
  isSuperAdmin(input: any): boolean {
    if (!input) return false;
    
    const whitelisted = [
      'sudhishkenth@gmail.com',
      'nasasabraish@gmail.com'
    ];
    
    if (typeof input === 'string') {
      const cleanStr = input.toLowerCase().trim();
      return whitelisted.some(adminEmail => {
        const cleanAdmin = adminEmail.toLowerCase().trim();
        return cleanStr === cleanAdmin || cleanStr.includes(cleanAdmin);
      });
    }

    const email = (input.email || '').toLowerCase().trim();
    const id = (input.id || '').toLowerCase().trim();
    const username = (input.username || '').toLowerCase().trim();

    return whitelisted.some(adminEmail => {
      const cleanAdmin = adminEmail.toLowerCase().trim();
      return (
        email.includes(cleanAdmin) ||
        id.includes(cleanAdmin) ||
        username.includes(cleanAdmin)
      );
    });
  },

  /**
   * Get currently signed in firebase user details
   */
  getCurrentUser(): { email: string; name: string; uid: string; photoURL?: string } | null {
    const user = auth?.currentUser;
    if (!user || !user.email) return null;
    return {
      email: user.email.toLowerCase(),
      name: user.displayName || 'Google User',
      uid: user.uid,
      photoURL: user.photoURL || undefined
    };
  }
};
