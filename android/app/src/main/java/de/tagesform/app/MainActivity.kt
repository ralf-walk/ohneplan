package de.tagesform.app

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ProgressBar
import java.util.regex.Pattern
import org.json.JSONObject

/**
 * Tagesform: zeigt die Web-App (Cloudflare Pages + Firebase) in einer WebView.
 * - Anmeldung per E-Mail/Passwort (Firebase), bleibt im Speicher der WebView
 * - Diktat ueber die Android-Spracherkennung (JS-Bruecke TagesformNative), weil die WebView keine Web-Spracherkennung hat
 * - Zurueck-Taste geht in der Seite zurueck
 */
class MainActivity : Activity() {

    companion object {
        const val START_URL = "https://tagesform.pages.dev/"
        private const val REQ_MIC = 1
        private const val REQ_DICT = 2
        // Hosts, die in der App bleiben duerfen (die App und ihre Vorschau-Adressen)
        private val TRUSTED_HOSTS: Pattern =
            Pattern.compile("(^|\\.)tagesform\\.pages\\.dev$")
    }

    private lateinit var web: WebView
    private lateinit var progress: ProgressBar
    private var pendingPermission: PermissionRequest? = null
    private var recognizer: SpeechRecognizer? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = FrameLayout(this)
        web = WebView(this)
        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal)
        progress.max = 100
        root.addView(web, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        root.addView(progress, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)))
        setContentView(root)

        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.databaseEnabled = true
        s.mediaPlaybackRequiresUserGesture = false
        s.cacheMode = WebSettings.LOAD_DEFAULT
        s.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        s.setSupportMultipleWindows(false)
        s.javaScriptCanOpenWindowsAutomatically = true
        // Kennung fuer die Web-App: dort wird der Google-Login ausgeblendet
        s.userAgentString = s.userAgentString + " TagesformApp"
        web.addJavascriptInterface(DictBridge(), "TagesformNative")

        val cookies = CookieManager.getInstance()
        cookies.setAcceptCookie(true)
        cookies.setAcceptThirdPartyCookies(web, true)

        web.setWebViewClient(object : WebViewClient() {
            // (wird auf neueren Android-Versionen automatisch von der Request-Variante aufgerufen)
            @Suppress("OVERRIDE_DEPRECATION")
            override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean {
                return handleUrl(Uri.parse(url))
            }

            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                progress.visibility = View.VISIBLE
            }

            override fun onPageFinished(view: WebView, url: String?) {
                progress.visibility = View.GONE
                CookieManager.getInstance().flush()
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) showOfflinePage()
            }
        })

        web.setWebChromeClient(object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                progress.progress = newProgress
            }

            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread { handlePermission(request) }
            }
        })

        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState)
        } else {
            web.loadUrl(urlFromIntent(intent) ?: START_URL)
        }
    }

    // ---- Links ---------------------------------------------------------

    private fun isTrusted(host: String?): Boolean {
        if (host == null) return false
        return TRUSTED_HOSTS.matcher(host).find()
    }

    /** true = wir kuemmern uns selbst, false = WebView laedt die Seite */
    private fun handleUrl(uri: Uri): Boolean {
        val scheme = uri.scheme ?: return true
        if (scheme == "about" || scheme == "data" || scheme == "blob") return false
        val host = uri.host
        if (isTrusted(host)) return false
        if (host == "accounts.google.com") {
            AlertDialog.Builder(this)
                .setTitle("Google-Anmeldung geht hier nicht")
                .setMessage(
                    "Google erlaubt die Anmeldung nicht innerhalb von Apps.\n\n" +
                    "Melde dich mit E-Mail und Passwort an. Hast du dein Konto mit Google angelegt, " +
                    "öffne Tagesform einmal im Browser und lege unter Profil > Daten " +
                    "ein Passwort für die Handy-App fest."
                )
                .setPositiveButton("OK", null)
                .show()
            return true
        }
        // alles andere (fremde Seiten, mailto: usw.) im normalen Browser oeffnen
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (e: Exception) {
            // keine passende App
        }
        return true
    }

    private fun urlFromIntent(i: Intent?): String? {
        val data = i?.data ?: return null
        return if (data.scheme == "https" && isTrusted(data.host)) data.toString() else null
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        urlFromIntent(intent)?.let { web.loadUrl(it) }
    }

    // ---- Mikrofon --------------------------------------------------------

    private fun handlePermission(request: PermissionRequest) {
        var wantsMic = false
        for (r in request.resources) if (r == PermissionRequest.RESOURCE_AUDIO_CAPTURE) wantsMic = true
        if (!wantsMic || !isTrusted(request.origin.host)) {
            request.deny()
            return
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
        } else {
            pendingPermission?.deny()
            pendingPermission = request
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), REQ_MIC)
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        if (requestCode == REQ_DICT) {
            if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) startDictation()
            else dictEvent("error", "permission")
            return
        }
        if (requestCode != REQ_MIC) return
        val req = pendingPermission ?: return
        pendingPermission = null
        if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            req.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
        } else {
            req.deny()
        }
    }

    // ---- Diktat ueber die Android-Spracherkennung ----------------------

    inner class DictBridge {
        @JavascriptInterface
        fun available(): Boolean = SpeechRecognizer.isRecognitionAvailable(this@MainActivity)

        @JavascriptInterface
        fun start() {
            runOnUiThread { requestDictation() }
        }

        @JavascriptInterface
        fun stop() {
            runOnUiThread { recognizer?.stopListening() }
        }
    }

    private fun requestDictation() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) startDictation()
        else requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), REQ_DICT)
    }

    private fun dictEvent(type: String, text: String) {
        web.evaluateJavascript(
            "window.tfNativeDict&&window.tfNativeDict._ev(" + JSONObject.quote(type) + "," + JSONObject.quote(text) + ")", null
        )
    }

    private fun firstResult(b: Bundle?): String {
        val list = b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) ?: return ""
        return if (list.isEmpty()) "" else list[0]
    }

    private fun startDictation() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            dictEvent("error", "unavailable")
            return
        }
        recognizer?.destroy()
        val r = SpeechRecognizer.createSpeechRecognizer(this)
        recognizer = r
        r.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) { dictEvent("state", "listening") }
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onError(error: Int) {
                dictEvent("error", if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) "permission" else "e" + error)
                dictEvent("state", "idle")
            }
            override fun onResults(results: Bundle?) {
                val t = firstResult(results)
                if (t.length > 0) dictEvent("final", t)
                dictEvent("state", "idle")
            }
            override fun onPartialResults(partialResults: Bundle?) {
                val t = firstResult(partialResults)
                if (t.length > 0) dictEvent("partial", t)
            }
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })
        val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "de-DE")
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
        r.startListening(i)
    }

    // ---- Offline, Zurueck, Lebenszyklus ---------------------------------

    private fun showOfflinePage() {
        val html = """
            <html><head><meta name="viewport" content="width=device-width,initial-scale=1">
            <style>body{font-family:sans-serif;display:flex;flex-direction:column;align-items:center;
            justify-content:center;height:90vh;margin:0;text-align:center;color:#222;padding:0 24px}
            a{margin-top:20px;padding:14px 28px;background:#2347ff;color:#fff;border-radius:12px;
            text-decoration:none;font-size:17px}</style></head>
            <body><h2>Keine Verbindung</h2>
            <p>Tagesform braucht zum Öffnen kurz Internet. Danach läuft das Eintragen auch ohne Netz weiter.</p>
            <a href="$START_URL">Nochmal versuchen</a></body></html>
        """.trimIndent()
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null)
    }

    @Suppress("OVERRIDE_DEPRECATION")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
        web.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
    }

    override fun onDestroy() {
        recognizer?.destroy()
        web.destroy()
        super.onDestroy()
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()
}
