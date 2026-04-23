import AsyncStorage from "@react-native-async-storage/async-storage";

const ESP32_IP_KEY = "esp32_ip";
const DEFAULT_IP = "192.168.4.1";

class ESP32ConnectionService {
  constructor() {
    this.listeners = [];
    this.connected = false;
    this.currentIp = DEFAULT_IP;
  }

  addListener(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== callback);
    };
  }

  notifyListeners() {
    const state = { connected: this.connected, ip: this.currentIp };
    this.listeners.forEach((l) => l(state));
  }

  async getSavedIP() {
    try {
      const ip = await AsyncStorage.getItem(ESP32_IP_KEY);
      return ip || DEFAULT_IP;
    } catch {
      return DEFAULT_IP;
    }
  }

  async saveIP(ip) {
    try {
      const trimmed = ip.trim();
      await AsyncStorage.setItem(ESP32_IP_KEY, trimmed);
      this.currentIp = trimmed;
    } catch {
      throw new Error("Failed to save IP address");
    }
  }

  async testConnection(ip) {
    const trimmed = ip.trim();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(`http://${trimmed}/status`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      this.connected = true;
      this.currentIp = trimmed;
      this.notifyListeners();
      return { success: true, data };
    } catch (error) {
      clearTimeout(timeoutId);
      this.connected = false;
      this.notifyListeners();

      if (error.name === "AbortError") {
        throw new Error("Connection timed out. Check IP and WiFi.");
      }
      throw new Error(`Cannot reach ESP32 at ${trimmed}`);
    }
  }

  async connect(ip) {
    const result = await this.testConnection(ip);
    await this.saveIP(ip);
    return result;
  }

  async getDeviceInfo(ip) {
    const trimmed = (ip || this.currentIp).trim();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(`http://${trimmed}/`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === "AbortError") {
        throw new Error("Request timed out");
      }
      throw new Error(`Cannot reach ESP32 at ${trimmed}`);
    }
  }

  async getStatus(ip) {
    const trimmed = (ip || this.currentIp).trim();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(`http://${trimmed}/status`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      this.connected = true;
      this.notifyListeners();
      return data;
    } catch (error) {
      clearTimeout(timeoutId);
      this.connected = false;
      this.notifyListeners();
      if (error.name === "AbortError") {
        throw new Error("Request timed out");
      }
      throw new Error(`Cannot reach ESP32 at ${trimmed}`);
    }
  }
}

export default new ESP32ConnectionService();
