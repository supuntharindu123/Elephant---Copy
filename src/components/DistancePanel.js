import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatDistance, haversineDistance } from '../utils/haversine';
import {
  COLORS, FONTS, SPACING, RADIUS, SHADOWS, moderateScale,
} from '../theme';

export default function DistancePanel({
  distance,
  trainLocation,
  elephantLocation,
  gpsEnabled,
  nearestPillar,
  trackDistance,
  straightDistance,
  esp32Distances,
  elephantPillarName,
  esp32Connected,
}) {
  const esp32TrackKm = esp32Distances?.track_km ?? null;

  // Calculate phone-to-pillar distance using Haversine in the app
  let appHaversineKm = null;
  if (trainLocation && elephantLocation) {
    const phoneLat = trainLocation.latitude;
    const phoneLon = trainLocation.longitude;
    const pillarLat = elephantLocation.lat ?? elephantLocation.latitude;
    const pillarLon = elephantLocation.lon ?? elephantLocation.longitude;

    if (phoneLat != null && phoneLon != null && pillarLat != null && pillarLon != null) {
      appHaversineKm = haversineDistance(phoneLat, phoneLon, pillarLat, pillarLon);
    }
  }

  // Use app Haversine distance as the primary distance display
  const mainDistance = appHaversineKm ?? esp32TrackKm;

  if (!gpsEnabled) {
    return (
      <View style={[styles.panel, styles.errorPanel]}>
        <Ionicons name="location-outline" size={moderateScale(28)} color={COLORS.textInverse} />
        <Text style={styles.statusTitle}>GPS Not Available</Text>
        <Text style={styles.statusSub}>Please enable GPS to calculate distance</Text>
      </View>
    );
  }

  if (!trainLocation) {
    return (
      <View style={[styles.panel, styles.loadingPanel]}>
        <ActivityIndicator size="large" color={COLORS.textInverse} />
        <Text style={styles.statusSub}>Acquiring phone GPS location...</Text>
      </View>
    );
  }

  if (!elephantLocation) {
    return (
      <View style={[styles.panel, styles.loadingPanel]}>
        <ActivityIndicator size="large" color={COLORS.textInverse} />
        <Text style={styles.statusSub}>Waiting for elephant/pillar location...</Text>
      </View>
    );
  }

  if (mainDistance === null || mainDistance === undefined) {
    return (
      <View style={[styles.panel, styles.loadingPanel]}>
        <ActivityIndicator size="large" color={COLORS.textInverse} />
        <Text style={styles.statusSub}>Calculating distance...</Text>
      </View>
    );
  }

  const isCritical = mainDistance < 1;
  const isClose = mainDistance < 2;

  const panelBg = isCritical
    ? COLORS.danger
    : isClose
    ? COLORS.warning
    : COLORS.primary;

  return (
    <View style={[styles.panel, { backgroundColor: panelBg }]}>
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="swap-horizontal" size={moderateScale(18)} color="rgba(255,255,255,0.8)" />
        <Text style={styles.title}>Phone – Pillar Distance</Text>
      </View>

      {/* Main Distance (Haversine: Phone GPS → Pillar GPS) */}
      <View style={styles.distanceCenter}>
        <Text style={[styles.distanceValue, isCritical && styles.distanceCritical]}>
          {formatDistance(mainDistance)}
        </Text>
        <Text style={styles.distanceLabel}>
          Haversine (Phone GPS → Pillar GPS)
        </Text>
        {elephantPillarName && (
          <Text style={styles.pillarName}>Pillar: {elephantPillarName}</Text>
        )}
        {isCritical && (
          <View style={styles.emergencyBadge}>
            <Ionicons name="warning" size={moderateScale(14)} color={COLORS.danger} />
            <Text style={styles.emergencyBadgeText}>EMERGENCY</Text>
          </View>
        )}
      </View>

      {/* GPS Coordinates Row */}
      <View style={styles.coordsRow}>
        <View style={styles.coordBox}>
          <Ionicons name="phone-portrait-outline" size={moderateScale(14)} color="rgba(255,255,255,0.7)" />
          <Text style={styles.coordLabel}>Phone</Text>
          <Text style={styles.coordValue}>
            {trainLocation.latitude.toFixed(6)}, {trainLocation.longitude.toFixed(6)}
          </Text>
        </View>
        <View style={styles.coordBox}>
          <Ionicons name="location" size={moderateScale(14)} color="rgba(255,255,255,0.7)" />
          <Text style={styles.coordLabel}>Pillar</Text>
          <Text style={styles.coordValue}>
            {(elephantLocation.lat ?? elephantLocation.latitude)?.toFixed(6)},{' '}
            {(elephantLocation.lon ?? elephantLocation.longitude)?.toFixed(6)}
          </Text>
        </View>
      </View>

      {/* ESP32 Distance (if available) */}
      {esp32TrackKm != null && appHaversineKm != null && (
        <View style={styles.esp32Row}>
          <Ionicons name="hardware-chip-outline" size={moderateScale(14)} color="rgba(255,255,255,0.7)" />
          <Text style={styles.esp32Label}>
            ESP32 Distance: {formatDistance(esp32TrackKm)}
          </Text>
        </View>
      )}

      {/* ESP32 Connection Status */}
      <View style={styles.esp32Row}>
        <Ionicons
          name={esp32Connected === false ? "cloud-offline-outline" : "cloud-done-outline"}
          size={moderateScale(14)}
          color={esp32Connected === false ? "rgba(255,100,100,0.9)" : "rgba(100,255,100,0.9)"}
        />
        <Text style={[styles.esp32Label, esp32Connected === false && { color: 'rgba(255,100,100,0.9)' }]}>
          {esp32Connected === false ? "ESP32 Disconnected" : "ESP32 Connected — Sender Data Live"}
        </Text>
      </View>

      {/* Critical Warning */}
      {isCritical && (
        <View style={styles.warningBox}>
          <Text style={styles.warningTitle}>CRITICAL: Distance less than 1 km</Text>
          <Text style={styles.warningSub}>Emergency braking recommended!</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    marginBottom: SPACING.base,
    ...SHADOWS.lg,
  },
  loadingPanel: {
    backgroundColor: COLORS.textTertiary,
    alignItems: 'center',
    paddingVertical: SPACING['2xl'],
  },
  errorPanel: {
    backgroundColor: COLORS.warning,
    alignItems: 'center',
    paddingVertical: SPACING['2xl'],
  },
  statusTitle: {
    color: COLORS.textInverse,
    fontSize: moderateScale(16),
    fontWeight: '700',
    marginTop: SPACING.sm,
  },
  statusSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: moderateScale(13),
    marginTop: SPACING.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.base,
  },
  title: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: moderateScale(15),
    fontWeight: '600',
  },
  distanceCenter: {
    alignItems: 'center',
    marginVertical: SPACING.lg,
  },
  distanceValue: {
    fontSize: moderateScale(48),
    fontWeight: '800',
    color: COLORS.textInverse,
    letterSpacing: 1,
  },
  distanceCritical: {
    fontSize: moderateScale(52),
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  distanceLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: moderateScale(12),
    fontStyle: 'italic',
    marginTop: SPACING.xs,
  },
  pillarName: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: moderateScale(13),
    fontWeight: '600',
    marginTop: SPACING.xs,
  },
  coordsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.md,
    gap: SPACING.sm,
  },
  coordBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    alignItems: 'center',
  },
  coordLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: moderateScale(11),
    fontWeight: '600',
    marginTop: 2,
  },
  coordValue: {
    color: COLORS.textInverse,
    fontSize: moderateScale(10),
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginTop: 2,
  },
  esp32Row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.md,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  esp32Label: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: moderateScale(12),
    fontWeight: '500',
  },
  emergencyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.textInverse,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    marginTop: SPACING.md,
    gap: SPACING.xs,
  },
  emergencyBadgeText: {
    color: COLORS.danger,
    fontSize: moderateScale(13),
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  warningBox: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: RADIUS.md,
    padding: SPACING.base,
    marginTop: SPACING.md,
    alignItems: 'center',
  },
  warningTitle: {
    color: COLORS.textInverse,
    fontSize: moderateScale(14),
    fontWeight: '700',
  },
  warningSub: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: moderateScale(13),
    marginTop: SPACING.xs,
  },
});