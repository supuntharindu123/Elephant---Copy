# ElephantGuard Project Report Guide

## 1. Project Title
ElephantGuard: Real-Time Railway Elephant Detection and Warning System

## 2. Executive Summary
ElephantGuard is a real-time railway safety system designed to reduce train-elephant collisions. The project combines a React Native mobile application, an ESP32 receiver, Firebase cloud services, and local phone storage to detect elephant presence near railway tracks, calculate risk levels, and alert train drivers immediately.

The current project is not just a simple mobile app. It is a full IoT safety solution with these main parts:
- A mobile app for train drivers and system administrators.
- An ESP32 receiver that communicates through LoRa and Wi-Fi.
- Firebase Auth and Firestore for login and cloud notification storage.
- AsyncStorage for offline access, cached profiles, and pending sync data.
- GPS and Haversine distance calculation for real-time position monitoring.

This document summarizes the whole codebase so it can be reused as the basis of an individual final report.

## 3. Problem Statement
Railway lines that pass through wildlife areas face a serious risk of elephant collisions. A train driver may not be able to see an elephant in time, especially at night, in fog, or in long-distance track sections. If the warning reaches the driver too late, both human life and wildlife are at risk.

ElephantGuard addresses this problem by:
- Detecting elephants through a LoRa-based sensor network.
- Sending detections to an ESP32 receiver.
- Comparing train GPS and pillar GPS locations.
- Calculating distance and risk in real time.
- Warning the driver with strong visual and audio alerts.

## 4. Project Objectives
The main objectives of the project are:
- Detect elephant presence near railway pillars or track points.
- Show a live risk level to the train driver.
- Calculate distance between the train and the elephant/pillar location.
- Sync alert records to the cloud when internet is available.
- Support offline operation when network access is limited.
- Allow admin users to view and manage pillar alert records.
- Store user profile data such as name, train number, and phone number.

## 5. System Overview
The system has three major layers:

### 5.1 Mobile Application Layer
The mobile app is built with React Native and Expo. It provides:
- Authentication screens.
- Live dashboard for detection and distance monitoring.
- ESP32 connection management.
- Alerts page for stored detections.
- Profile editing and user management.

### 5.2 Edge Device Layer
The ESP32 receiver is the IoT edge device. It:
- Receives elephant detection packets from LoRa.
- Stores pillar state and alert status.
- Exposes HTTP endpoints for the mobile app.
- Calculates nearest pillar and risk.
- Returns GPS-based distance information.

### 5.3 Cloud and Storage Layer
Firebase and AsyncStorage provide persistent data handling:
- Firebase Auth handles online sign-in and sign-up.
- Firestore stores synced notifications.
- AsyncStorage stores offline auth data, profile data, ESP32 data, and pending sync queues.

## 6. User Roles
The project supports two main roles.

### 6.1 Train Driver
The driver is the primary user. The driver can:
- Sign in or sign up.
- View the dashboard.
- Monitor elephant alerts and distance.
- Check ESP32 connectivity.
- Edit personal profile information.

### 6.2 System Administrator
The admin role is detected from a predefined email list in the seed file. The admin can:
- Access the ESP32 device page.
- View all pillar alerts stored in Firestore.
- Delete single notifications or clear all alerts.
- Monitor the system as a controller.

## 7. Project Folder and File Structure
This section maps the repository into a report-friendly explanation.

### 7.1 Root Files
- `App.js`: Application entry point and navigation setup.
- `package.json`: Project dependencies and scripts.
- `README1.md`: Existing project blueprint and summary.
- `README2.md`: This report-focused project guide.
- `BUILD_APK.bat`: Android build helper script.
- `BUILD_iOS.bat`: iOS build helper script.
- `START_APP.bat`: Start script for the app.
- `FIRESTORE_SETUP.md`: Firebase Firestore setup guide.
- `FIRST_ALERTS_IMPLEMENTATION.md`: First alert storage feature notes.
- `TRAIN_NUMBER_CHANGE_UPDATE.md`: Train-specific alert handling update notes.
- `iOS_BUILD_GUIDE.md`: iOS build and distribution guide.

### 7.2 `assets/`
Contains media resources used by the app, including the alarm sound used for critical risk alerts.

### 7.3 `esp32/`
Contains the embedded system resources:
- `esp.info`: ESP32 receiver firmware source and hardware comments.
- `Test_Railway_Track_new.csv`: Railway track and pillar dataset used by the system.

