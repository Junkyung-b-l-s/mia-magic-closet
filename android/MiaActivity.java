package kr.jk.miacloset.showcase;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** One application-owned HTTPS origin. Every file comes from the installed APK. */
public final class MiaActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int RECORD = 81, CAMERA = 82;
    private int pendingCode;
    private WebView game;
    private PermissionRequest pending;

    private static boolean local(Uri uri) {
        return uri != null && "https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority());
    }

    private static String mime(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".wasm")) return "application/wasm";
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".bin")) return "application/octet-stream";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".gz")) return "application/gzip";
        if (path.endsWith(".txt")) return "text/plain";
        return null;
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null,
                new ByteArrayInputStream(new byte[0]));
    }

    private WebResourceResponse asset(WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!local(uri) || !"GET".equals(request.getMethod())) return missing();
        String path = uri.getPath();
        if (path == null || !path.startsWith("/") || path.contains("..") || path.contains("\\")) return missing();
        String file = path.length() == 1 ? "index.html" : path.substring(1);
        String type = mime(file);
        if (type == null) return missing();
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        headers.put("X-Content-Type-Options", "nosniff");
        try {
            // All bundled assets are stored uncompressed by aapt2. Report an exact length to
            // the offline speech model loader and honor media requests for a byte offset.
            AssetFileDescriptor fd = getAssets().openFd(file);
            long bytes = fd.getLength();
            long start = 0;
            int status = 200;
            if (file.endsWith(".mp3")) {
                headers.put("Accept-Ranges", "bytes");
                String range = request.getRequestHeaders().get("Range");
                if (range != null && range.matches("bytes=[0-9]{1,10}-")) {
                    start = Long.parseLong(range.substring(6, range.length() - 1));
                    if (start >= bytes) {
                        fd.close();
                        return missing();
                    }
                    headers.put("Content-Range", "bytes " + start + "-" + (bytes - 1) + "/" + bytes);
                    status = 206;
                }
            }
            headers.put("Content-Length", Long.toString(bytes - start));
            InputStream input = fd.createInputStream();
            while (start > 0) {
                long skipped = input.skip(start);
                if (skipped <= 0) { input.close(); return missing(); }
                start -= skipped;
            }
            String encoding = type.startsWith("text/") || file.endsWith(".js") ? "UTF-8" : null;
            return new WebResourceResponse(type, encoding, status,
                    status == 206 ? "Partial Content" : "OK", headers, input);
        } catch (IOException exception) {
            return missing();
        }
    }

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        game = new WebView(this);
        game.setBackgroundColor(0xfff5e9f9);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        FrameLayout bounds = new FrameLayout(this);
        bounds.addView(game);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            bounds.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets edges = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(bounds);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        game.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return asset(request);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        game.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                String[] resources = request.getResources();
                if (!local(request.getOrigin()) || resources.length != 1 ||
                        (!PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resources[0]) &&
                         !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resources[0])) ||
                        pending != null || isFinishing()) {
                    request.deny();
                    return;
                }
                boolean photo = PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resources[0]);
                String permission = photo ? Manifest.permission.CAMERA : Manifest.permission.RECORD_AUDIO;
                if (checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED) {
                    request.grant(new String[]{resources[0]});
                } else {
                    pendingCode = photo ? CAMERA : RECORD;
                    pending = request;
                    requestPermissions(new String[]{permission}, pendingCode);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pending == request) pending = null;
            }
        });
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        }
        game.loadUrl("https://" + HOST + "/index.html");
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        if (code != pendingCode || pending == null) return;
        PermissionRequest request = pending;
        pending = null;
        if (!isFinishing() && results.length == 1 && results[0] == PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[]{code == CAMERA ? PermissionRequest.RESOURCE_VIDEO_CAPTURE : PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        } else request.deny();
    }

    private void back() {
        if (game == null) return;
        game.evaluateJavascript("(()=>{const b=document.querySelector('dialog[open] button[aria-label=Close]')"
                + "||document.querySelector('button[aria-label=\\\"Cancel recording\\\"]')"
                + "||document.querySelector('button[aria-label=Cancel],button[aria-label=Stop]')"
                + "||document.querySelector('.quest .q-back');if(!b)return false;b.click();return true})()",
                result -> { if (!"true".equals(result)) finish(); });
    }
    @Override public void onBackPressed() { back(); }

    private void suspendGame() {
        if (game == null) return;
        game.evaluateJavascript("window.dispatchEvent(new Event('pagehide'))", null);
        game.onPause();
    }
    @Override protected void onPause() {
        // Android's own permission dialog briefly pauses the activity.
        if (pending == null) suspendGame();
        super.onPause();
    }
    @Override protected void onStop() {
        if (pending != null) {
            pending.deny();
            pending = null;
            suspendGame();
        }
        super.onStop();
    }
    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
    }
    @Override protected void onDestroy() {
        if (game != null) {
            game.destroy();
            game = null;
        }
        super.onDestroy();
    }
}
