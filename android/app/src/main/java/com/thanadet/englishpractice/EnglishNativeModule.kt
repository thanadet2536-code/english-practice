package com.thanadet.englishpractice

import android.Manifest
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap

class EnglishNativeModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  companion object {
    const val NAME = "EnglishNative"
    private const val REQ_SPEECH = 49101
  }

  @Volatile
  private var pendingDialogPromise: Promise? = null

  private var speechRecognizer: SpeechRecognizer? = null
  private var pendingInAppPromise: Promise? = null

  private val activityEventListener = object : BaseActivityEventListener() {
    override fun onActivityResult(
      activity: Activity,
      requestCode: Int,
      resultCode: Int,
      data: Intent?,
    ) {
      if (requestCode != REQ_SPEECH) return
      val promise = pendingDialogPromise ?: return
      pendingDialogPromise = null

      if (resultCode != Activity.RESULT_OK) {
        promise.reject("SPEECH_CANCELLED", "Speech recognition dialog was cancelled.")
        return
      }

      val matches = data
        ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
        ?.map { it.trim() }
        ?.filter { it.isNotEmpty() }
        ?: emptyList()

      val transcript = matches.firstOrNull().orEmpty()
      if (transcript.isEmpty()) {
        promise.reject("SPEECH_EMPTY", "No speech was recognized.")
        return
      }

      promise.resolve(buildSpeechResult(transcript, matches))
    }
  }

  init {
    reactContext.addActivityEventListener(activityEventListener)
  }

  override fun getName(): String = NAME

  @ReactMethod
  fun copyToClipboard(text: String, promise: Promise) {
    UiThreadUtil.runOnUiThread {
      try {
        val clipboard =
          reactApplicationContext.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        if (clipboard == null) {
          promise.reject("CLIPBOARD_UNAVAILABLE", "Clipboard service is not available.")
          return@runOnUiThread
        }
        val clip = ClipData.newPlainText("English Practice", text)
        clipboard.setPrimaryClip(clip)
        promise.resolve(true)
      } catch (e: Exception) {
        promise.reject("CLIPBOARD_ERROR", e.message ?: "Failed to copy text to clipboard.", e)
      }
    }
  }

  @ReactMethod
  fun isSpeechAvailable(promise: Promise) {
    try {
      val inAppAvailable = SpeechRecognizer.isRecognitionAvailable(reactApplicationContext)
      val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
      val activities = reactApplicationContext.packageManager.queryIntentActivities(intent, 0)
      promise.resolve(inAppAvailable || activities.isNotEmpty())
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun recognizeWithDialog(locale: String, prompt: String, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Current activity is unavailable.")
      return
    }

    pendingDialogPromise?.reject("SPEECH_SUPERSEDED", "Replaced by a newer speech recognition request.")
    pendingDialogPromise = promise

    val safeLocale = locale.ifBlank { "en-US" }
    val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
      putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
      putExtra(RecognizerIntent.EXTRA_LANGUAGE, safeLocale)
      putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, safeLocale)
      putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
      if (prompt.isNotBlank()) {
        putExtra(RecognizerIntent.EXTRA_PROMPT, prompt)
      }
    }

    try {
      activity.startActivityForResult(intent, REQ_SPEECH)
    } catch (e: Exception) {
      pendingDialogPromise = null
      promise.reject("SPEECH_DIALOG_ERROR", e.message ?: "Unable to start speech recognition dialog.", e)
    }
  }

  @ReactMethod
  fun startInAppListening(locale: String, promise: Promise) {
    UiThreadUtil.runOnUiThread {
      if (!SpeechRecognizer.isRecognitionAvailable(reactApplicationContext)) {
        promise.reject("SPEECH_UNAVAILABLE", "In-app speech recognition is not available on this device.")
        return@runOnUiThread
      }

      val hasAudioPermission = ContextCompat.checkSelfPermission(
        reactApplicationContext,
        Manifest.permission.RECORD_AUDIO
      ) == PackageManager.PERMISSION_GRANTED
      if (!hasAudioPermission) {
        promise.reject("SPEECH_PERMISSION_DENIED", "Microphone permission is required for speech recognition.")
        return@runOnUiThread
      }

      destroyRecognizerLocked()
      pendingInAppPromise?.reject("SPEECH_SUPERSEDED", "Replaced by a newer listening session.")
      pendingInAppPromise = promise

      val safeLocale = locale.ifBlank { "en-US" }
      try {
        val recognizer = SpeechRecognizer.createSpeechRecognizer(reactApplicationContext)
        speechRecognizer = recognizer

        recognizer.setRecognitionListener(object : RecognitionListener {
          override fun onReadyForSpeech(params: Bundle?) = Unit
          override fun onBeginningOfSpeech() = Unit
          override fun onRmsChanged(rmsdB: Float) = Unit
          override fun onBufferReceived(buffer: ByteArray?) = Unit
          override fun onEndOfSpeech() = Unit
          override fun onPartialResults(partialResults: Bundle?) = Unit
          override fun onEvent(eventType: Int, params: Bundle?) = Unit

          override fun onError(error: Int) {
            val activePromise = pendingInAppPromise
            pendingInAppPromise = null
            destroyRecognizerLocked()
            activePromise?.reject(speechErrorCode(error), speechErrorMessage(error))
          }

          override fun onResults(results: Bundle?) {
            val activePromise = pendingInAppPromise
            pendingInAppPromise = null
            destroyRecognizerLocked()
            if (activePromise == null) return

            val matches = results
              ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
              ?.map { it.trim() }
              ?.filter { it.isNotEmpty() }
              ?: emptyList()

            val transcript = matches.firstOrNull().orEmpty()
            if (transcript.isEmpty()) {
              activePromise.reject("SPEECH_EMPTY", "No speech was recognized.")
              return
            }

            activePromise.resolve(buildSpeechResult(transcript, matches))
          }
        })

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
          putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
          putExtra(RecognizerIntent.EXTRA_LANGUAGE, safeLocale)
          putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, safeLocale)
          putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, reactApplicationContext.packageName)
          putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
          putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        }

        recognizer.startListening(intent)
      } catch (e: Exception) {
        val activePromise = pendingInAppPromise
        pendingInAppPromise = null
        destroyRecognizerLocked()
        activePromise?.reject("SPEECH_START_ERROR", e.message ?: "Failed to start speech recognizer.", e)
      }
    }
  }

  @ReactMethod
  fun stopInAppListening() {
    UiThreadUtil.runOnUiThread {
      try {
        speechRecognizer?.stopListening()
      } catch (_: Exception) {
        // Ignore stop errors if recognizer already stopped or was released
      }
    }
  }

  override fun invalidate() {
    reactApplicationContext.removeActivityEventListener(activityEventListener)
    pendingDialogPromise?.reject("MODULE_INVALIDATED", "EnglishNativeModule was invalidated.")
    pendingDialogPromise = null

    UiThreadUtil.runOnUiThread {
      pendingInAppPromise?.reject("MODULE_INVALIDATED", "EnglishNativeModule was invalidated.")
      pendingInAppPromise = null
      destroyRecognizerLocked()
    }
    super.invalidate()
  }

  private fun destroyRecognizerLocked() {
    val current = speechRecognizer
    speechRecognizer = null
    if (current != null) {
      try {
        current.cancel()
      } catch (_: Exception) {
        // Ignore cancel errors during teardown
      }
      try {
        current.destroy()
      } catch (_: Exception) {
        // Ignore destroy errors during teardown
      }
    }
  }

  private fun buildSpeechResult(transcript: String, alternatives: List<String>): WritableMap {
    val map = Arguments.createMap()
    map.putString("transcript", transcript)
    val array = Arguments.createArray()
    for (item in alternatives) {
      array.pushString(item)
    }
    map.putArray("alternatives", array)
    return map
  }

  private fun speechErrorCode(error: Int): String = when (error) {
    SpeechRecognizer.ERROR_AUDIO -> "SPEECH_AUDIO_ERROR"
    SpeechRecognizer.ERROR_CLIENT -> "SPEECH_CLIENT_ERROR"
    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "SPEECH_PERMISSION_DENIED"
    SpeechRecognizer.ERROR_NETWORK -> "SPEECH_NETWORK_ERROR"
    SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "SPEECH_NETWORK_TIMEOUT"
    SpeechRecognizer.ERROR_NO_MATCH -> "SPEECH_NO_MATCH"
    SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "SPEECH_BUSY"
    SpeechRecognizer.ERROR_SERVER -> "SPEECH_SERVER_ERROR"
    SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "SPEECH_TIMEOUT"
    else -> "SPEECH_ERROR_$error"
  }

  private fun speechErrorMessage(error: Int): String = when (error) {
    SpeechRecognizer.ERROR_AUDIO -> "Audio recording error."
    SpeechRecognizer.ERROR_CLIENT -> "Client side speech recognition error."
    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Insufficient microphone permissions."
    SpeechRecognizer.ERROR_NETWORK -> "Network error during speech recognition."
    SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Network timeout during speech recognition."
    SpeechRecognizer.ERROR_NO_MATCH -> "No speech match found."
    SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "Speech recognizer is busy."
    SpeechRecognizer.ERROR_SERVER -> "Speech recognition server error."
    SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "No speech input detected."
    else -> "Speech recognition failed with error code $error."
  }
}
