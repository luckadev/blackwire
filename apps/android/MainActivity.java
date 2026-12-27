package io.github.luckadev.blackwire;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.webkit.*;
import android.view.WindowInsets;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final String CAMERA = Manifest.permission.CAMERA;
    private static final String MIC = Manifest.permission.RECORD_AUDIO;
    private static final int MEDIA = 721;
    private WebView web;
    private ScreenBridge sharing;
    private PermissionRequest pending;
    private AlertDialog consent;
    private boolean active;
    private boolean requesting;
    private boolean stopped;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setDecorFitsSystemWindows(false);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.setBackgroundColor(Color.BLACK);
        android.widget.LinearLayout body = new android.widget.LinearLayout(this);
        body.setOrientation(android.widget.LinearLayout.VERTICAL);
        android.widget.Button stopScreen = new android.widget.Button(this);
        stopScreen.setText("Compartilhando a tela · Parar");
        stopScreen.setAllCaps(false);
        stopScreen.setBackgroundColor(0xff242424);
        stopScreen.setTextColor(Color.WHITE);
        stopScreen.setVisibility(android.view.View.GONE);
        body.addView(stopScreen, -1, -2);
        body.addView(web, new android.widget.LinearLayout.LayoutParams(-1, 0, 1f));
        frame.addView(body);
        sharing = new ScreenBridge(this, web, stopScreen, HOME);
        frame.setOnApplyWindowInsetsListener((v, insets) -> {
            Insets safe = insets.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            return WindowInsets.CONSUMED;
        });
        setContentView(frame);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new Content());
        web.setWebChromeClient(new Media());
        web.loadUrl(HOME);
    }

    private static boolean local(Uri uri) {
        return uri != null && "https".equals(uri.getScheme()) && HOST.equals(uri.getEncodedAuthority());
    }

    private static boolean external(Uri uri) {
        return "https".equals(uri.getScheme()) &&
                ("open.spotify.com".equals(uri.getEncodedAuthority()) ||
                 "www.youtube.com".equals(uri.getEncodedAuthority()));
    }

    private static String mime(String name) {
        if (name.endsWith(".js") || name.endsWith(".mjs")) return "text/javascript";
        if (name.endsWith(".html")) return "text/html";
        if (name.endsWith(".css")) return "text/css";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".json")) return "application/json";
        if (name.endsWith(".woff2")) return "font/woff2";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".webp")) return "image/webp";
        return null;
    }

    private static WebResourceResponse unavailable() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private final class Content extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri uri = req.getUrl();
            if (!req.isForMainFrame()) return true;
            if (local(uri)) return false;
            if (active && req.hasGesture() && !req.isRedirect() && external(uri)) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (ActivityNotFoundException ignored) {
                    Toast.makeText(MainActivity.this, "Não há navegador disponível.", Toast.LENGTH_SHORT).show();
                }
            }
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri uri = req.getUrl();
            if (!local(uri)) {
                // Only the packaged document may be loaded in the top-level WebView.
                // HTTPS subrequests are subject to the app's CSP, CORS and normal TLS checks.
                return req.isForMainFrame() || !"https".equals(uri.getScheme()) ? unavailable() : null;
            }
            String path = uri.getEncodedPath();
            if (!"GET".equals(req.getMethod()) || path == null ||
                    !path.matches("/[A-Za-z0-9_./-]+") || path.contains("..") || path.contains("//"))
                return unavailable();
            if ("/".equals(path)) path = "/index.html";
            String type = mime(path.toLowerCase(Locale.ROOT));
            if (type == null) return unavailable();
            try {
                return new WebResourceResponse(type, "UTF-8", 200, "OK",
                        Collections.singletonMap("X-Content-Type-Options", "nosniff"),
                        getAssets().open(path.substring(1)));
            } catch (IOException missing) {
                return unavailable(); // never resolve missing in-app content via DNS
            }
        }

        @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
            sharing.detach();
        }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            active = false;
            sharing.detach();
            pending = null;
            finishRequest(false);
            destroyWeb();
            finish();
            return true;
        }

        @Override public void onPageFinished(WebView view, String url) {
            if (view != web) return;
            if (HOME.equals(url)) sharing.attach();
            if (HOME.equals(url) && getPackageName().endsWith(".test")) verifyLaunch(40);
        }
    }

    private void verifyLaunch(int attempts) {
        if (web == null || isDestroyed() || attempts == 0) return;
        web.evaluateJavascript(
            "location.origin==='https://" + HOST + "' && isSecureContext && " +
            "!!document.querySelector('main#root') && !!document.querySelector('#email') && " +
            "!!document.querySelector('#password') && typeof RTCPeerConnection==='function' && " +
            "typeof navigator.mediaDevices?.getUserMedia==='function'", result -> {
                if ("true".equals(result)) Log.i("BlackwireSmoke", "secure-login-webrtc-ready");
                else if (web != null) web.postDelayed(() -> verifyLaunch(attempts - 1), 250);
            });
    }

    private boolean inApp() {
        return web != null && web.getUrl() != null && local(Uri.parse(web.getUrl()));
    }

    private final class Media extends WebChromeClient {
        @Override public void onPermissionRequest(PermissionRequest req) {
            if (!active || pending != null || requesting || !local(req.getOrigin()) || !inApp()) {
                req.deny();
                return;
            }
            List<String> labels = new ArrayList<>();
            List<String> missing = new ArrayList<>();
            for (String resource : req.getResources()) {
                String permission;
                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) {
                    permission = MIC;
                    labels.add("microfone");
                } else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) {
                    permission = CAMERA;
                    labels.add("câmera");
                } else {
                    req.deny();
                    return;
                }
                if (checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) missing.add(permission);
            }
            if (labels.isEmpty()) { req.deny(); return; }
            pending = req;
            if (!missing.isEmpty()) {
                requesting = true;
                requestPermissions(missing.toArray(new String[0]), MEDIA);
                return;
            }
            consent = new AlertDialog.Builder(MainActivity.this)
                .setTitle("Permitir acesso nesta chamada?")
                .setMessage("O BLACKWIRE solicitou acesso a " + String.join(" e ", labels) + ".")
                .setPositiveButton("Permitir", (dialog, button) -> finishRequest(true))
                .setNegativeButton("Recusar", (dialog, button) -> finishRequest(false))
                .setOnCancelListener(dialog -> finishRequest(false)).show();
        }

        @Override public void onPermissionRequestCanceled(PermissionRequest request) {
            if (pending == request) {
                pending = null;
                if (consent != null) consent.dismiss();
                consent = null;
            }
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] grants) {
        super.onRequestPermissionsResult(code, names, grants);
        if (code != MEDIA) return;
        requesting = false;
        boolean granted = grants.length > 0;
        for (int g : grants) if (g != PackageManager.PERMISSION_GRANTED) granted = false;
        finishRequest(granted && !stopped);
    }

    private void finishRequest(boolean approved) {
        PermissionRequest req = pending;
        pending = null;
        if (consent != null) consent.dismiss();
        consent = null;
        if (req == null) return;
        if (!approved || !inApp() || !local(req.getOrigin())) { req.deny(); return; }
        List<String> allowed = new ArrayList<>();
        for (String resource : req.getResources()) {
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)
                    && checkSelfPermission(MIC) == PackageManager.PERMISSION_GRANTED)
                allowed.add(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
            else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)
                    && checkSelfPermission(CAMERA) == PackageManager.PERMISSION_GRANTED)
                allowed.add(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
            else { req.deny(); return; }
        }
        req.grant(allowed.toArray(new String[0]));
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        sharing.result(code, result, data);
    }

    @Override protected void onResume() {
        super.onResume();
        if (web == null) return;
        stopped = false;
        active = true;
        web.onResume();
        sharing.resume();
    }

    @Override protected void onPause() {
        active = false;
        sharing.pause();
        super.onPause();
    }

    @Override protected void onStop() {
        stopped = true;
        sharing.stop();
        finishRequest(false);
        if (web != null) {
            web.evaluateJavascript("window.dispatchEvent(new Event('blackwire-background'))", null);
            web.onPause();
        }
        super.onStop();
    }

    @Override protected void onDestroy() {
        sharing.detach();
        finishRequest(false);
        destroyWeb();
        super.onDestroy();
    }

    private void destroyWeb() {
        if (web == null) return;
        if (web.getParent() != null) ((android.view.ViewGroup)web.getParent()).removeView(web);
        web.destroy();
        web = null;
    }
}
