package com.focus.app

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
import androidx.core.app.NotificationCompat
import kotlin.math.abs

class TimerAlertReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val isBreak = intent?.getBooleanExtra(EXTRA_BREAK, false) == true
        showAlert(context, isBreak)
    }

    companion object {
        const val ACTION_TIMER_ALERT = "com.focus.app.action.TIMER_ALERT"
        const val EXTRA_BREAK = "is_break"

        private const val CHANNEL_ID = "focus_timer_alert"
        private const val ALERT_NOTIF_ID = 2049
        private const val REQ_ALARM = 2049
        private const val PREFS_NAME = "focus_prefs"
        private const val PREF_LAST_ALERT_MS = "last_timer_alert_ms"

        fun ensureAlertChannel(context: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (nm.getNotificationChannel(CHANNEL_ID) != null) return
            val soundAttrs = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
            val ch = NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.notif_alert_channel_name),
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                enableVibration(true)
                vibrationPattern = longArrayOf(0L, 260L, 120L, 260L, 120L, 360L)
                setSound(Settings.System.DEFAULT_NOTIFICATION_URI, soundAttrs)
            }
            nm.createNotificationChannel(ch)
        }

        private fun buildAlarmPendingIntent(context: Context, isBreak: Boolean): PendingIntent {
            val intent = Intent(context, TimerAlertReceiver::class.java).apply {
                action = ACTION_TIMER_ALERT
                putExtra(EXTRA_BREAK, isBreak)
            }
            return PendingIntent.getBroadcast(
                context,
                REQ_ALARM,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        fun schedule(context: Context, leftSec: Int, isBreak: Boolean) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val pi = buildAlarmPendingIntent(context, isBreak)
            am.cancel(pi)
            if (leftSec <= 0) return

            ensureAlertChannel(context)
            val triggerAt = SystemClock.elapsedRealtime() + leftSec * 1000L
            val canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
            if (canExact) {
                try {
                    am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi)
                    return
                } catch (_: SecurityException) {
                }
            }
            am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi)
        }

        fun cancel(context: Context) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val pi = buildAlarmPendingIntent(context, false)
            am.cancel(pi)
        }

        fun cancelAlertNotification(context: Context) {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.cancel(ALERT_NOTIF_ID)
        }

        fun showAlert(context: Context, isBreak: Boolean) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val now = SystemClock.elapsedRealtime()
            val prev = prefs.getLong(PREF_LAST_ALERT_MS, -10000L)
            if (prev >= 0 && abs(now - prev) < 4000L) return
            prefs.edit().putLong(PREF_LAST_ALERT_MS, now).apply()

            ensureAlertChannel(context)

            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
                putExtra(MainActivity.EXTRA_COMMAND, "openPomo")
            }
            val openPi = PendingIntent.getActivity(
                context,
                REQ_ALARM,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val title = context.getString(
                if (isBreak) R.string.notif_break_done_title else R.string.notif_focus_done_title
            )
            val body = context.getString(
                if (isBreak) R.string.notif_break_done_body else R.string.notif_focus_done_body
            )

            val notif = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_timer)
                .setContentTitle(title)
                .setContentText(body)
                .setAutoCancel(true)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setVibrate(longArrayOf(0L, 260L, 120L, 260L, 120L, 360L))
                .setContentIntent(openPi)
                .build()

            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(ALERT_NOTIF_ID, notif)
        }
    }
}
