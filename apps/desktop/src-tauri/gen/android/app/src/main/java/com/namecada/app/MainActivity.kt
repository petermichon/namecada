package com.namecada.app

import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.ViewGroup
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // No scrim behind the three-button navigation bar: the shell is padded clear
    // of it, so the app background shows instead of a dark or white band. The
    // button colour is kept in step by ThemePlugin when the app theme changes.
    enableEdgeToEdge(
      navigationBarStyle = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT)
    )
    // `auto` leaves the platform contrast scrim on for three-button navigation;
    // disable it so the page background is what's drawn behind the buttons.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      window.isNavigationBarContrastEnforced = false
    }
    super.onCreate(savedInstanceState)

    // Keep the web view's viewport below the status bar so the page scrollbar
    // starts there too, while the document keeps its native overscroll. Only
    // the content view is padded; the top inset is then removed from what the
    // web view receives, so env(safe-area-inset-top) does not add it twice.
    val content = findViewById<ViewGroup>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val top =
        insets.getInsets(
          WindowInsetsCompat.Type.statusBars() or WindowInsetsCompat.Type.displayCutout()
        ).top
      view.setPadding(0, top, 0, 0)
      insets.inset(0, top, 0, 0)
    }
  }
}
