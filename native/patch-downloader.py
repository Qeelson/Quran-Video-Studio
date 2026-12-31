"""Add the background Quran download service to the Android app."""
import shutil
from pathlib import Path

app = Path('android/app/src/main')
package = app / 'java/com/qeelson/quranvideostudio'
manifest = app / 'AndroidManifest.xml'
text = manifest.read_text()
if text.count('</application>') != 1:
    raise SystemExit('AndroidManifest.xml has changed: expected one </application>')
text = text.replace('</application>', '    <service android:name=".QuranDownloadService" android:exported="false" android:foregroundServiceType="dataSync" />\n    </application>')
for name in ('FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_DATA_SYNC', 'WAKE_LOCK', 'POST_NOTIFICATIONS'):
    permission = f'android.permission.{name}"'
    if permission not in text:
        text = text.replace('</manifest>', f'    <uses-permission android:name="android.permission.{name}" />\n</manifest>')
manifest.write_text(text)
for source in ('QuranDownloader.java', 'QuranDownloadService.java'):
    shutil.copy(Path(__file__).with_name(source), package)
