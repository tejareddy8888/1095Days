const { withAndroidManifest, withInfoPlist } = require('expo/config-plugins');

/**
 * Expo config plugin to:
 * 1. Add android:foregroundServiceType="health|location" to Notifee's service.
 * 2. Filter iOS UIBackgroundModes to only keep 'bluetooth-central' and 'location',
 *    removing unused modes (like 'processing' and 'fetch') that cause App Store validation errors.
 */
function withNotifeeForegroundService(config) {
  // 1. Android Manifest updates
  config = withAndroidManifest(config, (config) => {
    const mainApplication = config.modResults.manifest.application[0];
    if (!mainApplication.service) {
      mainApplication.service = [];
    }
    const services = mainApplication.service;
    
    // Notifee's service name
    const SERVICE_NAME = 'app.notifee.core.ForegroundService';
    
    const notifeeService = services.find(s => s.$['android:name'] === SERVICE_NAME);
    
    if (notifeeService) {
      notifeeService.$['android:foregroundServiceType'] = 'health|location';
    } else {
      mainApplication.service.push({
        $: {
          'android:name': SERVICE_NAME,
          'android:foregroundServiceType': 'health|location',
          'android:exported': 'false',
        }
      });
    }
    
    return config;
  });

  // 2. iOS Info.plist updates (Filter out unused background modes)
  config = withInfoPlist(config, (config) => {
    if (config.modResults.UIBackgroundModes) {
      config.modResults.UIBackgroundModes = config.modResults.UIBackgroundModes.filter(
        (mode) => mode === 'bluetooth-central' || mode === 'location'
      );
    }
    return config;
  });

  return config;
}

module.exports = withNotifeeForegroundService;
