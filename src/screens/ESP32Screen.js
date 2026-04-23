import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  COLORS,
  SPACING,
  RADIUS,
  SHADOWS,
  FONTS,
  COMMON,
  moderateScale,
} from "../theme";
import esp32ConnectionService from "../services/esp32ConnectionService";

export default function ESP32Screen() {
  const [ipAddress, setIpAddress] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [connected, setConnected] = useState(false);
  const [deviceInfo, setDeviceInfo] = useState(null);
  const [statusInfo, setStatusInfo] = useState(null);
  const [error, setError] = useState(null);

  // Load saved IP on mount
  useEffect(() => {
    loadSavedIP();
  }, []);

  // Auto-refresh status every 15s when connected
  useEffect(() => {
    if (!connected || !ipAddress) return;
    const interval = setInterval(() => {
      refreshStatus(false);
    }, 15000);
    return () => clearInterval(interval);
  }, [connected, ipAddress]);

  const loadSavedIP = async () => {
    const savedIP = await esp32ConnectionService.getSavedIP();
    setIpAddress(savedIP);
    // Try auto-connect with saved IP
    try {
      setConnecting(true);
      const result = await esp32ConnectionService.testConnection(savedIP);
      setConnected(true);
      setStatusInfo(result.data);
      setError(null);
      // Get device info too
      try {
        const info = await esp32ConnectionService.getDeviceInfo(savedIP);
        setDeviceInfo(info);
      } catch {}
    } catch {
      setConnected(false);
    } finally {
      setConnecting(false);
    }
  };

  const handleConnect = async () => {
    if (!ipAddress.trim()) {
      Alert.alert("Error", "Please enter an IP address");
      return;
    }

    setConnecting(true);
    setError(null);

    try {
      const result = await esp32ConnectionService.connect(ipAddress.trim());
      setConnected(true);
      setStatusInfo(result.data);

      try {
        const info = await esp32ConnectionService.getDeviceInfo(
          ipAddress.trim(),
        );
        setDeviceInfo(info);
      } catch {}

      setError(null);
    } catch (err) {
      setConnected(false);
      setDeviceInfo(null);
      setStatusInfo(null);
      setError(err.message);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    setConnected(false);
    setDeviceInfo(null);
    setStatusInfo(null);
    setError(null);
  };

  const refreshStatus = async (showLoading = true) => {
    if (!ipAddress.trim()) return;
    if (showLoading) setRefreshing(true);

    try {
      const status = await esp32ConnectionService.getStatus(ipAddress.trim());
      setStatusInfo(status);
      setConnected(true);
      setError(null);

      const info = await esp32ConnectionService.getDeviceInfo(ipAddress.trim());
      setDeviceInfo(info);
    } catch (err) {
      setConnected(false);
      setError(err.message);
    } finally {
      if (showLoading) setRefreshing(false);
    }
  };

  const StatusBadge = ({ isOnline }) => (
    <View
      style={[
        styles.statusBadge,
        {
          backgroundColor: isOnline
            ? COLORS.successSurface
            : COLORS.dangerSurface,
        },
      ]}
    >
      <View
        style={[
          styles.statusDot,
          { backgroundColor: isOnline ? COLORS.success : COLORS.danger },
        ]}
      />
      <Text
        style={[
          styles.statusBadgeText,
          { color: isOnline ? COLORS.success : COLORS.danger },
        ]}
      >
        {isOnline ? "Connected" : "Disconnected"}
      </Text>
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => refreshStatus(true)}
          colors={[COLORS.primary]}
          tintColor={COLORS.primary}
        />
      }
    >
      {/* Connection Card */}
      <View style={styles.card}>
        <View style={COMMON.rowBetween}>
          <View style={COMMON.row}>
            <Ionicons
              name="hardware-chip"
              size={moderateScale(22)}
              color={COLORS.primary}
            />
            <Text style={styles.cardTitle}>ESP32 Connection</Text>
          </View>
          <StatusBadge isOnline={connected} />
        </View>

        <Text style={styles.label}>IP Address</Text>
        <View style={styles.inputRow}>
          <TextInput
            style={[styles.input, connected && styles.inputConnected]}
            value={ipAddress}
            onChangeText={setIpAddress}
            placeholder="192.168.4.1"
            placeholderTextColor={COLORS.textTertiary}
            keyboardType="numeric"
            autoCapitalize="none"
            editable={!connecting && !connected}
          />
          {connected ? (
            <TouchableOpacity
              style={styles.disconnectBtn}
              onPress={handleDisconnect}
            >
              <Ionicons
                name="close-circle"
                size={moderateScale(20)}
                color={COLORS.textInverse}
              />
              <Text style={styles.btnText}>Disconnect</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.connectBtn, connecting && styles.btnDisabled]}
              onPress={handleConnect}
              disabled={connecting}
            >
              {connecting ? (
                <ActivityIndicator color={COLORS.textInverse} size="small" />
              ) : (
                <>
                  <Ionicons
                    name="link"
                    size={moderateScale(18)}
                    color={COLORS.textInverse}
                  />
                  <Text style={styles.btnText}>Connect</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Ionicons
              name="alert-circle"
              size={moderateScale(16)}
              color={COLORS.danger}
            />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.helpRow}>
          <Ionicons
            name="information-circle-outline"
            size={moderateScale(14)}
            color={COLORS.textTertiary}
          />
          <Text style={styles.helpText}>
            Connect to ESP32's WiFi network first, then use its IP address
          </Text>
        </View>
      </View>

      {/* Device Info Card */}
      {connected && deviceInfo && (
        <View style={styles.card}>
          <View style={COMMON.row}>
            <Ionicons
              name="information-circle"
              size={moderateScale(22)}
              color={COLORS.info}
            />
            <Text style={styles.cardTitle}>Device Info</Text>
          </View>

          <View style={styles.infoGrid}>
            <InfoRow
              icon="pulse"
              label="Status"
              value={deviceInfo.status || "—"}
              color={COLORS.success}
            />
            <InfoRow
              icon="server"
              label="System"
              value={deviceInfo.system || "—"}
            />
            <InfoRow
              icon="wifi"
              label="IP Address"
              value={deviceInfo.ip || ipAddress}
            />
            <InfoRow
              icon="pin"
              label="Pillars Loaded"
              value={String(deviceInfo.pillars ?? "—")}
            />
          </View>
        </View>
      )}

      {/* Live Status Card */}
      {connected && statusInfo && (
        <View style={styles.card}>
          <View style={COMMON.rowBetween}>
            <View style={COMMON.row}>
              <Ionicons
                name="stats-chart"
                size={moderateScale(22)}
                color={COLORS.accent}
              />
              <Text style={styles.cardTitle}>Live Status</Text>
            </View>
            <TouchableOpacity
              onPress={() => refreshStatus(true)}
              style={styles.refreshBtn}
            >
              <Ionicons
                name="refresh"
                size={moderateScale(18)}
                color={COLORS.primary}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.infoGrid}>
            <InfoRow
              icon="radio-button-on"
              label="Device"
              value={statusInfo.status === "online" ? "Online" : "Offline"}
              color={
                statusInfo.status === "online" ? COLORS.success : COLORS.danger
              }
            />
            <InfoRow
              icon="train"
              label="Train Connected"
              value={statusInfo.trainConnected ? "Yes" : "No"}
              color={
                statusInfo.trainConnected ? COLORS.success : COLORS.textTertiary
              }
            />
            <InfoRow
              icon="pin"
              label="Pillar Count"
              value={String(statusInfo.pillarCount ?? 0)}
            />

            {statusInfo.trainConnected && statusInfo.trainLat && (
              <>
                <InfoRow
                  icon="location"
                  label="Train Latitude"
                  value={Number(statusInfo.trainLat).toFixed(6)}
                />
                <InfoRow
                  icon="location"
                  label="Train Longitude"
                  value={Number(statusInfo.trainLon).toFixed(6)}
                />
              </>
            )}
          </View>
        </View>
      )}

      {/* Elephant Alerts Card */}
      {connected &&
        statusInfo &&
        statusInfo.elephantAlerts &&
        statusInfo.elephantAlerts.length > 0 && (
          <View style={styles.card}>
            <View style={COMMON.row}>
              <Ionicons
                name="alert-circle"
                size={moderateScale(22)}
                color={COLORS.danger}
              />
              <Text style={[styles.cardTitle, { color: COLORS.danger }]}>
                Active Elephant Alerts
              </Text>
            </View>

            {statusInfo.elephantAlerts.map((alert, index) => {
              const riskColor =
                {
                  high: COLORS.danger,
                  medium: COLORS.warning,
                  low: COLORS.success,
                  none: COLORS.textTertiary,
                }[alert.riskLevel] || COLORS.textTertiary;

              const riskIcon =
                {
                  high: "alert-circle",
                  medium: "flash",
                  low: "information-circle",
                  none: "checkmark-circle",
                }[alert.riskLevel] || "help-circle";

              return (
                <View key={alert.pillarId || index} style={styles.alertItem}>
                  <View style={styles.alertHeader}>
                    <Ionicons
                      name="location"
                      size={moderateScale(16)}
                      color={COLORS.danger}
                    />
                    <Text style={styles.alertPillarName}>
                      {alert.pillarName || alert.pillarId}
                    </Text>
                    {alert.riskLevel && (
                      <View
                        style={[
                          styles.riskBadge,
                          { backgroundColor: riskColor },
                        ]}
                      >
                        <Ionicons
                          name={riskIcon}
                          size={moderateScale(12)}
                          color={COLORS.textInverse}
                        />
                        <Text style={styles.riskBadgeText}>
                          {alert.riskLevel.toUpperCase()}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.alertGrid}>
                    {alert.distance_km != null && (
                      <View style={styles.alertDetail}>
                        <Ionicons
                          name="swap-horizontal"
                          size={moderateScale(14)}
                          color={riskColor}
                        />
                        <Text style={styles.alertDetailLabel}>Distance</Text>
                        <Text
                          style={[
                            styles.alertDetailValue,
                            { color: riskColor },
                          ]}
                        >
                          {alert.distance_km < 1
                            ? `${(alert.distance_km * 1000).toFixed(0)} m`
                            : `${alert.distance_km.toFixed(2)} km`}
                        </Text>
                      </View>
                    )}
                    {alert.behavior ? (
                      <View style={styles.alertDetail}>
                        <Ionicons
                          name="paw"
                          size={moderateScale(14)}
                          color={COLORS.warning}
                        />
                        <Text style={styles.alertDetailLabel}>Behavior</Text>
                        <Text style={styles.alertDetailValue}>
                          {alert.behavior}
                        </Text>
                      </View>
                    ) : null}
                    {alert.group ? (
                      <View style={styles.alertDetail}>
                        <Ionicons
                          name="people"
                          size={moderateScale(14)}
                          color={COLORS.accent}
                        />
                        <Text style={styles.alertDetailLabel}>Group</Text>
                        <Text style={styles.alertDetailValue}>
                          {alert.group}
                        </Text>
                      </View>
                    ) : null}
                    {alert.count > 0 && (
                      <View style={styles.alertDetail}>
                        <Ionicons
                          name="analytics"
                          size={moderateScale(14)}
                          color={COLORS.primary}
                        />
                        <Text style={styles.alertDetailLabel}>Count</Text>
                        <Text style={styles.alertDetailValue}>
                          {alert.count} (A:{alert.adult || 0} C:
                          {alert.calf || 0})
                        </Text>
                      </View>
                    )}
                    {alert.detectedAt ? (
                      <View style={styles.alertDetail}>
                        <Ionicons
                          name="time"
                          size={moderateScale(14)}
                          color={COLORS.textTertiary}
                        />
                        <Text style={styles.alertDetailLabel}>Time</Text>
                        <Text style={styles.alertDetailValue}>
                          {alert.detectedAt}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}
    </ScrollView>
  );
}

function InfoRow({ icon, label, value, color }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons
        name={icon}
        size={moderateScale(16)}
        color={color || COLORS.textTertiary}
        style={styles.infoIcon}
      />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, color && { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.base,
    paddingBottom: SPACING["3xl"],
  },
  card: {
    ...COMMON.card,
    marginBottom: SPACING.base,
  },
  cardTitle: {
    ...FONTS.h4,
    marginLeft: SPACING.sm,
  },
  label: {
    ...FONTS.caption,
    marginTop: SPACING.base,
    marginBottom: SPACING.xs,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  input: {
    ...COMMON.inputField,
    flex: 1,
  },
  inputConnected: {
    backgroundColor: COLORS.primarySurface,
    borderColor: COLORS.primaryLight,
  },
  connectBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    ...SHADOWS.colored(COLORS.primary),
  },
  disconnectBtn: {
    backgroundColor: COLORS.danger,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    ...SHADOWS.colored(COLORS.danger),
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnText: {
    color: COLORS.textInverse,
    fontWeight: "700",
    fontSize: moderateScale(13),
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.dangerSurface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.md,
    gap: SPACING.sm,
  },
  errorText: {
    ...FONTS.caption,
    color: COLORS.danger,
    flex: 1,
  },
  helpRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: SPACING.md,
    gap: SPACING.xs,
  },
  helpText: {
    ...FONTS.caption,
    flex: 1,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
    gap: SPACING.xs,
  },
  statusDot: {
    width: moderateScale(8),
    height: moderateScale(8),
    borderRadius: RADIUS.full,
  },
  statusBadgeText: {
    fontSize: moderateScale(11),
    fontWeight: "700",
  },
  infoGrid: {
    marginTop: SPACING.base,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  infoIcon: {
    width: moderateScale(24),
  },
  infoLabel: {
    ...FONTS.body,
    flex: 1,
  },
  infoValue: {
    ...FONTS.bodyBold,
    textAlign: "right",
  },
  refreshBtn: {
    padding: SPACING.xs,
  },
  alertItem: {
    backgroundColor: COLORS.dangerSurface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.md,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.danger,
  },
  alertHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
    flexWrap: "wrap",
  },
  alertPillarName: {
    ...FONTS.bodyBold,
    color: COLORS.danger,
    flex: 1,
  },
  riskBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    gap: 3,
  },
  riskBadgeText: {
    color: COLORS.textInverse,
    fontSize: moderateScale(10),
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  alertGrid: {
    gap: SPACING.xs,
  },
  alertDetail: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    paddingVertical: SPACING.xs,
  },
  alertDetailLabel: {
    ...FONTS.caption,
    color: COLORS.textTertiary,
    fontWeight: "600",
    width: moderateScale(70),
  },
  alertDetailValue: {
    ...FONTS.bodyBold,
    flex: 1,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: SPACING.sm,
  },
  actionText: {
    ...FONTS.body,
    color: COLORS.text,
    flex: 1,
  },
});
