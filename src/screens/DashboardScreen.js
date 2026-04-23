import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Alert,
  TouchableOpacity,
  Platform,
  Vibration,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import AlertCard from "../components/AlertCard";
import DistancePanel from "../components/DistancePanel";
import RiskIndicator from "../components/RiskIndicator";

import AsyncStorage from "@react-native-async-storage/async-storage";

import locationService from "../services/locationService";
import esp32Service from "../services/esp32Service";
import distanceService from "../services/distanceService";
import authService from "../services/authService";
import notificationStorageService from "../services/notificationStorageService";
import notificationSyncService from "../services/notificationSyncService";
import { AuthContext } from "../context/AuthContext";

const ESP32_IP_KEY = "esp32_ip";
import {
  COLORS,
  FONTS,
  SPACING,
  RADIUS,
  SHADOWS,
  COMMON,
  moderateScale,
  SCREEN,
} from "../theme";

export default function DashboardScreen({ navigation }) {
  const [esp32Data, setEsp32Data] = useState(null);
  const [distance, setDistance] = useState(null);
  const [trainLocation, setTrainLocation] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [gpsEnabled, setGpsEnabled] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [unsyncedCount, setUnsyncedCount] = useState(0);
  const [syncStatus, setSyncStatus] = useState(null);
  const [esp32Status, setEsp32Status] = useState(null);
  const [esp32Distances, setEsp32Distances] = useState(null);
  const [elephantPillarName, setElephantPillarName] = useState(null);
  const [esp32Loading, setEsp32Loading] = useState(true);

  const [esp32Connected, setEsp32Connected] = useState(false);
  const [consecutiveFailures, setConsecutiveFailures] = useState(0);

  const gpsIntervalRef = useRef(null);
  const consecutiveFailuresRef = useRef(0);

  const { user, userProfile } = React.useContext(AuthContext);

  // Mock user name (replace with actual logged-in user)
  const userName = user?.displayName || "Sir!";

  useEffect(() => {
    initializeGPS();
    const clockInterval = startClock();
    loadUnsyncedCount();

    // Start sending GPS to ESP32 immediately (background polling)
    startGPSPolling();

    // Listen for ESP32 incoming data
    const unsubscribeESP32 = esp32Service.addListener(async (data) => {
      setEsp32Data(data);
      setEsp32Loading(false);

      if (data.distance) {
        setEsp32Distances(data.distance);
      }

      if (data.elephantLocation && data.elephantLocation.pillarName) {
        setElephantPillarName(data.elephantLocation.pillarName);
      }

      await saveNotification(data);

      if (data.elephantDetected && data.elephantLocation) {
        distanceService.startCalculation(data.elephantLocation);
      }

      if (data.elephantLeft) {
        setDistance(null);
        setEsp32Distances(null);
        setElephantPillarName(null);
      }
    });

    // Listen for distance updates
    const unsubscribeDistance = distanceService.addListener(
      (dist, trainLoc, elephantLoc) => {
        setDistance(dist);
        setTrainLocation(trainLoc);
      },
    );

    loadStoredData();

    return () => {
      unsubscribeESP32();
      unsubscribeDistance();
      distanceService.stopCalculation();
      if (gpsIntervalRef.current) clearInterval(gpsIntervalRef.current);
      clearInterval(clockInterval);
    };
  }, []);

  // Load ESP32 status periodically
  useEffect(() => {
    loadESP32Status();
    const statusInterval = setInterval(loadESP32Status, 30000); // Every 30 seconds
    return () => clearInterval(statusInterval);
  }, []);

  const startClock = () => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return interval;
  };

  const getESP32IP = async () => {
    const stored = await AsyncStorage.getItem(ESP32_IP_KEY);
    return stored || "192.168.4.1";
  };

  const startGPSPolling = async () => {
    const pollLocation = async () => {
      const location = await locationService.getCurrentLocation();
      if (!location) return;

      // Validate GPS coordinates before sending
      const { latitude, longitude, accuracy } = location;
      if (
        latitude == null || longitude == null ||
        latitude === 0 || longitude === 0 ||
        latitude < -90 || latitude > 90 ||
        longitude < -180 || longitude > 180 ||
        isNaN(latitude) || isNaN(longitude)
      ) {
        return; // skip invalid GPS reading
      }

      setTrainLocation(location);

      // Update distanceService with fresh phone GPS for Haversine calculation
      distanceService.updateTrainLocation(location);

      try {
        const ip = await getESP32IP();
        const response = await esp32Service.sendGPS(
          ip,
          latitude,
          longitude,
          accuracy,
        );

        if (response && response.status === "success") {
          // Reset failure counter on success
          consecutiveFailuresRef.current = 0;
          setConsecutiveFailures(0);
          setEsp32Connected(true);

          // Validate response has expected fields
          const esp32Data = {
            elephantDetected: response.elephantDetected === true,
            elephantLocation: response.elephantLocation || null,
            distance: response.distance || null,
            riskLevel: response.riskLevel || "none",
            status: response.status,
            timestamp: new Date().toISOString(),
          };

          // Validate elephant location GPS if present
          if (esp32Data.elephantLocation) {
            const eLat = esp32Data.elephantLocation.lat ?? esp32Data.elephantLocation.latitude;
            const eLon = esp32Data.elephantLocation.lon ?? esp32Data.elephantLocation.longitude;
            if (!eLat || !eLon || eLat === 0 || eLon === 0 ||
                eLat < -90 || eLat > 90 || eLon < -180 || eLon > 180) {
              esp32Data.elephantLocation = null;
              esp32Data.elephantDetected = false;
            }
          }

          if (response.elephantDetected === false) {
            esp32Data.elephantLeft = true;
          }

          // Vibrate phone when risk is high
          if (response.riskLevel === "high") {
            Vibration.vibrate([0, 500, 200, 500]);
          }

          esp32Service.processData(esp32Data);
        }
      } catch (error) {
        // Track consecutive failures
        consecutiveFailuresRef.current += 1;
        setConsecutiveFailures(consecutiveFailuresRef.current);
        if (consecutiveFailuresRef.current >= 3) {
          setEsp32Connected(false);
        }
      }
    };

    pollLocation();
    gpsIntervalRef.current = setInterval(pollLocation, 5000);
  };

  const initializeGPS = async () => {
    const allowed = await locationService.requestPermissions();
    setGpsEnabled(allowed);

    if (!allowed) {
      Alert.alert(
        "GPS Required",
        "GPS access is required to calculate train-elephant distances.",
        [{ text: "OK" }],
      );
    }
  };

  const loadStoredData = async () => {
    const stored = await esp32Service.getStoredData();
    if (stored) {
      setEsp32Data(stored);

      if (stored.elephantDetected && stored.elephantLocation) {
        distanceService.startCalculation(stored.elephantLocation);
      }
    }
  };

  const loadUnsyncedCount = async () => {
    try {
      const status = await notificationSyncService.getSyncStatus();
      setUnsyncedCount(status.pendingCount);
      setSyncStatus(status);
    } catch (error) {
      console.error("Error loading unsynced count:", error);
      setUnsyncedCount(0);
    }
  };

  const loadESP32Status = async () => {
    try {
      const ip = await getESP32IP();
      const status = await esp32Service.getStatus(ip);
      setEsp32Status(status);
    } catch (error) {}
  };

  const saveNotification = async (data) => {
    try {
      // Only save if elephant is detected and not already left
      if (
        data.elephantDetected &&
        !data.elephantLeft &&
        data.elephantLocation
      ) {
        // Get the most current train number - refresh profile to ensure latest data
        let trainNumber = userProfile?.trainNumber || "";

        // If train number is empty, try to fetch it fresh from auth service
        if (!trainNumber && user?.uid) {
          try {
            const freshProfile = await authService.getUserProfile(user.uid);
            trainNumber = freshProfile?.trainNumber || "";
          } catch (err) {
            console.error("Error fetching fresh profile:", err);
          }
        }

        const notificationData = {
          elephantDetected: data.elephantDetected,
          elephantLeft: data.elephantLeft,
          riskLevel: data.riskLevel,
          distance: distance,
          elephantLocation: data.elephantLocation,
          trainLocation: trainLocation,
          userId: user?.uid,
          trainNumber: trainNumber, // Use refreshed train number
          timestamp: data.timestamp,
          deviceInfo: {
            platform: Platform.OS,
          },
        };

        // Get pillar identifier
        const pillarIdentifier =
          data.elephantLocation?.pillarId || data.elephantLocation?.pillarName;

        if (pillarIdentifier) {
          // Check if this pillar with current train already has a notification
          const hasNotification =
            await notificationStorageService.hasNotificationFromPillar(
              pillarIdentifier,
              trainNumber,
            );

          if (!hasNotification) {
            // Save first notification from this pillar with current train
            await notificationStorageService.saveFirstNotification(
              notificationData,
            );
          }
        }
      }

      await loadUnsyncedCount();
    } catch (error) {
      console.error("Error in saveNotification:", error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await initializeGPS();
    await loadStoredData();
    await loadUnsyncedCount();
    await loadESP32Status();
    setRefreshing(false);
  };

  // Risk calculation - use ESP32 risk level directly
  const getRiskLevel = () => {
    if (!esp32Data) return null;

    if (esp32Data.elephantLeft) return "none";

    // Use risk level calculated by ESP32 (based on distance + behavior + group)
    if (esp32Data.riskLevel) return esp32Data.riskLevel;

    return null;
  };

  const riskLevel = getRiskLevel();

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header Card */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting}>Hello,</Text>
            <Text style={styles.userName}>{userName}</Text>
            <Text style={styles.dateTime}>
              {currentTime.toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}{" "}
              •{" "}
              {currentTime.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          </View>
          <View style={[styles.gpsBadge, gpsEnabled && styles.gpsBadgeActive]}>
            <Ionicons
              name={gpsEnabled ? "location" : "location-outline"}
              size={moderateScale(14)}
              color={gpsEnabled ? COLORS.textInverse : COLORS.textTertiary}
            />
            <Text style={[styles.gpsText, gpsEnabled && styles.gpsTextActive]}>
              {gpsEnabled ? "GPS Active" : "GPS Off"}
            </Text>
          </View>
        </View>

        {/* Risk Indicator */}
        {riskLevel && <RiskIndicator riskLevel={riskLevel} />}

        {/* ESP32 Loading */}
        {esp32Loading && (
          <View style={styles.loadingCard}>
            <Ionicons
              name="radio-outline"
              size={moderateScale(24)}
              color={COLORS.info}
            />
            <View style={{ marginLeft: SPACING.md }}>
              <Text style={styles.loadingTitle}>Connecting to ESP32...</Text>
              <Text style={styles.loadingSubtext}>Waiting for response</Text>
            </View>
          </View>
        )}

        {/* Distance Panel */}
        {!esp32Loading &&
          esp32Data?.elephantDetected &&
          !esp32Data.elephantLeft && (
            <DistancePanel
              distance={distance}
              trainLocation={trainLocation}
              elephantLocation={esp32Data.elephantLocation}
              gpsEnabled={gpsEnabled}
              esp32Distances={esp32Distances}
              elephantPillarName={elephantPillarName}
              esp32Connected={esp32Connected}
            />
          )}

        {/* Alert Card */}
        {!esp32Loading && (
          <AlertCard
            esp32Data={esp32Data}
            distance={distance}
            elephantPillarName={elephantPillarName}
          />
        )}

        {/* System Info */}
        <View style={styles.infoCard}>
          <View style={styles.infoHeader}>
            <Ionicons
              name="information-circle-outline"
              size={moderateScale(18)}
              color={COLORS.primary}
            />
            <Text style={styles.infoTitle}>System Information</Text>
          </View>
          <View style={styles.infoDivider} />

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Last Update</Text>
            <Text style={styles.infoValue}>
              {currentTime.toLocaleTimeString()}
            </Text>
          </View>

          {trainLocation &&
            trainLocation.latitude != null &&
            trainLocation.longitude != null && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Train Location</Text>
                <Text style={styles.infoValueMono}>
                  {Number(trainLocation.latitude).toFixed(6)},{" "}
                  {Number(trainLocation.longitude).toFixed(6)}
                </Text>
              </View>
            )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollView: { flex: 1 },
  contentContainer: { padding: SPACING.base, paddingBottom: SPACING["2xl"] },

  // Header
  header: {
    ...COMMON.card,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.base,
  },
  headerLeft: { flex: 1 },
  greeting: { ...FONTS.body, color: COLORS.textTertiary },
  userName: {
    fontSize: moderateScale(22),
    fontWeight: "800",
    color: COLORS.primary,
    letterSpacing: -0.3,
  },
  dateTime: { ...FONTS.caption, marginTop: SPACING.xs },
  gpsBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  gpsBadgeActive: {
    backgroundColor: COLORS.success,
    borderColor: COLORS.success,
  },
  gpsText: {
    fontSize: moderateScale(12),
    fontWeight: "600",
    color: COLORS.textTertiary,
  },
  gpsTextActive: { color: COLORS.textInverse },

  // Loading Card
  loadingCard: {
    ...COMMON.card,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: SPACING.base,
    borderWidth: 1.5,
    borderColor: COLORS.infoLight,
  },
  loadingTitle: {
    fontSize: moderateScale(15),
    fontWeight: "600",
    color: COLORS.info,
  },
  loadingSubtext: { ...FONTS.caption, fontStyle: "italic", marginTop: 2 },

  // Info Card
  infoCard: {
    ...COMMON.card,
    marginTop: SPACING.sm,
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  infoTitle: { ...FONTS.h4, color: COLORS.primary },
  infoDivider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginBottom: SPACING.md,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.sm,
  },
  infoLabel: { ...FONTS.body, color: COLORS.textTertiary },
  infoValue: { ...FONTS.bodyBold, color: COLORS.text },
  infoValueMono: { ...FONTS.mono, fontSize: moderateScale(12) },
});
