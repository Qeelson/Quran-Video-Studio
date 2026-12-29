"""Add repeating reminders to the local notifications plugin before the Android app is built."""
import shutil
from pathlib import Path

root = Path('node_modules/@capacitor/local-notifications/android/src/main')
package = root / 'java/com/capacitorjs/plugins/localnotifications'


def patch(path, old, new):
    text = path.read_text()
    if text.count(old) != 1:
        raise SystemExit(f'{path.name} has changed: expected one "{old}"')
    path.write_text(text.replace(old, new))


patch(package / 'TimedNotificationPublisher.java',
      'notificationManager.notify(id, notification);',
      'notificationManager.notify(id, QuranAlert.prepare(context, id, notification));')
patch(root / 'AndroidManifest.xml', '<application>',
      '<application>\n        <receiver android:name="com.capacitorjs.plugins.localnotifications.QuranAlert" android:exported="false" />')
shutil.copy(Path(__file__).with_name('QuranAlert.java'), package)