### 7.4 `src/components/`
- `AlertCard.js`: Renders alert state cards for no data, safe state, monitoring, and active detection.
- `DistancePanel.js`: Shows phone-to-pillar distance, coordinates, and connection status.
- `RiskIndicator.js`: Displays risk level with color, animation, vibration, and alarm playback.

### 7.5 `src/config/`
- `firebaseConfig.js`: Firebase initialization, Firestore setup, and React Native auth persistence.

### 7.6 `src/context/`
- `AuthContext.js`: Global authentication state, user profile state, role detection, and auth actions.

### 7.7 `src/screens/`
- `LoginScreen.js`: Sign-in and sign-up interface.
- `DashboardScreen.js`: Live detection dashboard and GPS polling logic.
- `ESP32Screen.js`: ESP32 IP configuration, connection testing, and live status viewing.
- `FirstAlertsScreen.js`: Firestore-based pillar alerts page.
- `ProfileScreen.js`: User profile display, editing, logout, and profile image selection.

### 7.8 `src/seed/`
- `adminSeed.js`: Admin email list and default seed credentials used to identify admin users.

### 7.9 `src/services/`
- `authService.js`: Firebase authentication, profile storage, and offline auth caching.
- `distanceService.js`: Haversine calculation and continuous distance updates.
- `esp32ConnectionService.js`: Connection tests and status checks for the ESP32 device.
- `esp32Service.js`: GPS posting, response handling, and local ESP32 alert storage.
- `locationService.js`: GPS permission handling and current location acquisition.
- `notificationStorageService.js`: Local first-alert storage with pillar/train composite keys.
- `notificationSyncService.js`: Offline queue and Firestore sync service.

### 7.10 `src/theme/`
- `index.js`: Central design system for colors, fonts, spacing, shadows, radius, and responsive scaling.

### 7.11 `src/utils/`
- `haversine.js`: Distance calculation helpers used for location-based warnings.

## 8. Application Navigation Flow
The main app navigation is built in `App.js` using React Navigation.

### 8.1 Authentication Flow
1. The app starts with `AuthProvider`.
2. If the user is not authenticated, the Login screen is shown.
3. If the user is authenticated, the main tab navigator is shown.

### 8.2 Tab Structure
The tab bar contains different pages depending on the role:
- Dashboard: visible to normal drivers.
- ESP32: available to logged-in users.
- Alerts: shown for admin users.
- Profile: shown for logged-in users.

This role-based setup keeps the driver view simple while still giving the admin access to cloud alert management.

## 9. Core Functional Modules

### 9.1 Authentication Module
The authentication system is managed through `AuthContext.js` and `authService.js`.

Key behavior:
- Email and password sign-in.
- Sign-up with display name and train number.
- Offline login support using cached credentials.
- User profile refresh and update support.
- Role detection from the admin seed file.

### 9.2 Dashboard and Live Monitoring Module
`DashboardScreen.js` is the main operational screen.

Important behaviors:
- Requests GPS permissions.
- Reads the phone location with high accuracy.
- Validates GPS values before sending them.
- Posts the phone GPS to the ESP32 every 5 seconds.
- Receives elephant detection status and risk level.
- Starts local distance calculation when an elephant is detected.
- Vibrates the phone when the risk becomes high.
- Stores the first alert from each pillar and train combination.

### 9.3 ESP32 Connection Module
`ESP32Screen.js` and `esp32ConnectionService.js` handle manual device configuration.

Important behaviors:
- Save and reuse the ESP32 IP address.
- Test connectivity to `/status`.
- Load device info from `/`.
- Automatically refresh live status at intervals.
- Show online/offline status and basic device statistics.

### 9.4 Alerts Module
`FirstAlertsScreen.js` and `notificationSyncService.js` handle cloud alert management.

Important behaviors:
- Load all notifications from Firestore.
- Show timestamp, train number, risk level, distance, and pillar ID.
- Allow deleting one notification.
- Allow clearing all notifications.
- Refresh data from Firestore using pull-to-refresh.

### 9.5 Profile Module
`ProfileScreen.js` manages user details.

Important behaviors:
- Show user name, email, train number, phone number, and role.
- Support editing name, train number, and phone number.
- Support profile image selection from the device gallery.
- Show offline mode status when the user is using cached authentication.

