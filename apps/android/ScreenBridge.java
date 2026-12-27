package io.github.luckadev.blackwire;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.view.View;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebView;
import android.widget.Button;

/** A single message channel to the packaged top-level document. No JavaScript interface. */
final class ScreenBridge implements ProjectionService.Listener {
    private final Activity activity;
    private final WebView web;
    private final Button stopButton;
    private final String home;
    private WebMessagePort port;
    private boolean resumed, visible;
    private String request;
    private AlertDialog dialog;
    private Intent approved;
    private int nextCode = 1200, picker = -1;
    private boolean running;

    ScreenBridge(Activity activity, WebView web, Button stopButton, String home) {
        this.activity = activity;
        this.web = web;
        this.home = home;
        this.stopButton = stopButton;
        stopButton.setOnClickListener(v -> finish("ended"));
    }

    private boolean trusted() {
        return !activity.isFinishing() && !activity.isDestroyed() && home.equals(web.getUrl());
    }

    void attach() {
        if (port != null || !trusted()) return;
        // The optional service must be declared by this build. Never advertise
        // projection or transfer a port when the capability is absent.
        Intent service = new Intent(activity, ProjectionService.class);
        if (activity.getPackageManager().resolveService(service, 0) == null) return;
        try {
            WebMessagePort[] pair = web.createWebMessageChannel();
            port = pair[0];
            port.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                @Override public void onMessage(WebMessagePort sender, WebMessage message) {
                    if (sender == port && trusted() && message.getData() != null)
                        receive(message.getData());
                }
            });
            web.postWebMessage(new WebMessage("blackwire-projection-v1", new WebMessagePort[]{pair[1]}),
                    Uri.parse("https://appassets.androidplatform.net"));
            send("ready");
        } catch (RuntimeException error) {
            detach();
        }
    }

    void detach() {
        WebMessagePort old = port;
        port = null;
        finish("ended");
        if (old != null) {
            try { old.close(); } catch (RuntimeException ignored) {}
        }
    }

    private boolean send(String message) {
        if (port == null || !trusted()) return false;
        try {
            port.postMessage(new WebMessage(message));
            return true;
        } catch (RuntimeException error) { return false; }
    }

    private void receive(String message) {
        if (message.length() > 48) return;
        if (request != null && message.equals("stop:" + request)) {
            finish("ended");
        } else if (request != null && running && message.equals("ack:" + request)) {
            ProjectionService.acknowledge(this);
        } else if (request != null && running && message.equals("pong:" + request)) {
            ProjectionService.alive(this);
        } else if (message.matches("start:[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) {
            String id = message.substring(6);
            if (request != null || !resumed || !activity.hasWindowFocus()) {
                send("denied:" + id);
                return;
            }
            request = id;
            try {
                dialog = new AlertDialog.Builder(activity)
                        .setTitle("Compartilhar a tela?")
                        .setMessage("Quem está na chamada poderá ver a área escolhida, inclusive mensagens e notificações visíveis. "
                                + "Mantenha o BLACKWIRE visível, inclusive no seletor. Se o aplicativo ficar oculto, a chamada termina. Para mostrar outro aplicativo, use a tela dividida. "
                                + "O microfone mantém o estado atual. O áudio do sistema não será enviado.")
                        .setPositiveButton("Abrir seletor", (d, which) -> choose(id))
                        .setNegativeButton("Cancelar", (d, which) -> cancel(id))
                        .setOnCancelListener(d -> cancel(id)).show();
            } catch (RuntimeException error) { finish("error"); }
        }
    }

    private void cancel(String id) {
        if (id.equals(request)) finish("denied");
    }

    private void choose(String id) {
        if (!id.equals(request)) return;
        dialog = null;
        if (!resumed || !trusted()) { finish("denied"); return; }
        try {
            MediaProjectionManager manager = activity.getSystemService(MediaProjectionManager.class);
            if (nextCode == 65535) nextCode = 1200;
            picker = nextCode++;
            activity.startActivityForResult(manager.createScreenCaptureIntent(), picker);
        } catch (RuntimeException error) { finish("error"); }
    }

    void result(int code, int result, Intent data) {
        if (picker < 0 || picker != code || request == null) return;
        picker = -1;
        if (result != Activity.RESULT_OK || data == null || !visible || !trusted()) {
            finish("denied");
            return;
        }
        // Android delivers the activity result before onResume. Do not start
        // a foreground service or consume this one-use grant in the background.
        approved = data;
    }

    void resume() {
        resumed = visible = true;
        if (approved == null) return;
        Intent grant = approved;
        approved = null;
        if (request == null || port == null || !trusted()) { finish("denied"); return; }
        running = true;
        stopButton.setVisibility(View.VISIBLE);
        try {
            if (!ProjectionService.start(activity, grant, this)) finish("error");
        } catch (RuntimeException error) { finish("error"); }
    }

    void pause() { resumed = false; }
    void stop() {
        resumed = visible = false;
        finish("ended");
    }

    @Override public void onIdle() {
        if (!visible || !running || request == null || !send("ping:" + request))
            finish("error");
    }

    @Override public void onFrame(String jpeg) {
        if (!visible || !running || request == null || !send("frame:" + request + ":" + jpeg))
            finish("error");
    }

    @Override public void onClosed(boolean failed) {
        running = false;
        finish(failed ? "error" : "ended");
    }

    private void finish(String reason) {
        String id = request;
        request = null;
        picker = -1;
        approved = null;
        if (dialog != null) dialog.dismiss();
        dialog = null;
        stopButton.setVisibility(View.GONE);
        if (running) {
            running = false;
            ProjectionService.stop(this);
        }
        if (id != null) send(reason + ":" + id);
    }
}
