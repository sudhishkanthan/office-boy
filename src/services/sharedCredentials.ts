export async function readSharedCredentials() {
  if (window.electronAPI?.loadCredentials) {
    try {
      const res = await window.electronAPI.loadCredentials();
      const currentFb = localStorage.getItem('firebase-config');
      const currentD1 = localStorage.getItem('cloudflare-d1-config');

      if (res && res.success && res.data) {
        const { firebaseConfig, d1Config, supabaseConfig } = res.data;
        const targetD1 = d1Config || supabaseConfig;
        if (firebaseConfig) {
          const fbStr = JSON.stringify(firebaseConfig);
          if (currentFb !== fbStr) {
            localStorage.setItem('firebase-config', fbStr);
          }
        }
        if (targetD1) {
          const d1Str = JSON.stringify(targetD1);
          if (currentD1 !== d1Str) {
            localStorage.setItem('cloudflare-d1-config', d1Str);
          }
        }
      } else if (res && res.success && !res.data) {
        // Shared store is empty, but we have credentials locally. Migrate them.
        if (currentFb && currentD1 && window.electronAPI.saveCredentials) {
          try {
            console.log("Migrating existing local Cloudflare D1 credentials to shared credentials.json store...");
            await window.electronAPI.saveCredentials({
              firebaseConfig: JSON.parse(currentFb),
              d1Config: JSON.parse(currentD1)
            });
          } catch (e) {}
        }
      }
      return res;
    } catch (e) {
      console.error("Error syncing shared credentials:", e);
    }
  }
}
