/** Google's backup takes the progress and nothing else: no adverts' data, no web view, no key to the shared tables. */
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('expo/config-plugins');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

// expo-sqlite's key-value store, and the files SQLite may keep beside it.
const files = ['', '-wal', '-shm', '-journal'].map((end) => `<include domain="file" path="SQLite/ExpoSQLiteStorage${end}"/>`).join('');
const XML = '<?xml version="1.0" encoding="utf-8"?>\n';
const RULES = {
  // Android 12 and later: the nightly backup, and moving straight to a new phone.
  data_rules: `${XML}<data-extraction-rules><cloud-backup>${files}</cloud-backup><device-transfer>${files}</device-transfer></data-extraction-rules>\n`,
  // Before it.
  backup_rules: `${XML}<full-backup-content>${files}</full-backup-content>\n`,
};

module.exports = function withProgressBackup(config) {
  config = withDangerousMod(config, ['android', (c) => {
    const folder = join(c.modRequest.platformProjectRoot, 'app/src/main/res/xml');
    mkdirSync(folder, { recursive: true });
    for (const name in RULES) writeFileSync(join(folder, `${name}.xml`), RULES[name]);
    return c;
  }]);
  return withAndroidManifest(config, (c) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    app.$['android:allowBackup'] = 'true';
    app.$['android:dataExtractionRules'] = '@xml/data_rules';
    app.$['android:fullBackupContent'] = '@xml/backup_rules';
    return c;
  });
};
