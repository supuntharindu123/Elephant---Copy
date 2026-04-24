# ElephantGuard Website Blueprint (From Full Project Review)

## 1. Project Summary
ElephantGuard is a railway safety system that detects elephant presence near railway tracks and alerts train drivers in real time. The current codebase is a React Native (Expo) mobile app connected to an ESP32 receiver (LoRa + WiFi API) and Firebase.

Core goal:
- Prevent train-elephant collisions.
- Continuously track train (phone GPS) and detected elephant/pillar location.
- Calculate distance and risk level.
- Alert drivers and synchronize alert records to cloud.

This README is a complete website-development guide derived from all folders/files in this repository.

## 2. Existing System Architecture (Current App)

### 2.1 Components
- Mobile App (React Native/Expo): login, dashboard, ESP32 status, alerts, profile.
- ESP32 Receiver Firmware: receives LoRa packets, runs HTTP API (`/`, `/status`, `/gps`), computes Haversine distance and risk.
- Firebase:
  - Auth for user sign-in/sign-up.
  - Firestore for cloud notifications.
- Local storage (AsyncStorage): offline auth cache, profile data, pending sync queue, local alert history.

### 2.2 Data Flow
1. LoRa sender detects elephant and sends JSON to ESP32 receiver.
2. ESP32 stores/updates pillar state and exposes current status through HTTP.
3. Mobile app sends train phone GPS to ESP32 (`POST /gps`) every ~5s.
4. ESP32 responds with nearest elephant data, distances, and risk.
5. Mobile app shows risk UI + alarms and stores first-alert notifications.
6. Notifications are queued offline and synced to Firestore when online.

## 3. Functional Modules Found in Code

### 3.1 Authentication and Roles
- Email/password login and registration.
- Offline sign-in fallback using cached credentials.
- Roles:
  - Admin (email-based seed) gets admin views.
  - Driver (regular user) gets operational views.

### 3.2 Dashboard (Driver Safety View)
- Live GPS and ESP32 polling.
- Elephant detection state:
  - No data / monitoring / elephant detected / elephant left.
- Risk indicator (`critical`, `high`, `medium`, `low`, `none`).
- Audio + vibration for critical risk.
- Distance panel based on Haversine between phone GPS and pillar GPS.

### 3.3 ESP32 Management View
- Configure ESP32 IP.
- Test connection and fetch device status.
- View live system information and active alerts.

### 3.4 Alerts Management
- Notification queue and Firestore sync service.
- Admin view to list all Firestore alerts.
- Delete one/all notifications from Firestore.

### 3.5 Profile and Driver Metadata
- Driver profile info (name, train number, phone).
- Editable profile details.
- Local profile image.

## 4. ESP32 API Contract (Important for Website)
Website should use the same API semantics as mobile app.

### 4.1 `GET /`
Returns device info and basic readiness.

### 4.2 `GET /status`
Returns:
- Device online state.
- LoRa statistics.
- Phone GPS freshness.
- Active elephant alerts list.
- Cached nearest elephant/risk.

### 4.3 `POST /gps`
Input JSON:
```json
{
  "lat": 6.93,
  "lon": 79.85,
  "accuracy": 12.5
}
```
Response includes:
- `elephantDetected`
- `elephantLocation` (pillar data + behavior + group + counts)
- `distance` (m/km)
- `riskLevel`
- `allAlerts`

## 5. Database and Sync Model

### 5.1 Firestore Collection
- `notifications` collection stores synced detections.

Typical fields:
- `userId`, `userEmail`
- `pillarId`, `pillarName`
- `trainNumber`
- `riskLevel`
- `distance`
- `timestamp`, `localTimestamp`, `syncedAt`
- location and device info

### 5.2 Offline-first Behavior
- Pending notifications are stored locally first.
- Sync runs automatically when network is available.
- Website should maintain similar reliability using a queue/retry strategy (for example service worker + IndexedDB if PWA).

## 6. ESP32 Dataset Understanding

### 6.1 CSV Track Data
`esp32/Test_Railway_Track_new.csv` contains track path points with pillar anchors and front/back distance metadata.

