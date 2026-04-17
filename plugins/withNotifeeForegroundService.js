const { withAndroidManifest } = require('expo/config-plugins');

/**
 * Expo config plugin to add android:foregroundServiceType="health" to Notifee's service.
 * Required for Android 14+ when using foreground services.
 */
function withNotifeeForegroundService(config) {
  return withAndroidManifest(config, (config) => {
    const mainApplication = config.modResults.manifest.application[0];
    if (!mainApplication.service) {
      mainApplication.service = [];
    }
    const services = mainApplication.service;
    
    // Notifee's service name
    const SERVICE_NAME = 'app.notifee.core.ForegroundService';
    
    const notifeeService = services.find(s => s.$['android:name'] === SERVICE_NAME);
    
    if (notifeeService) {
      notifeeService.$['android:foregroundServiceType'] = 'health';
    } else {
      // If service is not found (sometimes it's merged later), we might need to add it explicitly
      // but usually prebuild merging handles it if the library is installed.
      // However, we can add it to ensure it's there with the correct type.
      mainApplication.service.push({
        $: {
          'android:name': SERVICE_NAME,
          'android:foregroundServiceType': 'health',
          'android:exported': 'false',
        }
      });
    }
    
    return config;
  });
}

module.exports = withNotifeeForegroundService;
