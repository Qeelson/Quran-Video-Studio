package com.qeelson.quranvideostudio;

import android.content.Intent;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

/** Hands a list of recitation files to a service that keeps downloading after the app is closed. */
@CapacitorPlugin(name = "QuranDownloader")
public class QuranDownloader extends Plugin {
  @PluginMethod
  public void start(PluginCall call) {
    try {
      JSArray files = call.getArray("files");
      File dir = QuranDownloadService.folder(getContext());
      try (FileOutputStream out = new FileOutputStream(new File(dir, QuranDownloadService.LIST))) {
        out.write(files.toString().getBytes(StandardCharsets.UTF_8));
      }
      ContextCompat.startForegroundService(getContext(), new Intent(getContext(), QuranDownloadService.class));
      call.resolve();
    } catch (Exception error) {
      call.reject("Could not start the download: " + error.getMessage());
    }
  }

  @PluginMethod
  public void status(PluginCall call) {
    File dir = QuranDownloadService.folder(getContext());
    JSArray have = new JSArray();
    File[] files = dir.listFiles();
    if (files != null) {
      for (File file : files) {
        String name = file.getName();
        if (!name.endsWith(".part") && !name.equals(QuranDownloadService.LIST)) have.put(name);
      }
    }
    JSObject result = new JSObject();
    result.put("running", QuranDownloadService.running);
    result.put("failed", QuranDownloadService.failed);
    result.put("dir", dir.getAbsolutePath());
    result.put("have", have);
    call.resolve(result);
  }

  @PluginMethod
  public void remove(PluginCall call) {
    File dir = QuranDownloadService.folder(getContext());
    JSArray names = call.getArray("names");
    for (int i = 0; names != null && i < names.length(); i++) {
      String name = names.optString(i);
      if (!name.contains("/")) new File(dir, name).delete();
    }
    call.resolve();
  }

  @PluginMethod
  public void cancel(PluginCall call) {
    QuranDownloadService.cancelled = true;
    getContext().stopService(new Intent(getContext(), QuranDownloadService.class));
    File[] files = QuranDownloadService.folder(getContext()).listFiles();
    if (files != null) for (File file : files) file.delete();
    call.resolve();
  }
}