### 6.2 Firmware Logic Highlights
`esp32/esp.info` implements:
- LoRa receiver + ACK mechanism.
- GPS validation and staleness checks.
- Haversine calculations.
- Risk logic by distance + elephant behavior/group.
- WiFi reconnect and CORS-enabled web server.

## 7. Website Product Vision
Build a responsive web platform with two main user experiences:

### 7.1 Driver Console (Operational)
- Login/logout.
- Live dashboard with map + distance + risk card.
- Real-time alerts panel.
- Device health indicators (ESP32 online/offline, GPS freshness).
- Emergency UX (high-contrast warning states + alarm controls).

### 7.2 Admin Console (Control + Analytics)
- Global notifications table (search/filter/export).
- Device/pillar overview.
- Historic trends (alerts by date, risk distribution, hotspots).
- User/train management.

## 8. Website IA from PDF Outline (Recovered Metadata)
The provided PDF text stream is compressed, but slide outline metadata indicates these pages:
- Home
- Domain
- Milestones
- Documents
- Presentations (Slides)
- About Us
- Contact Us

Recommended website structure:
1. Home
2. Domain (problem, context, safety impact)
3. Milestones (project timeline)
4. Documents (reports, specs)
5. Presentations
6. About Us
7. Contact Us
8. Live System (Driver/Admin app portal)

## 9. Recommended Web Tech Stack

### 9.1 Frontend
- Next.js (App Router) or React + Vite.
- UI: Tailwind CSS + component library.
- State/data: React Query + Zustand/Context.
- Maps: Leaflet or Mapbox.
- Charts: Recharts/ECharts.

### 9.2 Backend
- Firebase-first approach (fastest path):
  - Firebase Auth for web login.
  - Firestore queries for alerts.
  - Cloud Functions optional for aggregation.
- Optional Node API gateway:
  - Proxy ESP32 calls.
  - Add audit logs and role checks.

## 10. Website Feature Backlog (Build Order)

### Phase 1: Foundation
1. Web auth (driver/admin role).
2. Dashboard shell and layout.
3. Firestore notifications listing.

### Phase 2: Live Operations
1. ESP32 connect/status panel.
2. GPS -> `/gps` polling workflow in web.
3. Live risk card and alert feed.

### Phase 3: Admin and Analytics
1. Global alert filtering and delete controls.
2. Trend charts + per-pillar views.
3. Export and reporting pages.

### Phase 4: Public Project Website
1. Home/Domain/Milestones/Documents/Slides/About/Contact pages.
2. Project team and outcomes.
3. Embedded live status widgets (optional).

## 11. UI/UX Requirements for Web Version
- Mobile-first responsive design (desktop + tablet + phone).
- Strong risk-state color language:
  - Critical = red
  - High = orange
  - Medium = amber
  - Low = green
- Accessible text contrast and keyboard navigation.
- Real-time refresh without full page reload.
- Clear offline/online status indicators.

## 12. Security and Reliability Checklist
- Enforce role-based access for admin pages.
- Restrict Firestore reads/writes by user role and ownership.
- Validate all GPS and device inputs server-side.
- Implement retry/backoff for ESP32 network calls.
- Keep audit trail for notification deletion.

## 13. Folder-to-Website Mapping (Current -> Future)
- Mobile screens -> web pages/components
  - LoginScreen -> Auth pages
  - DashboardScreen -> Live operations dashboard
  - ESP32Screen -> Device management page
  - FirstAlertsScreen -> Alerts center
  - ProfileScreen -> Account settings
- Services -> web service layer
  - authService -> web auth module
  - esp32Service / esp32ConnectionService -> device API client
  - notificationSyncService -> cloud sync/realtime module

## 14. Suggested Web Route Plan
- `/` : Home
- `/domain`
- `/milestones`
- `/documents`
- `/presentations`
- `/about`
- `/contact`
- `/app/login`
- `/app/dashboard`
- `/app/device`
- `/app/alerts`
- `/app/profile`
- `/app/admin/analytics`

## 15. Immediate Next Step
Start with a web MVP that reproduces the current mobile app behavior first (auth + live dashboard + alerts + profile), then add public project pages and analytics.

This strategy minimizes risk and reuses existing proven logic from this codebase.