# Google Play Store Listing & Submission Guide: Office Boy Nexus

This document contains all details, descriptions, store settings, keystore credentials, and submission guidelines required to publish **Office Boy Nexus** (`com.officeboy.nexus`) on the Google Play Store Console.

---

## 1. App Identity & Package Details

| Parameter | Value | Notes |
| :--- | :--- | :--- |
| **App Name** | `Office Boy Nexus` | Play Store Title (max 30 chars) |
| **Package Name / Application ID** | `com.officeboy.nexus` | Production Unique Package Identifier |
| **Version Code** | `2` | Increment for future Play Store updates |
| **Version Name** | `1.0.1` | Semantic Version |
| **Target Android API** | Android 15 (API 36) | Compliant with Google Play 2026 requirements |
| **Minimum Android API** | Android 7.0 (API 24) | Compatible with 95%+ of active devices |
| **Architecture** | Universal (ARM64, ARMv7, x86_64) | Managed automatically via `.aab` |

---

## 2. Production Artifacts & Keystore Credentials

### Release Binaries:
- **Google Play App Bundle (`.aab`)**: [`release/officeboy-nexus-v1.0.1.aab`](file:///d:/FinGlow/Official/OBSS/Office%20Boy/office-boy/release/officeboy-nexus-v1.0.1.aab) *(Upload this file to Google Play Console)*
- **Direct Installation APK (`.apk`)**: [`release/officeboy-nexus-v1.0.1.apk`](file:///d:/FinGlow/Official/OBSS/Office%20Boy/office-boy/release/officeboy-nexus-v1.0.1.apk) *(For local testing and distribution)*

### Keystore Information:
> [!CAUTION]
> Store this keystore and password in a secure, backed-up location. If this keystore is lost without Google Play App Signing enabled, you will not be able to push app updates.

- **Keystore File**: [`release/officeboy-nexus.keystore`](file:///d:/FinGlow/Official/OBSS/Office%20Boy/office-boy/release/officeboy-nexus.keystore) (also present in `android/app/officeboy-nexus.keystore`)
- **Key Alias**: `officeboy-nexus`
- **Keystore Password**: `OfficeBoyNexus2026!`
- **Key Password**: `OfficeBoyNexus2026!`
- **Certificate Validity**: 10,000 days (Until February 2054)

### Certificate Fingerprints:
- **SHA-1**: `A7:A9:E2:C3:21:64:74:DA:AC:A3:5F:53:4D:EF:55:C1:0B:C8:B0:BE`
- **SHA-256**: `05:54:F4:7A:F9:08:FD:3B:3F:9A:F3:28:6F:91:B8:31:D6:13:39:1F:A5:46:1E:C0:48:BB:04:CD:92:65:85:E7`

---

## 3. Store Listing Copy (Copy-Paste Ready)

### App Title (Max 30 characters)
```text
Office Boy Nexus
```

### Short Description (Max 80 characters)
```text
Smart document logistics, bag tracking & physical intake companion for offices.
```

### Full Description (Up to 4,000 characters)
```text
Office Boy Nexus is the official companion application designed for modern CA firms, tax offices, logistics runners, and corporate document management teams. Seamlessly bridge your desktop workspace with field logistics through secure real-time physical document bag tracking and live status updates.

🌟 KEY FEATURES:

📦 Physical Document Bag & Challan Intake:
• Capture instant photos of physical intake bags, client document envelopes, and cover registers.
• Automated high-speed photo compression designed for low-bandwidth mobile networks.
• Generate instant traceable token numbers (e.g. BAG-3921) with rack and shelf custody allocation.

🔄 60-Second Desktop Sync & Pairing:
• Connect and pair with your desktop Office Boy software in seconds using secure 4-digit dynamic OTP verification.
• Zero password friction—instant encrypted session pairing.

🏷️ Shelf, Rack & Custody Management:
• Track document bag lifecycle stages: In Office, Under Work / With Accountant, Ready to Return, and Returned.
• Assign and update physical storage locations (Rack A, Shelf 1, Almirah Lockers) on the go.
• Log client handover signatures and return delivery proof photos right from your smartphone.

⚡ Cloudflare D1 & Supabase Cloud Sync:
• Offline-first resilient architecture: log bags and take photos without internet; records automatically sync the moment you reconnect.
• Biometric and PIN encryption protection for sensitive physical files.

🏢 Multi-Firm & Tenant Switcher:
• Seamlessly switch between branches, firms, or client companies with a single tap.

Office Boy Nexus empowers field executives, office runners, and administrative staff with unmatched speed, accountability, and security for physical document handling.
```

---

## 4. Google Play Console Categorization & Settings

| Console Section | Setting / Value |
| :--- | :--- |
| **App or Game** | App |
| **Free or Paid** | Free |
| **Category** | Business (Secondary: Productivity) |
| **Tags** | Document Management, Business, Logistics, Productivity, Tools |
| **Target Audience** | Ages 18 and over |
| **Ads Declaration** | No, my app does not contain ads |
| **News Apps** | No, this is not a news app |
| **COVID-19 Contact Tracing** | No |
| **Data Safety Declaration** | See Section 6 below |
| **Financial Features** | No financial transactions handled on device |

---

## 5. Privacy Policy & Hosting Guide

Google Play requires a publicly accessible HTTPS URL for your privacy policy before you can publish your app. We have provided ready-to-use documents and web files:

- **Markdown Source**: [`privacy_policy.md`](file:///d:/FinGlow/Official/OBSS/Office%20Boy/office-boy/privacy_policy.md)
- **Web-Ready HTML File**: [`public/privacy-policy.html`](file:///d:/FinGlow/Official/OBSS/Office%20Boy/office-boy/public/privacy-policy.html) and [`release/privacy-policy.html`](file:///d:/FinGlow/Official/OBSS/Office%20Boy/office-boy/release/privacy-policy.html)

### How to Host the Privacy Policy (Choose One):

1. **Option 1: FinGlow Domain / Existing Website (Recommended)**:
   - Upload `release/privacy-policy.html` to your server or website (e.g., `https://finglow.in/privacy-policy.html` or `https://app.finglow.in/privacy-policy.html`).
2. **Option 2: GitHub Pages (Free & Instant)**:
   - Enable GitHub Pages on your repository (`main` branch or `docs/` folder).
   - Your URL will be: `https://<your-username>.github.io/<repo-name>/privacy-policy.html`.
3. **Option 3: Free Cloud Host (Vercel / Netlify / Cloudflare Pages)**:
   - Deploy your repository or just the `public` folder with a single click.
   - You get an instant HTTPS URL: `https://officeboy-privacy.vercel.app/privacy-policy.html`.

### Where to Enter in Google Play Console:
1. Go to **Policy and programs > App content**.
2. Under **Privacy Policy**, click **Start** or **Manage**.
3. Paste your public Privacy Policy URL.
4. Click **Save**.

---

## 6. Google Play Reviewer App Access Instructions (Policy > App Access)

In the Google Play Console under **Policy and programs > App content > App access**:

Google requires working credentials or instructions so their automated bots and human reviewers can test all features of your application:

1. Select: **"All or some functionality is restricted"**
2. Click **"Add instructions"** (or **Manage**):
   - **Instruction name**: `Google Play Testing Access`
   - **Username / Email**: `guest.reviewer@officeboy.nexus`
   - **Password / OTP / PIN**: `2566`
   - **Any other instructions**:
     ```text
     Office Boy Nexus is an enterprise document logistics companion that normally pairs with a desktop workspace via a dynamic 60-second OTP.

     For Google Play review and testing:
     1. On the login screen, tap the amber button: "Continue as Guest (Reviewer Demo)" - OR -
     2. Enter Email: guest.reviewer@officeboy.nexus with 4-Digit Code / PIN: 2566, then tap "Connect & Sync Companion".

     This immediately bypasses desktop pairing and opens the active logistics runner dashboard with pre-populated dummy client document bags, custody statuses (In Office, With Accountant, Ready to Return, Returned), rack and shelf storage management, and enables testing the Camera feature for taking bag intake photos.

     3. Subscription & In-App Purchases:
     The application provides an automatic, complimentary 100% Free Demo Plan (₹0 / unlimited testing) for all reviewer and demo accounts. No payment, UPI transfer, or financial transaction is required.
     ```

---

## 7. Android Permissions Justifications

The Google Play Console requires explanations for sensitive permissions:

1. **`android.permission.CAMERA`**:
   - *Console Justification*: "Office Boy Nexus uses the camera solely to take intake photographs of physical document bags, bundles, cover challans, and delivery handover proof. Photos are saved directly to the firm's private document records."
2. **`android.permission.INTERNET`**:
   - *Console Justification*: "Required to synchronize document bag statuses, custody locations, and pairing OTP tokens with the firm's private cloud database."
3. **`android.permission.ACCESS_NETWORK_STATE`**:
   - *Console Justification*: "Used to detect network connectivity and manage the offline sync queue automatically."

---

## 8. Data Safety Questionnaire Guide

In the **App Content > Data Safety** section on Google Play Console:

1. **Does your app collect or share user data?**
   - Select: **Yes**
2. **Is all user data collected encrypted in transit?**
   - Select: **Yes** (HTTPS TLS 1.3 enforced for cloud synchronization).
3. **Do you provide a way for users to request data deletion?**
   - Select: **Yes** (Account deletion and firm record removal available via desktop admin portal).
4. **Data Types Collected**:
   - **Photos and Videos**: Photos (Physical document bag and delivery proof photos).
     - Purpose: *App functionality*.
     - Linked to user: *Yes* (Linked to the staff runner account).
   - **User Information**: Email address and Name (For pairing and audit logging).
     - Purpose: *Account management, App functionality*.
   - **No Financial Info, Health Info, SMS, or Contacts collected.**

---

## 9. Graphics & Asset Requirements Checklist

| Asset | Dimensions | Requirement | Asset in Workspace |
| :--- | :--- | :--- | :--- |
| **App Icon** | 512 x 512 px (PNG, 32-bit color) | Square, transparent or solid `#235a94` background | Derived from [`public/m-1.png`](file:///d:/FinGlow/Official/OBSS/Office%20Boy/office-boy/public/m-1.png) |
| **Feature Graphic** | 1024 x 500 px (PNG/JPEG) | Brand banner displayed at top of Play Store listing | Recommended: Office Boy logo on `#235a94` with tagline |
| **Phone Screenshots** | Min 2, max 8 screenshots (16:9 or 9:16 portrait) | Min 320px, max 3840px (e.g. 1080 x 2400) | Capture screens: Login (Email & OTP), Dashboard, Inward Camera Modal, Bags Vault |

---

## 10. Step-by-Step Google Play Console Submission Steps

1. **Log in to Play Console**: Go to [play.google.com/console](https://play.google.com/console).
2. **Create App**:
   - Name: `Office Boy Nexus`
   - Default language: `English (United States)` or `English (India)`
   - App or Game: `App`, Free or Paid: `Free`
3. **Set Up Store Presence**:
   - Open **Store presence > Main store listing**.
   - Copy & paste Title, Short Description, and Full Description from **Section 3**.
   - Upload App Icon (512x512) and Feature Graphic (1024x500).
   - Upload at least 2 phone screenshots.
4. **Complete Policy & App Content Tasks**:
   - Complete **Privacy Policy** URL (e.g., firm website privacy policy link).
   - Complete **Content Rating Questionnaire** (Result will be *Everyone / PEGI 3*).
   - Complete **Target Audience** (18+).
   - Complete **Data Safety** questionnaire using **Section 6**.
5. **Create Production Release**:
   - Navigate to **Production > Releases > Create new release**.
   - Upload the `.aab` file: [`release/officeboy-nexus-v1.0.0.aab`](file:///d:/FinGlow/Official/OBSS/Office%20Boy/office-boy/release/officeboy-nexus-v1.0.0.aab).
   - Release name: `1.0.0`
   - Release notes:
     ```text
     Initial production release of Office Boy Nexus:
     - Real-time physical document bag intake logging with camera
     - 60-second OTP pairing with Office Boy desktop
     - Offline sync and shelf custody tracking
     ```
6. **Review and Roll Out**: Click **Review release** and **Start rollout to Production** (or Internal Testing first).
