package com.dalmagram.app

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView

private const val DALMAGRAM_URL = "https://gensuegfjrgdhr-ui.github.io/Dalmagram/"
private const val MEDIA_PERMISSION_REQUEST = 4102

class MainActivity : androidx.activity.ComponentActivity() {
    private var pendingMediaRequest: PermissionRequest? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            var webView by remember { mutableStateOf<WebView?>(null) }
            BackHandler(enabled = webView?.canGoBack() == true) {
                webView?.goBack()
            }
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { context ->
                    WebView(context).apply {
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.loadsImagesAutomatically = true
                        settings.javaScriptCanOpenWindowsAutomatically = false
                        webViewClient = WebViewClient()
                        webChromeClient = object : WebChromeClient() {
                            override fun onPermissionRequest(request: PermissionRequest) {
                                runOnUiThread {
                                    if (request.origin.host != "gensuegfjrgdhr-ui.github.io") {
                                        request.deny()
                                        return@runOnUiThread
                                    }
                                    val needed = mutableListOf<String>()
                                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE in request.resources &&
                                        checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                                        needed.add(Manifest.permission.RECORD_AUDIO)
                                    }
                                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE in request.resources &&
                                        checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                                        needed.add(Manifest.permission.CAMERA)
                                    }
                                    if (needed.isEmpty()) {
                                        request.grant(request.resources)
                                    } else {
                                        pendingMediaRequest = request
                                        requestPermissions(needed.distinct().toTypedArray(), MEDIA_PERMISSION_REQUEST)
                                    }
                                }
                            }
                        }
                        loadUrl(DALMAGRAM_URL)
                        webView = this
                    }
                },
                update = { webView = it }
            )
        }
    }

    @Deprecated("Deprecated in Android")
    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != MEDIA_PERMISSION_REQUEST) return
        val request = pendingMediaRequest ?: return
        pendingMediaRequest = null
        val audioOk = PermissionRequest.RESOURCE_AUDIO_CAPTURE !in request.resources ||
            checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        val videoOk = PermissionRequest.RESOURCE_VIDEO_CAPTURE !in request.resources ||
            checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        if (audioOk && videoOk) request.grant(request.resources) else request.deny()
    }
}
