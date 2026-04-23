import locationService from "./locationService";
import { haversineDistance } from "../utils/haversine";

class DistanceService {
  constructor() {
    this.distance = null;
    this.elephantLocation = null;
    this.trainLocation = null;
    this.listeners = [];
    this.isActive = false;
    this.locationWatchStarted = false;
  }

  /**
   * Add a listener for distance updates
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
   * Notify all listeners of distance update
   */
  notifyListeners() {
    this.listeners.forEach((listener) =>
      listener(this.distance, this.trainLocation, this.elephantLocation),
    );
  }

  /**
   * Validate GPS coordinates are within valid ranges and non-zero
   */
  _isValidGPS(lat, lon) {
    if (lat == null || lon == null) return false;
    if (lat === 0 && lon === 0) return false;
    if (lat < -90 || lat > 90) return false;
    if (lon < -180 || lon > 180) return false;
    if (isNaN(lat) || isNaN(lon)) return false;
    return true;
  }

  /**
   * Calculate distance between phone GPS and pillar GPS using Haversine
   */
  calculateHaversineDistance() {
    if (!this.trainLocation || !this.elephantLocation) return;

    const phoneLat = this.trainLocation.latitude;
    const phoneLon = this.trainLocation.longitude;
    const pillarLat = this.elephantLocation.lat ?? this.elephantLocation.latitude;
    const pillarLon = this.elephantLocation.lon ?? this.elephantLocation.longitude;

    if (!this._isValidGPS(phoneLat, phoneLon) || !this._isValidGPS(pillarLat, pillarLon)) return;

    this.distance = haversineDistance(phoneLat, phoneLon, pillarLat, pillarLon);
  }

  /**
   * Update phone GPS and recalculate distance
   * @param {object} location - Phone GPS {latitude, longitude, accuracy}
   */
  updateTrainLocation(location) {
    if (!location) return;
    this.trainLocation = location;
    if (this.isActive && this.elephantLocation) {
      this.calculateHaversineDistance();
      this.notifyListeners();
    }
  }

  /**
   * Start distance tracking
   * @param {object} elephantLocation - Elephant/pillar GPS coordinates {lat, lon} or {latitude, longitude}
   */
  startCalculation(elephantLocation) {
    if (!elephantLocation) return;

    const lat = elephantLocation.lat ?? elephantLocation.latitude;
    const lon = elephantLocation.lon ?? elephantLocation.longitude;
    if (lat == null || lon == null) return;

    this.elephantLocation = elephantLocation;
    this.isActive = true;

    // Get initial location and calculate distance
    locationService.getCurrentLocation().then((location) => {
      if (location) {
        this.trainLocation = location;
        this.calculateHaversineDistance();
        this.notifyListeners();
      }
    });

    // Start watching location for continuous updates
    if (!this.locationWatchStarted) {
      this.locationWatchStarted = true;
      locationService.watchLocation((location) => {
        if (location && this.isActive) {
          this.trainLocation = location;
          this.calculateHaversineDistance();
          this.notifyListeners();
        }
      }, 3000);
    }
  }

  /**
   * Stop distance calculation
   * @param {boolean} clearData - Whether to clear distance and location data (default: false)
   */
  stopCalculation(clearData = false) {
    this.isActive = false;
    if (clearData) {
      this.distance = null;
      this.elephantLocation = null;
    }
    if (this.locationWatchStarted) {
      locationService.stopWatching();
      this.locationWatchStarted = false;
    }
    this.notifyListeners();
  }

  /**
   * Get current distance (km)
   */
  getCurrentDistance() {
    return this.distance;
  }

  /**
   * Check if calculation is active
   */
  isCalculationActive() {
    return this.isActive;
  }
}

export default new DistanceService();