### 9.6 Risk and Distance UI Module
The reusable UI components are important for the report because they define the live warning experience.

- `RiskIndicator.js` turns the risk state into a clear visual warning and plays an alarm for critical risk.
- `DistancePanel.js` shows the train-to-pillar distance using Haversine calculation and displays emergency warnings when the distance is very small.
- `AlertCard.js` summarizes elephant detection state and pillar information in a compact card.

## 10. Data Flow
The system works through a clear sequence:

1. An elephant detection is sent through LoRa to the ESP32 receiver.
2. The ESP32 stores the detection and exposes it through HTTP.
3. The phone app gets GPS from the device.
4. The app sends GPS coordinates to the ESP32 using `POST /gps`.
5. The ESP32 responds with elephant location, distance, and risk level.
6. The app shows the warning on the dashboard.
7. The app stores the first alert locally.
8. When internet is available, the alert is synced to Firestore.
9. Admin users can view and delete the synced notifications.

## 11. ESP32 API Summary
The app and firmware communicate through these endpoints:

### 11.1 `GET /`
Returns basic device information and readiness.

### 11.2 `GET /status`
Returns:
- Device online state.
- LoRa statistics.
- GPS freshness information.
- Active elephant alerts.
- Cached pillar and risk details.

### 11.3 `POST /gps`
The mobile app sends:
```json
{
  "lat": 6.93,
  "lon": 79.85,
  "accuracy": 12.5
}
```

The ESP32 responds with:
- `elephantDetected`
- `elephantLocation`
- `distance`
- `riskLevel`
- `allAlerts`

## 12. Storage and Sync Design

### 12.1 Firebase Auth
Used for online authentication and user session management.

### 12.2 Firestore
Stores synchronized alert documents in the `notifications` collection.

### 12.3 AsyncStorage
Used for offline-first features such as:
- Cached auth data.
- User profile data.
- Profile image URI.
- ESP32 last known data.
- ESP32 alert history.
- Pending notification sync queue.
- First notification per pillar and train.

### 12.4 Offline Sync Strategy
If the device is offline, notifications are saved locally first. When the network becomes available again, the sync service pushes pending alerts to Firestore automatically.

## 13. UI and Design System
The app uses a centralized theme in `src/theme/index.js`.

The design system includes:
- A deep green primary color palette.
- Amber accent colors for warning emphasis.
- Danger, warning, success, and info states.
- Shared spacing and radius constants.
- Responsive scaling based on screen size.
- Shadow definitions for card-based layouts.

This makes the app feel consistent across all screens and devices.

## 14. Important Implementation Ideas for the Report
If you are writing the final report, the strongest points to explain are:
- The project solves a real railway safety problem.
- It combines mobile, IoT, cloud, and offline storage technologies.
- It uses a role-based interface for driver and admin users.
- It calculates distance using the Haversine formula.
- It supports real-time warnings, vibration, and alarm playback.
- It keeps local data when internet is unavailable and syncs later.
- It stores alert history with pillar-and-train uniqueness so duplicate warnings are avoided.

## 15. Suggested Report Chapter Structure
You can use this project document as the base for your final report chapters:

1. Introduction.
2. Problem statement.
3. Project objectives.
4. Background and related technologies.
5. System architecture.
6. Hardware and software implementation.
7. Authentication and role management.
8. GPS and distance calculation.
9. Alert storage and cloud synchronization.
10. Testing and validation.
11. Future improvements.
12. Conclusion.

## 16. Technologies Used
- React Native.
- Expo.
- React Navigation.
- Firebase Auth.
- Firestore.
- AsyncStorage.
- Expo Location.
- Expo AV.
- Expo Sensors / Vibration.
- ESP32 firmware.
- LoRa communication.

## 17. Setup Summary
To run the project locally:
1. Install dependencies.
2. Configure Firebase project settings.
3. Ensure the ESP32 device is reachable on the same network.
4. Start the app using Expo.
5. Log in or sign up.
6. Open the dashboard and test the device connection.

## 18. Conclusion
ElephantGuard is a practical real-time safety system for railway environments. The codebase shows a complete end-to-end solution that covers user authentication, live GPS tracking, LoRa-based detection, risk calculation, offline support, cloud sync, and admin monitoring. This README2 file can be used as the main reference when preparing the final project report.