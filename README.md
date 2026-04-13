# 1095 Days: Fitness Tracker 

[![Expo](https://img.shields.io/badge/Expo-54.0.33-000020?logo=expo&logoColor=white)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React_Native-0.81.5-61DAFB?logo=react&logoColor=black)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> **1095 Days** is an offline-first, precision-engineered workout companion designed for dedicated athletes. Built to replace the traditional pen-and-paper notebook, it combines deep **Polar H10** heart rate integration with robust strength and cardio tracking.

---

## 🌟 Vision

Modern fitness apps often get in the way with social feeds, subscriptions, and mandatory cloud sync. **1095 Days** strips all that away. It focuses on the core loop: **Plan -> Record -> Review.** 

It is designed for the athlete who demands data reliability in environments with poor reception (like basement gyms or pools) and wants professional-grade physiological metrics without the fluff.

---

## ✨ Key Features

### 🏋️ Strength & Conditioning
*   **Flexible Workout Builder**: Create intricate templates for routines like PPL, Upper/Lower, or custom drills.
*   **Active Session UI**: A "gym-brain" friendly interface optimized for quick set, rep, and weight entry.
*   **Plate Calculator**: Automatically calculates barbell loads so you can focus on the lift, not the math.
*   **Smart Rest Timers**: Automated pop-up timers that trigger the moment a set is marked complete.
*   **Progressive Overload Tracking**: Instant access to your "Last Time" stats for every exercise to ensure you're always pushes your limits.

### 🫀 Polar H10 Integration
*   **Professional Grade Metrics**: Direct Bluetooth integration with the Polar H10 for ECG-accurate heart rate data.
*   **RR Intervals**: Captures high-precision RR interval data for Advanced HRV analysis.
*   **Live Metrics Engine**: Real-time calculation of physiological markers during your session.

### 📊 Advanced Analytics
Built on validated sports science research, the app provides:
*   **Calorie Burn (Keytel et al.)**: Gender and age-adjusted energy expenditure.
*   **VO2 Max Estimation (Uth–Sørensen)**: Cardiovascular capacity tracking using the Heart Rate Ratio method.
*   **Training Load (TRIMP)**: Quantification of cumulative physiological stress (Banister & Edwards).
*   **Heart Rate Recovery**: Automated 60-second post-workout recovery analysis (Cole et al.).

---

## 🛡️ Principles

*   **Privacy First**: No authentication, no accounts, and no social logins. Your data is yours.
*   **Offline-First**: 100% functionality without a data connection. 
*   **No Cloud Sync**: All workout history is stored securely and locally on your device.
*   **No Subscriptions**: A tool, not a service.

---

## 🛠 Tech Stack

*   **Framework**: [Expo](https://expo.dev) / [React Native](https://reactnative.dev)
*   **Language**: [TypeScript](https://www.typescriptlang.org/)
*   **State Management**: [Zustand](https://github.com/pmndrs/zustand)
*   **Connectivity**: [react-native-ble-plx](https://github.com/dotintent/react-native-ble-plx) for BLE sensor communication.
*   **UI/UX**: Custom themed components designed for high-contrast dark mode environments.

---

## 🚀 Getting Started

### Prerequisites
*   Node.js (v20+)
*   iOS/Android Simulator or Physical Device
*   CocoaPods (for iOS)

### Installation

1.  **Clone the repository**
    ```bash
    git clone https://github.com/yourusername/1095-days.git
    cd 1095-days
    ```

2.  **Install dependencies**
    ```bash
    npm install
    ```

3.  **Run the application**
    *   **iOS**: `npm run ios`
    *   **Android**: `npm run android`
    *   **Web**: `npm run web`

### Note on BLE & Native Code
This project uses native modules for Bluetooth communication. To run on a physical device or make changes to native configuration:
```bash
npx expo prebuild
```

---

## 📖 Scientific References
The metrics in this app are implemented based on the following peer-reviewed research:
*   *Keytel, L. R. et al. (2005)* - Energy expenditure from heart rate.
*   *Karvonen, M. J. et al. (1957)* - Heart Rate Reserve zones.
*   *Uth, N. et al. (2004)* - VO2 Max Heart Rate Ratio method.
*   *Cole, C. R. et al. (1999)* - Heart-rate recovery as a predictor of mortality.
*   *Banister, E. W. (1991)* - TRIMP Training Impulse model.

---

## 📄 License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

**1095 Days.** Commit to the journey. Trust the process.
