const { withAndroidManifest, withProjectBuildGradle } = require('expo/config-plugins');

const PERMS = [
  'android.permission.BLUETOOTH_SCAN',
  'android.permission.BLUETOOTH_CONNECT',
  'android.permission.ACCESS_FINE_LOCATION',
];

function withPerms(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    for (const name of PERMS) {
      if (!manifest['uses-permission'].some((p) => p.$['android:name'] === name)) {
        manifest['uses-permission'].push({ $: { 'android:name': name } });
      }
    }
    return cfg;
  });
}

function withJitPack(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('jitpack.io')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /allprojects\s*{\s*repositories\s*{/,
        (m) => `${m}\n        maven { url 'https://jitpack.io' }`,
      );
    }
    return cfg;
  });
}

module.exports = (config) => withJitPack(withPerms(config));
