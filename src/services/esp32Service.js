import AsyncStorage from "@react-native-async-storage/async-storage";

const ESP32_DATA_KEY = "esp32_data";
const ESP32_ALERTS_KEY = "esp32_alerts";

class ESP32Service {
  constructor() {
    this.listeners = [];
  }

  /**
   * Add a listener for ESP32 data updates
   * @param {function} callback - Callback function to receive updates
   */
  addListener(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(
        (listener) => listener !== callback,
      );
    };
  }

  /**
   * Notify all listeners of new data
   * @param {object} data - ESP32 data
   */
  notifyListeners(data) {
    this.listeners.forEach((listener) => listener(data));
  }

  /**
   * Store ESP32 data locally (offline-first)
   * @param {object} data - ESP32 data
   */
  async storeData(data) {
    try {
      await AsyncStorage.setItem(ESP32_DATA_KEY, JSON.stringify(data));
      await this.addAlert(data);
    } catch (error) {}
  }

  /**
   * Get stored ESP32 data
   */
  async getStoredData() {
    try {
      const data = await AsyncStorage.getItem(ESP32_DATA_KEY);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Add alert to history
   */
  async addAlert(data) {
    try {
      const alerts = await this.getAlerts();
      alerts.unshift({
        ...data,
        timestamp: new Date().toISOString(),
      });
      // Keep only last 50 alerts
      const limitedAlerts = alerts.slice(0, 50);
      await AsyncStorage.setItem(
        ESP32_ALERTS_KEY,
        JSON.stringify(limitedAlerts),
      );
    } catch (error) {}
  }

  /**
   * Get alert history
   */
  async getAlerts() {
    try {
      const alerts = await AsyncStorage.getItem(ESP32_ALERTS_KEY);
      return alerts ? JSON.parse(alerts) : [];
    } catch (error) {
      return [];
    }
  }

  /**
   * Process incoming ESP32 data
   * Expected format:
   * {
   *   elephantDetected: boolean,
   *   elephantLocation: { latitude: number, longitude: number },
   *   riskLevel: 'low' | 'medium' | 'high',
   *   elephantLeft: boolean
   * }
   */
  processData(data) {
    this.storeData(data);
    this.notifyListeners(data);
  }

  /**
   * Send GPS coordinates to ESP32 and get pillar distances
   * Includes retry with backoff for reliability
   * @param {string} esp32Ip - ESP32 IP address
   * @param {number} latitude - Train latitude
   * @param {number} longitude - Train longitude
   * @param {number} accuracy - GPS accuracy in meters
   * @returns {Promise<object>} Response with nearest pillar and distances
   */
  async sendGPS(esp32Ip, latitude, longitude, accuracy) {
    const MAX_RETRIES = 2;
    const TIMEOUT_MS = 5000;
    let lastError = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const response = await fetch(`http://${esp32Ip}/gps`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ lat: latitude, lon: longitude, accuracy: accuracy || 0 }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errorText = await response.text();

          // Silently handle "no pillars" error - it's expected
          if (errorText.includes("No pillars found")) {
            throw new Error(`No pillars found`);
          }

          throw new Error(
            `HTTP error! status: ${response.status}, body: ${errorText}`,
          );
        }

        const data = await response.json();

        // Validate response has expected structure
        if (data && typeof data === 'object' && data.status) {
          return data;
        }
        throw new Error("Invalid response structure from ESP32");
      } catch (error) {
        clearTimeout(timeoutId);
        lastError = error;

        // Don't retry on expected errors
        if (error.message.includes("No pillars found") ||
            error.message.includes("Invalid GPS") ||
            error.message.includes("GPS accuracy too poor")) {
          throw error;
        }

        // Retry on timeout or network errors
        if (attempt < MAX_RETRIES) {
          await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
          continue;
        }

        if (error.name === "AbortError") {
          throw new Error("ESP32 request timed out");
        }
        throw error;
      } finally {
        clearTimeout(timeoutId);
      }
    }

    throw lastError || new Error("ESP32 sendGPS failed after retries");
  }

  /**
   * Get ESP32 status
   * @param {string} esp32Ip - ESP32 IP address
   * @returns {Promise<object>} Status information
   */
  async getStatus(esp32Ip) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(`http://${esp32Ip}/status`, {
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `HTTP error! status: ${response.status}, body: ${errorText}`,
        );
      }

      const data = await response.json();
      return data;
    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error("ESP32 status request timed out");
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export default new ESP32Service();
