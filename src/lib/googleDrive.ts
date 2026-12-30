import { getFirebaseConfig } from './firebase';

let refreshPromise: Promise<string | null> | null = null;

export const getValidGoogleToken = async (): Promise<string | null> => {
  const token = localStorage.getItem('google-access-token');
  const timestamp = localStorage.getItem('google-token-timestamp');
  
  if (!token) return null;
  
  if (!timestamp) {
    localStorage.setItem('google-token-timestamp', Date.now().toString());
    return token;
  }
  
  // Tokens are valid for 1 hour. Refresh if older than 50 minutes (3,000,000 ms)
  const isExpired = Date.now() - parseInt(timestamp, 10) > 50 * 60 * 1000;
  
  if (isExpired) {
    if (refreshPromise) {
      return refreshPromise;
    }
    
    refreshPromise = (async () => {
      console.log("Google token expired, attempting silent refresh...");
      try {
        const config = getFirebaseConfig();
        if (config && (window as any).electronAPI?.startGoogleSignIn) {
          const userProfile = await (window as any).electronAPI.startGoogleSignIn({ config, silent: true });
          if (userProfile && userProfile.googleAccessToken) {
            localStorage.setItem('google-access-token', userProfile.googleAccessToken);
            localStorage.setItem('google-token-timestamp', Date.now().toString());
            if (userProfile.email) localStorage.setItem('google-auth-email', userProfile.email);
            if (userProfile.name) localStorage.setItem('google-auth-name', userProfile.name);
            return userProfile.googleAccessToken;
          }
        }
      } catch (e) {
        console.error("Silent Google token refresh failed:", e);
      } finally {
        refreshPromise = null;
      }
      return null;
    })();
    
    return refreshPromise;
  }
  
  return token;
};
