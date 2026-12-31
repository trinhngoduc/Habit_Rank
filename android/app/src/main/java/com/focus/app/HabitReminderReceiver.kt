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
import android.provider.Settings
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import kotlin.math.abs

class HabitReminderReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != ACTION_HABIT_REMINDER) return
        val targetTs = intent.getLongExtra(EXTRA_TARGET_TS, 0L)
        if (targetTs > 0L) {
            val nowMs = System.currentTimeMillis()
            if (nowMs < targetTs - 15_000L) return
            if (nowMs > targetTs + 6L * 3600_000L) return
        }
        val tag = intent.getStringExtra(EXTRA_TAG).orEmpty().ifEmpty { "habit-reminder" }
        val title = intent.getStringExtra(EXTRA_TITLE).orEmpty().ifEmpty { "Focus · Nhắc thói quen" }
        val body = intent.getStringExtra(EXTRA_BODY).orEmpty()
        val urgent = intent.getBooleanExtra(EXTRA_URGENT, false)
        showNow(context, tag, title, body, urgent)
    }

    companion object {
        const val ACTION_HABIT_REMINDER = "com.focus.app.action.HABIT_REMINDER"
        const val EXTRA_TAG = "habit_tag"
        const val EXTRA_TITLE = "habit_title"
        const val EXTRA_BODY = "habit_body"
        const val EXTRA_URGENT = "habit_urgent"
        const val EXTRA_TARGET_TS = "habit_target_ts"

        private const val CHANNEL_ID = "habit_streak_reminders"
        private const val PREFS_NAME = "focus_prefs"
        private const val PREF_REQ_CODES = "habit_reminder_req_codes"
        private const val BASE_REQ = 4000

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (nm.getNotificationChannel(CHANNEL_ID) != null) return
            val soundAttrs = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
            val ch = NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.notif_habit_channel_name),
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                enableVibration(true)
                vibrationPattern = longArrayOf(0L, 180L, 100L, 180L)
                setSound(Settings.System.DEFAULT_NOTIFICATION_URI, soundAttrs)
            }
            nm.createNotificationChannel(ch)
        }

        private fun reqCodeForTag(tag: String): Int {
            return BASE_REQ + ((tag.hashCode() and 0x7fffffff) % 40000)
        }

        private fun buildPendingIntent(
            context: Context,
            reqCode: Int,
            tag: String,
            title: String,
            body: String,
            urgent: Boolean,
            targetTs: Long
        ): PendingIntent {
            val intent = Intent(context, HabitReminderReceiver::class.java).apply {
                action = ACTION_HABIT_REMINDER
                putExtra(EXTRA_TAG, tag)
                putExtra(EXTRA_TITLE, title)
                putExtra(EXTRA_BODY, body)
                putExtra(EXTRA_URGENT, urgent)
                putExtra(EXTRA_TARGET_TS, targetTs)
            }
            return PendingIntent.getBroadcast(
                context,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        fun cancelAll(context: Context) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val saved = prefs.getStringSet(PREF_REQ_CODES, emptySet()).orEmpty()
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            saved.forEach { codeStr ->
                val reqCode = codeStr.toIntOrNull() ?: return@forEach
                val intent = Intent(context, HabitReminderReceiver::class.java).apply {
                    action = ACTION_HABIT_REMINDER
                }
                val pi = PendingIntent.getBroadcast(
                    context,
                    reqCode,
                    intent,
                    PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
                )
                if (pi != null) {
                    am.cancel(pi)
                    pi.cancel()
                }
            }
            prefs.edit().remove(PREF_REQ_CODES).apply()
        }

        fun scheduleAll(context: Context, jsonStr: String) {
            cancelAll(context)
            if (jsonStr.isBlank()) return
            val arr = try {
                JSONArray(jsonStr)
            } catch (_: Exception) {
                return
            }
            if (arr.length() == 0) return

            ensureChannel(context)
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val nowMs = System.currentTimeMillis()
            val canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
            val newCodes = mutableSetOf<String>()

            for (i in 0 until arr.length()) {
                val item = arr.optJSONObject(i) ?: continue
                val ts = item.optLong("ts", 0L)
                if (ts <= nowMs + 3000L) continue
                val tag = item.optString("tag", "hr:$i")
                val title = item.optString("title", "Focus · Nhắc thói quen")
                val body = item.optString("body", "")
                val urgent = item.optBoolean("urgent", false)
                val reqCode = reqCodeForTag(tag)
                val pi = buildPendingIntent(context, reqCode, tag, title, body, urgent, ts)
                newCodes.add(reqCode.toString())
                if (canExact) {
                    try {
                        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ts, pi)
                        continue
                    } catch (_: SecurityException) {
                    }
                }
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ts, pi)
            }
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putStringSet(PREF_REQ_CODES, newCodes)
                .apply()
        }

        fun showNow(context: Context, tag: String, title: String, body: String, urgent: Boolean) {
            ensureChannel(context)
            val reqCode = reqCodeForTag(tag)
            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
                putExtra(MainActivity.EXTRA_COMMAND, "openHabit")
            }
            val openPi = PendingIntent.getActivity(
                context,
                reqCode,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val notif = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_timer)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setPriority(if (urgent) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setVibrate(longArrayOf(0L, 180L, 100L, 180L))
                .setContentIntent(openPi)
                .build()
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(reqCode, notif)
        }
    }
}
