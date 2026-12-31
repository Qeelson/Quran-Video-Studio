package com.qeelson.quranvideostudio;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONArray;
import org.json.JSONObject;

/** A foreground service, so Android lets the download continue with the app closed. */
public class QuranDownloadService extends Service {
  static final String LIST = "list.json";
  static volatile boolean running;
  static volatile boolean cancelled;
  static volatile int failed;
  private static final String CHANNEL = "quran-downloads";
  private static final int PROGRESS = 7301, FINISHED = 7302;

  static File folder(Context context) {
    File dir = new File(context.getFilesDir(), "quran-downloads");
    dir.mkdirs();
    return dir;
  }

  @Override
  public IBinder onBind(Intent intent) { return null; }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
    if (Build.VERSION.SDK_INT >= 26) {
      manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Quran downloads", NotificationManager.IMPORTANCE_LOW));
    }
    Notification first = note("Starting download", 0, 0, true);
    if (Build.VERSION.SDK_INT >= 29) startForeground(PROGRESS, first, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
    else startForeground(PROGRESS, first);
    if (!running) {
      running = true;
      cancelled = false;
      failed = 0;
      new Thread(this::work).start();
    }
    return START_STICKY;
  }

  /** Android 15 limits how long a download service may run; opening the app continues it. */
  public void onTimeout(int startId, int type) {
    cancelled = true;
    stopSelf();
  }

  private Notification note(String text, int done, int total, boolean ongoing) {
    Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
    return new NotificationCompat.Builder(this, CHANNEL)
        .setSmallIcon(android.R.drawable.stat_sys_download)
        .setContentTitle("Quran download")
        .setContentText(text)
        .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE))
        .setOnlyAlertOnce(true)
        .setOngoing(ongoing)
        .setProgress(ongoing ? total : 0, done, total == 0 && ongoing)
        .build();
  }

  private void work() {
    NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
    PowerManager.WakeLock lock = ((PowerManager) getSystemService(POWER_SERVICE))
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "QuranStudio:download");
    lock.acquire(6 * 60 * 60 * 1000L);
    try {
      File dir = folder(this);
      JSONArray list = new JSONArray(new String(Files.readAllBytes(new File(dir, LIST).toPath()), StandardCharsets.UTF_8));
      int total = list.length();
      AtomicInteger done = new AtomicInteger();
      AtomicInteger missed = new AtomicInteger();
      ExecutorService pool = Executors.newFixedThreadPool(3);
      for (int i = 0; i < total; i++) {
        JSONObject file = list.getJSONObject(i);
        pool.execute(() -> {
          if (cancelled) return;
          if (!fetch(file, dir)) failed = missed.incrementAndGet();
          int count = done.incrementAndGet();
          if (!cancelled) manager.notify(PROGRESS, note(count + " of " + total + " files", count, total, true));
        });
      }
      pool.shutdown();
      pool.awaitTermination(12, TimeUnit.HOURS);
      if (!cancelled) {
        manager.notify(FINISHED, note(missed.get() == 0 ? "Finished. Open Quran Studio to complete it."
            : missed.get() + " files were not downloaded. Open Quran Studio and try again.", 0, 0, false));
      }
    } catch (Exception error) {
      failed = Math.max(failed, 1);
    } finally {
      if (lock.isHeld()) lock.release();
      running = false;
      stopForeground(true);
      stopSelf();
    }
  }

  /** Tries each address for one file, a few times, waiting longer after each round. */
  private boolean fetch(JSONObject file, File dir) {
    String name = file.optString("name");
    JSONArray urls = file.optJSONArray("urls");
    if (name.isEmpty() || name.contains("/") || urls == null) return false;
    File target = new File(dir, name), part = new File(dir, name + ".part");
    if (target.length() > 0) return true;
    for (int round = 0; round < 4 && !cancelled; round++) {
      for (int i = 0; i < urls.length() && !cancelled; i++) {
        HttpURLConnection connection = null;
        try {
          connection = (HttpURLConnection) new URL(urls.getString(i)).openConnection();
          connection.setConnectTimeout(20000);
          connection.setReadTimeout(60000);
          if (connection.getResponseCode() != 200) continue;
          long expected = connection.getContentLengthLong(), got = 0;
          try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(part)) {
            byte[] buffer = new byte[65536];
            for (int read; !cancelled && (read = in.read(buffer)) > 0; got += read) out.write(buffer, 0, read);
          }
          if (!cancelled && got > 0 && (expected < 0 || got == expected) && part.renameTo(target)) return true;
        } catch (Exception ignored) {
          // The next address or round is tried.
        } finally {
          if (connection != null) connection.disconnect();
        }
      }
      try { Thread.sleep(3000L * (round + 1)); } catch (InterruptedException stop) { return false; }
    }
    part.delete();
    return false;
  }
}
