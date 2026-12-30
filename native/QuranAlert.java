package com.capacitorjs.plugins.localnotifications;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Makes a reminder ring again and again until the user looks at it, for a chosen number of minutes.
 * The choice travels in the channel id: qs_<tone>_<style>_r<seconds>_<minutes> or qs_vibrate_r<seconds>_<minutes>.
 * Added to the local notifications plugin by native/patch-alerts.py.
 */
public class QuranAlert extends BroadcastReceiver {

    private static final Pattern REPEAT = Pattern.compile("qs_(?:(vibrate)|([a-z]+)_(both|tone))_r(\\d+)_(\\d+)");
    private static final String QUIET = "qs_silent";
    private static final String ORIGINAL = "quran.alert.original";
    private static final String ENDS = "quran.alert.ends";
    private static final String STOP = "quran.alert.STOP";

    static Notification prepare(Context context, int id, Notification notification) {
        if (Build.VERSION.SDK_INT < 26 || notification.getChannelId() == null) return notification;
        Matcher match = REPEAT.matcher(notification.getChannelId());
        if (!match.matches()) return notification;
        int seconds = Integer.parseInt(match.group(4));
        long length = Integer.parseInt(match.group(5)) * 60000L;
        ringingChannel(context, notification.getChannelId(), match, seconds);

        // Android removes the ringing notification when time is up and tells us, so we can put a quiet copy back.
        Intent ended = new Intent(context, QuranAlert.class);
        ended.putExtra(LocalNotificationManager.NOTIFICATION_INTENT_KEY, id);
        ended.putExtra(ORIGINAL, notification.clone());
        ended.putExtra(ENDS, System.currentTimeMillis() + length);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        // The Stop button ends the ringing without opening the app.
        Intent stop = new Intent(context, QuranAlert.class).setAction(STOP);
        stop.putExtra(LocalNotificationManager.NOTIFICATION_INTENT_KEY, id);
        stop.putExtra(ORIGINAL, notification.clone());
        Notification.Action button = new Notification.Action.Builder((Icon) null, "Stop",
            PendingIntent.getBroadcast(context, id, stop, flags)).build();
        Notification ringing = Notification.Builder.recoverBuilder(context, notification.clone())
            .addAction(button)
            .setTimeoutAfter(length)
            .setDeleteIntent(PendingIntent.getBroadcast(context, id, ended, flags))
            .build();
        ringing.flags |= Notification.FLAG_INSISTENT;
        return ringing;
    }

    private static void ringingChannel(Context context, String id, Matcher match, int seconds) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager.getNotificationChannel(id) != null) return;
        String tone = match.group(2);
        boolean vibrate = match.group(1) != null || "both".equals(match.group(3));
        String name = "Repeating reminders: " + (tone == null ? "vibration" : tone + (vibrate ? " and vibration" : "")) +
            ", every " + seconds + "s for " + match.group(5) + " min";
        NotificationChannel channel = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        if (tone == null) {
            channel.setSound(null, null);
        } else {
            AudioAttributes use = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            // Each file is the tone followed by silence, so looping it rings once every few seconds.
            channel.setSound(Uri.parse("android.resource://" + context.getPackageName() + "/raw/loop_" + tone + "_" + seconds), use);
        }
        channel.enableVibration(vibrate);
        if (vibrate) channel.setVibrationPattern(new long[] { 0, 180, 90, 180, seconds * 1000L - 450 });
        manager.createNotificationChannel(channel);
    }

    /** Runs on Stop, or when a ringing reminder goes away. A swipe or tap before the time is up needs nothing. */
    @Override
    @SuppressWarnings("deprecation")
    public void onReceive(Context context, Intent intent) {
        boolean stopped = STOP.equals(intent.getAction());
        if (Build.VERSION.SDK_INT < 26 || !stopped && System.currentTimeMillis() < intent.getLongExtra(ENDS, Long.MAX_VALUE) - 1000) return;
        Notification original = intent.getParcelableExtra(ORIGINAL);
        if (original == null) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager.getNotificationChannel(QUIET) == null) {
            NotificationChannel quiet = new NotificationChannel(QUIET, "Reminders: silent", NotificationManager.IMPORTANCE_LOW);
            quiet.setSound(null, null);
            manager.createNotificationChannel(quiet);
        }
        int id = intent.getIntExtra(LocalNotificationManager.NOTIFICATION_INTENT_KEY, 0);
        // Removing the ringing one first makes sure the sound stops.
        if (stopped) manager.cancel(id);
        manager.notify(id,
            Notification.Builder.recoverBuilder(context, original).setChannelId(QUIET).build());
    }
}
