package io.github.galopiepoli.luztube;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.SslErrorHandler;
import android.net.http.SslError;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOST = "io.github.galopiepoli.luztube";
    private static final String ORIGIN = "https://" + HOST;
    private static final String INDEX = ORIGIN + "/assets/index.html";
    private static final int OPEN_FILE = 1;
    private static final int SAVE_BACKUP = 2;
    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private byte[] backup;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        webView = new WebView(this);
        if (Build.VERSION.SDK_INT >= 30) {
            webView.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
        } else {
            webView.setFitsSystemWindows(true);
        }
        setContentView(webView);
        WebView.setWebContentsDebuggingEnabled(false);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(false);
        webView.getSettings().setSupportMultipleWindows(true);
        webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, false);

        final WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return request.isForMainFrame() || !isEmbed(request.getUrl());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (HOST.equals(uri.getHost())) {
                    WebResourceResponse response = assets.shouldInterceptRequest(uri);
                    return response != null ? response : blocked();
                }
                return request.isForMainFrame() ? blocked() : null;
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                handler.cancel();
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (!INDEX.equals(view.getUrl())) return false;
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), OPEN_FILE);
                    return true;
                } catch (ActivityNotFoundException unavailable) {
                    fileCallback = null;
                    return false;
                }
            }
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(webView, "luztubeBackup", Collections.singleton(ORIGIN),
                    (view, message, sourceOrigin, isMainFrame, reply) -> {
                        if (!isMainFrame || !INDEX.equals(view.getUrl()) || backup != null
                                || message.getType() != androidx.webkit.WebMessageCompat.TYPE_STRING) return;
                        String data = message.getData();
                        if (data == null || data.length() > 10_000_000) return;
                        try {
                            JSONObject file = new JSONObject(data);
                            String name = file.getString("name");
                            if ("luztube-backup.json".equals(name) || "luztube-perfil.json".equals(name)) {
                                saveBackup(name, file.getString("data"));
                            }
                        } catch (JSONException invalid) {
                            Toast.makeText(this, "No se pudo exportar el archivo", Toast.LENGTH_SHORT).show();
                        }
                    });
        }
        webView.loadUrl(INDEX);
    }

    private static boolean isEmbed(Uri uri) {
        String path = uri.getEncodedPath();
        return "https".equals(uri.getScheme())
                && "www.youtube-nocookie.com".equals(uri.getHost())
                && uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443)
                && path != null && path.matches("/embed/[A-Za-z0-9_-]{11}")
                && !"/embed/videoseries".equals(path) && !"/embed/live_stream".equals(path)
                && !uri.getQueryParameterNames().contains("list")
                && !uri.getQueryParameterNames().contains("playlist");
    }

    private static WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private void saveBackup(String name, String data) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, name);
        backup = data.getBytes(StandardCharsets.UTF_8);
        try {
            startActivityForResult(intent, SAVE_BACKUP);
        } catch (ActivityNotFoundException unavailable) {
            backup = null;
            Toast.makeText(this, "No hay un selector de archivos disponible", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == OPEN_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
        } else if (requestCode == SAVE_BACKUP) {
            byte[] pending = backup;
            backup = null;
            if (resultCode != RESULT_OK || data == null || data.getData() == null || pending == null) return;
            try (OutputStream stream = getContentResolver().openOutputStream(data.getData(), "wt")) {
                if (stream == null) throw new IOException();
                stream.write(pending);
                Toast.makeText(this, "Backup guardado", Toast.LENGTH_SHORT).show();
            } catch (IOException | SecurityException error) {
                Toast.makeText(this, "No se pudo guardar el backup", Toast.LENGTH_SHORT).show();
            }
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        webView.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
    }
}
