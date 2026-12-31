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
import kotlin.math.max

class TimerAlertReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != ACTION_TIMER_ALERT) return
        val intentToken = intent.getLongExtra(EXTRA_TOKEN, 0L)
        val fallbackBreak = intent.getBooleanExtra(EXTRA_BREAK, false)

        val shouldFire: Boolean
        val effectiveBreak: Boolean
        val rescheduleSec: Int
        val rescheduleToken: Long

        synchronized(LOCK) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val active = prefs.getBoolean(PREF_ALERT_ACTIVE, false)
            if (!active) return

            val storedToken = prefs.getLong(PREF_ALERT_TOKEN, 0L)
            if (intentToken > 0L && storedToken > 0L && intentToken != storedToken) return

            effectiveBreak = if (prefs.contains(PREF_ALERT_BREAK)) {
                prefs.getBoolean(PREF_ALERT_BREAK, fallbackBreak)
            } else {
                fallbackBreak
            }

            val endElapsed = prefs.getLong(PREF_ALERT_END_ELAPSED, 0L)
            val endWall = prefs.getLong(PREF_ALERT_END_WALL, 0L)
            val nowElapsed = SystemClock.elapsedRealtime()
            val nowWall = System.currentTimeMillis()

            // Guard against reboot resetting elapsedRealtime while wall clock stayed valid
            val elapsedLooksValid = endElapsed > 0L && endElapsed <= nowElapsed + MAX_SESSION_MS
            val remMs = when {
                elapsedLooksValid -> endElapsed - nowElapsed
                endWall > 0L -> endWall - nowWall
                else -> -1L
            }

            if (remMs > EARLY_TOLERANCE_MS) {
                shouldFire = false
                rescheduleSec = ((remMs + 999L) / 1000L).toInt().coerceAtLeast(1)
                rescheduleToken = storedToken
            } else if (endElapsed <= 0L && endWall <= 0L) {
                clearStoredAlertLocked(prefs, storedToken + 1L)
                return
            } else {
                // Consume atomically so LiveTimerService and AlarmManager can never double-fire
                shouldFire = true
                rescheduleSec = 0
                rescheduleToken = storedToken
                clearStoredAlertLocked(prefs, storedToken + 1L)
            }
        }

        if (!shouldFire) {
            if (rescheduleSec > 0) {
                scheduleAlarmInternal(context, rescheduleSec, effectiveBreak, rescheduleToken)
            }
            return
        }
        showAlert(context, effectiveBreak)
    }

    data class ScheduleResult(
        val token: Long,
        val endElapsedMs: Long,
        val endWallMs: Long
    )

    companion object {
        const val ACTION_TIMER_ALERT = "com.focus.app.action.TIMER_ALERT"
        const val EXTRA_BREAK = "is_break"
        const val EXTRA_TOKEN = "alert_token"

        private const val CHANNEL_ID = "focus_timer_alert"
        private const val ALERT_NOTIF_ID = 2049
        private const val REQ_ALARM = 2049
        private const val PREFS_NAME = "focus_prefs"
        private const val PREF_LAST_ALERT_MS = "last_timer_alert_ms"
        private const val PREF_LAST_ALERT_WALL_MS = "last_timer_alert_wall_ms"
        private const val PREF_ALERT_ACTIVE = "timer_alert_active"
        private const val PREF_ALERT_TOKEN = "timer_alert_token"
        private const val PREF_ALERT_END_ELAPSED = "timer_alert_end_elapsed"
        private const val PREF_ALERT_END_WALL = "timer_alert_end_wall"
        private const val PREF_ALERT_BREAK = "timer_alert_break"

        private const val EARLY_TOLERANCE_MS = 2000L
        private const val RESCHEDULE_THRESHOLD_MS = 2500L
        private const val DUPLICATE_WINDOW_MS = 5000L
        private const val MAX_SESSION_MS = 4L * 3600L * 1000L

        private val LOCK = Any()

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

        private fun clearStoredAlertLocked(
            prefs: android.content.SharedPreferences,
            nextToken: Long
        ) {
            prefs.edit()
                .putBoolean(PREF_ALERT_ACTIVE, false)
                .putLong(PREF_ALERT_TOKEN, max(1L, nextToken))
                .putLong(PREF_ALERT_END_ELAPSED, 0L)
                .putLong(PREF_ALERT_END_WALL, 0L)
                .commit()
        }

        private fun buildAlarmPendingIntent(
            context: Context,
            isBreak: Boolean,
            token: Long
        ): PendingIntent {
            val intent = Intent(context, TimerAlertReceiver::class.java).apply {
                action = ACTION_TIMER_ALERT
                putExtra(EXTRA_BREAK, isBreak)
                putExtra(EXTRA_TOKEN, token)
            }
            return PendingIntent.getBroadcast(
                context,
                REQ_ALARM,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        private fun scheduleAlarmInternal(
            context: Context,
            leftSec: Int,
            isBreak: Boolean,
            token: Long
        ) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val pi = buildAlarmPendingIntent(context, isBreak, token)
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

        fun schedule(context: Context, leftSec: Int, isBreak: Boolean): ScheduleResult {
            if (leftSec <= 0) {
                cancel(context)
                return ScheduleResult(0L, 0L, 0L)
            }
            val nowElapsed = SystemClock.elapsedRealtime()
            val nowWall = System.currentTimeMillis()
            val targetElapsed = nowElapsed + leftSec * 1000L
            val targetWall = nowWall + leftSec * 1000L

            val result: ScheduleResult
            val needAlarmReset: Boolean

            synchronized(LOCK) {
                val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                val active = prefs.getBoolean(PREF_ALERT_ACTIVE, false)
                val storedToken = prefs.getLong(PREF_ALERT_TOKEN, 0L)
                val storedBreak = prefs.getBoolean(PREF_ALERT_BREAK, false)
                val storedEndElapsed = prefs.getLong(PREF_ALERT_END_ELAPSED, 0L)
                val storedEndWall = prefs.getLong(PREF_ALERT_END_WALL, 0L)

                val sameSchedule = active &&
                    storedToken > 0L &&
                    storedBreak == isBreak &&
                    storedEndElapsed > nowElapsed &&
                    abs(storedEndElapsed - targetElapsed) < RESCHEDULE_THRESHOLD_MS

                if (sameSchedule) {
                    result = ScheduleResult(storedToken, storedEndElapsed, storedEndWall)
                    needAlarmReset = false
                } else {
                    val nextToken = max(1L, storedToken + 1L)
                    prefs.edit()
                        .putBoolean(PREF_ALERT_ACTIVE, true)
                        .putLong(PREF_ALERT_TOKEN, nextToken)
                        .putLong(PREF_ALERT_END_ELAPSED, targetElapsed)
                        .putLong(PREF_ALERT_END_WALL, targetWall)
                        .putBoolean(PREF_ALERT_BREAK, isBreak)
                        .commit()
                    result = ScheduleResult(nextToken, targetElapsed, targetWall)
                    needAlarmReset = true
                }
            }

            if (needAlarmReset) {
                scheduleAlarmInternal(context, leftSec, isBreak, result.token)
            }
            return result
        }

        fun cancel(context: Context) {
            synchronized(LOCK) {
                val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                val nextToken = prefs.getLong(PREF_ALERT_TOKEN, 0L) + 1L
                clearStoredAlertLocked(prefs, nextToken)
            }
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val pi = buildAlarmPendingIntent(context, false, 0L)
            am.cancel(pi)
        }

        fun isAlertActive(context: Context): Boolean {
            synchronized(LOCK) {
                val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                return prefs.getBoolean(PREF_ALERT_ACTIVE, false)
            }
        }

        /**
         * Returns remaining seconds (>0) if the given token is still active and has time left,
         * 0 if it is active and ready to fire, or -1 if it was cancelled/superseded.
         */
        fun checkRemainingSecForToken(context: Context, expectedToken: Long): Int {
            synchronized(LOCK) {
                val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                if (!prefs.getBoolean(PREF_ALERT_ACTIVE, false)) return -1
                val storedToken = prefs.getLong(PREF_ALERT_TOKEN, 0L)
                if (expectedToken > 0L && storedToken > 0L && expectedToken != storedToken) return -1
                val endElapsed = prefs.getLong(PREF_ALERT_END_ELAPSED, 0L)
                if (endElapsed <= 0L) return -1
                val remMs = endElapsed - SystemClock.elapsedRealtime()
                return if (remMs <= 0L) 0 else ((remMs + 999L) / 1000L).toInt()
            }
        }

        fun showAlertFromService(context: Context, isBreak: Boolean, expectedToken: Long): Boolean {
            val effectiveBreak: Boolean
            synchronized(LOCK) {
                val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                if (!prefs.getBoolean(PREF_ALERT_ACTIVE, false)) return false
                val storedToken = prefs.getLong(PREF_ALERT_TOKEN, 0L)
                if (expectedToken > 0L && storedToken > 0L && expectedToken != storedToken) return false
                val endElapsed = prefs.getLong(PREF_ALERT_END_ELAPSED, 0L)
                if (endElapsed <= 0L) return false
                val remMs = endElapsed - SystemClock.elapsedRealtime()
                if (remMs > 1500L) return false
                effectiveBreak = if (prefs.contains(PREF_ALERT_BREAK)) {
                    prefs.getBoolean(PREF_ALERT_BREAK, isBreak)
                } else {
                    isBreak
                }
                clearStoredAlertLocked(prefs, storedToken + 1L)
            }
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            am.cancel(buildAlarmPendingIntent(context, effectiveBreak, 0L))
            showAlert(context, effectiveBreak)
            return true
        }

        fun cancelAlertNotification(context: Context, onlyIfOlderThanMs: Long = 0L) {
            if (onlyIfOlderThanMs > 0L) {
                synchronized(LOCK) {
                    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    val lastElapsed = prefs.getLong(PREF_LAST_ALERT_MS, -10000L)
                    val lastWall = prefs.getLong(PREF_LAST_ALERT_WALL_MS, 0L)
                    val nowElapsed = SystemClock.elapsedRealtime()
                    val nowWall = System.currentTimeMillis()
                    val elapsedRecent = lastElapsed >= 0L && nowElapsed >= lastElapsed && (nowElapsed - lastElapsed) < onlyIfOlderThanMs
                    val wallRecent = lastWall > 0L && nowWall >= lastWall && (nowWall - lastWall) < onlyIfOlderThanMs
                    if (elapsedRecent || wallRecent) return
                }
            }
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.cancel(ALERT_NOTIF_ID)
        }

        fun showAlert(context: Context, isBreak: Boolean) {
            synchronized(LOCK) {
                val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                val nowElapsed = SystemClock.elapsedRealtime()
                val nowWall = System.currentTimeMillis()
                val prevElapsed = prefs.getLong(PREF_LAST_ALERT_MS, -10000L)
                val prevWall = prefs.getLong(PREF_LAST_ALERT_WALL_MS, 0L)
                val dupElapsed = prevElapsed >= 0L && nowElapsed >= prevElapsed && abs(nowElapsed - prevElapsed) < DUPLICATE_WINDOW_MS
                val dupWall = prevWall > 0L && nowWall >= prevWall && abs(nowWall - prevWall) < DUPLICATE_WINDOW_MS
                if (dupElapsed || dupWall) return
                prefs.edit()
                    .putLong(PREF_LAST_ALERT_MS, nowElapsed)
                    .putLong(PREF_LAST_ALERT_WALL_MS, nowWall)
                    .commit()
            }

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
