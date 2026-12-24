package at.damessner.tower;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Tower shell: loads the live game from GitHub Pages (auto-updates on every
 * push to main), falls back to the bundled copy when offline, and checks
 * GitHub Releases once a day for a newer APK.
 */
public class MainActivity extends Activity {
    private static final String REMOTE_URL = "https://damessner.github.io/tower/";
    private static final String BUNDLED_URL = "file:///android_asset/index.html";
    private static final String RELEASES_API =
            "https://api.github.com/repos/damessner/tower/releases/latest";
    private static final long UPDATE_CHECK_INTERVAL_MS = 24L * 60 * 60 * 1000;

    private WebView webView;
    private boolean fellBackToBundled = false;
    private boolean announcedOnline = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(8, 11, 18));
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                if (!announcedOnline && url != null && url.startsWith(REMOTE_URL)) {
                    announcedOnline = true;
                    Toast.makeText(MainActivity.this,
                            "Tower " + versionName() + " · live version",
                            Toast.LENGTH_SHORT).show();
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request,
                                        WebResourceError error) {
                Log.e("Tower", "Load error: " + error.getDescription()
                        + " for " + request.getUrl());
                if (request.isForMainFrame()) {
                    fallbackOrError(view, String.valueOf(error.getDescription()),
                            String.valueOf(request.getUrl()));
                }
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request,
                                            WebResourceResponse errorResponse) {
                Log.e("Tower", "HTTP " + errorResponse.getStatusCode()
                        + " for " + request.getUrl());
                if (request.isForMainFrame()
                        && errorResponse.getStatusCode() >= 400) {
                    fallbackOrError(view, "HTTP " + errorResponse.getStatusCode(),
                            String.valueOf(request.getUrl()));
                }
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.d("Tower", "Console: " + m.message()
                        + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        // Cache hashed assets, but the cache-busting query on the page URL
        // below forces a fresh index.html on every launch.
        s.setCacheMode(WebSettings.LOAD_DEFAULT);

        setContentView(webView);
        hideSystemUi();
        if (savedInstanceState == null) {
            webView.loadUrl(REMOTE_URL + "?t=" + System.currentTimeMillis());
        } else {
            webView.restoreState(savedInstanceState);
        }
        checkForUpdate();
    }

    private void fallbackOrError(WebView view, String description, String url) {
        if (!fellBackToBundled && url != null && url.startsWith("https://")) {
            fellBackToBundled = true;
            Toast.makeText(this, "Offline — bundled version", Toast.LENGTH_LONG).show();
            view.loadUrl(BUNDLED_URL);
            return;
        }
        String msg = "<body style='background:#1a0b12;color:#ffd7d7;"
                + "font-family:monospace;padding:24px'>"
                + "<h2>Tower failed to load</h2><p>" + description + "</p><p>" + url
                + "</p><p>Screenshot this and send it to Muse.</p></body>";
        view.loadDataWithBaseURL(null, msg, "text/html", "UTF-8", null);
    }

    private String versionName() {
        try {
            PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            return info.versionName != null ? info.versionName : "1.3";
        } catch (Exception e) {
            return "1.3";
        }
    }

    /** Once a day, ask GitHub for the latest release; offer its APK if newer. */
    private void checkForUpdate() {
        SharedPreferences prefs = getSharedPreferences("tower", MODE_PRIVATE);
        long last = prefs.getLong("last_update_check", 0);
        if (System.currentTimeMillis() - last < UPDATE_CHECK_INTERVAL_MS) return;
        prefs.edit().putLong("last_update_check", System.currentTimeMillis()).apply();

        new Thread(() -> {
            try {
                HttpURLConnection conn =
                        (HttpURLConnection) new URL(RELEASES_API).openConnection();
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(8000);
                conn.setRequestProperty("Accept", "application/vnd.github+json");
                conn.setRequestProperty("User-Agent", "Tower-Android/" + versionName());
                if (conn.getResponseCode() != 200) return;
                StringBuilder body = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(
                        new InputStreamReader(conn.getInputStream(), "UTF-8"))) {
                    String line;
                    while ((line = reader.readLine()) != null) body.append(line);
                }
                String json = body.toString();
                String tag = firstGroup(json, "\"tag_name\"\\s*:\\s*\"([^\"]+)\"");
                String apkUrl = firstGroup(json,
                        "\"browser_download_url\"\\s*:\\s*\"([^\"]+\\.apk)\"");
                if (tag == null || apkUrl == null) return;
                String latest = tag.startsWith("v") ? tag.substring(1) : tag;
                if (compareVersions(latest, versionName()) > 0) {
                    runOnUiThread(() -> showUpdateDialog(latest, apkUrl));
                }
            } catch (Exception e) {
                Log.d("Tower", "Update check skipped: " + e.getMessage());
            }
        }).start();
    }

    private static String firstGroup(String text, String regex) {
        Matcher m = Pattern.compile(regex).matcher(text);
        return m.find() ? m.group(1) : null;
    }

    private static int compareVersions(String a, String b) {
        String[] pa = a.split("[^0-9]+");
        String[] pb = b.split("[^0-9]+");
        for (int i = 0; i < Math.max(pa.length, pb.length); i++) {
            int va = i < pa.length && !pa[i].isEmpty() ? Integer.parseInt(pa[i]) : 0;
            int vb = i < pb.length && !pb[i].isEmpty() ? Integer.parseInt(pb[i]) : 0;
            if (va != vb) return Integer.compare(va, vb);
        }
        return 0;
    }

    private void showUpdateDialog(String latest, String apkUrl) {
        if (isFinishing()) return;
        new AlertDialog.Builder(this)
                .setTitle("Tower v" + latest + " available")
                .setMessage("You have v" + versionName()
                        + ". The game itself already auto-updates; this is a newer app shell.")
                .setPositiveButton("Download", (dialog, which) -> {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(apkUrl)));
                    } catch (Exception e) {
                        Toast.makeText(this, "No browser found", Toast.LENGTH_LONG).show();
                    }
                })
                .setNegativeButton("Later", null)
                .show();
    }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
        hideSystemUi();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        finish();
    }
}
