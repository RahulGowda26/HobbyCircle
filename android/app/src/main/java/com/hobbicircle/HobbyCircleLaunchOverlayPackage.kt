package com.hobbicircle

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

class HobbyCircleLaunchOverlayPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(HobbyCircleLaunchOverlayModule(reactContext))

  override fun createViewManagers(
    reactContext: ReactApplicationContext
  ): List<ViewManager<*, *>> = emptyList()
}

class HobbyCircleLaunchOverlayModule(
  reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {
  override fun getName() = "HobbyCircleLaunchOverlay"

  @ReactMethod
  fun hideLaunchIcon() {
    reactApplicationContext.currentActivity?.let { activity ->
      activity.runOnUiThread {
        (activity as? MainActivity)?.hideLaunchIconOverlay()
      }
    }
  }
}
