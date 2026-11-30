package com.namecada.app

import android.app.Activity
import android.graphics.drawable.ColorDrawable
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsControllerCompat
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin

@InvokeArg
class SetThemeArgs {
  var dark: Boolean = false
}

/**
 * Repaints the native strip above the inset web view. The web app owns the
 * light/dark choice, so it reports the theme here; the window background and
 * the status bar icon colour follow it instead of the system's uiMode.
 */
@TauriPlugin
class ThemePlugin(private val activity: Activity) : Plugin(activity) {
  @Command
  fun setBackground(invoke: Invoke) {
    try {
      val args = invoke.parseArgs(SetThemeArgs::class.java)
      val color =
        ContextCompat.getColor(
          activity,
          if (args.dark) R.color.app_background_dark else R.color.app_background_light
        )
      activity.runOnUiThread {
        activity.window.setBackgroundDrawable(ColorDrawable(color))
        val controller = WindowInsetsControllerCompat(activity.window, activity.window.decorView)
        controller.isAppearanceLightStatusBars = !args.dark
        controller.isAppearanceLightNavigationBars = !args.dark
      }
      invoke.resolve()
    } catch (ex: Exception) {
      invoke.reject(ex.message)
    }
  }
}
