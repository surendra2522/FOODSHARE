# FoodShareAI - Native Android Application

This directory contains the native Android project for **FoodShareAI**, generated with Capacitor to ensure 100% UI/UX parity, color accuracy, branding alignment, feature completeness, and API synchronization with the FoodShareAI web application.

---

## 📱 Application Architecture & Android Specs

| Specification | Configuration |
| :--- | :--- |
| **App Name** | FoodShareAI |
| **Package Name / Application ID** | `com.foodshareai.app` |
| **Target SDK / API Level** | Android 14 (API Level 34) |
| **Minimum SDK Level** | Android 5.1 (API Level 22) |
| **Primary Theme Accent** | Emerald `#059669` / Dark Slate `#0F172A` |
| **Permissions** | Internet, Camera, Fine/Coarse Location, Storage, Notifications |

---

## 🛠️ How to Build and Run the Android App

### Prerequisites
- **Node.js** v18+ and `npm`
- **Android Studio** (Hedgehog / Iguana or higher)
- **Android SDK** (API Level 34)
- **Java Development Kit (JDK)** 17

---

### Step-by-Step Build Instructions

1. **Build Web Application Distribution Bundle:**
   ```bash
   cd frontend
   npm run build
   ```

2. **Sync Web Build with Native Android Workspace:**
   ```bash
   npx cap sync android
   ```

3. **Open Project in Android Studio:**
   ```bash
   npx cap open android
   ```

4. **Build APK / Bundle via Command Line (Alternative):**
   ```bash
   cd android
   ./gradlew assembleDebug
   ```
   The compiled debug APK will be located at:
   `frontend/android/app/build/outputs/apk/debug/app-debug.apk`

---

## 🎨 UI/UX Parity & Features Checklist

- ✅ **Authentication & Security:** Firebase Auth & JWT Bearer token login, register, and password recovery.
- ✅ **Donor Portal & Food Donation:** Dynamic camera/gallery upload, AI expiry classification, pickup location tagging.
- ✅ **NGO / Charity Claim System:** Real-time food claim feed, donor contact details, and pickup scheduling.
- ✅ **Admin Console:** User management, platform analytics, system metrics, and audit exports.
- ✅ **Analytics & Impact:** Interactive visual charts matching web dashboard colors (`#059669`, `#0F172A`).
- ✅ **Load Testing Module:** Access to full 300 Virtual User telemetry simulation and report exporter.
