package com.namecada.app

import android.os.Bundle
import android.view.ViewGroup
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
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
