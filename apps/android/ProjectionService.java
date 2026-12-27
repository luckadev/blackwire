package io.github.luckadev.blackwire;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.*;
import java.util.UUID;

/** One visible, user-authorized projection. All ownership changes run on the main thread. */
public final class ProjectionService extends Service {
    private static final String CHANNEL = "screen-sharing";
    private static final int NOTICE = 981;
    private static Session current;
    private Session owner;

    interface Listener {
        void onFrame(String jpeg);
        void onIdle();
        void onClosed(boolean failed);
    }

    static boolean start(Activity activity, Intent permission, Listener listener) {
        if (current != null || permission == null) return false;
        Rect bounds = activity.getWindowManager().getMaximumWindowMetrics().getBounds();
        Session s = new Session(permission, listener, bounds);
        current = s;
        try {
            // The one-use permission stays in this process, never in a start intent.
            Intent launch = new Intent(activity, ProjectionService.class).setAction(s.id);
            if (activity.startForegroundService(launch) == null) {
                s.close(true);
                return false;
            }
            s.arm();
            return true;
        } catch (RuntimeException denied) {
            s.close(true);
            return false;
        }
    }

    static void stop(Listener listener) {
        if (current != null && current.listener == listener) current.close(false);
    }

    static void acknowledge(Listener listener) {
        Session s = current;
        if (s != null && s.listener == listener && s.waiting && s.pump != null) {
            s.waiting = false;
            s.idle();
            s.pump.ack();
        }
    }

    static void alive(Listener listener) {
        Session s = current;
        if (s != null && s.listener == listener && s.probing && !s.waiting) s.idle();
    }

    public static final class Stop extends BroadcastReceiver {
        @Override public void onReceive(Context context, Intent intent) {
            Session s = current;
            if (s != null && s.id.equals(intent.getAction())) s.close(false);
        }
    }

    private Notification notice(Session s) {
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Compartilhamento de tela",
                NotificationManager.IMPORTANCE_LOW);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        PendingIntent stop = PendingIntent.getBroadcast(this, NOTICE,
                new Intent(this, Stop.class).setAction(s.id),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_ONE_SHOT);
        Notification.Builder builder = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(getApplicationInfo().icon)
                .setContentTitle("BLACKWIRE está compartilhando a tela")
                .setContentText("O áudio do sistema não é compartilhado.")
                .setOngoing(true).setOnlyAlertOnce(true)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .addAction(new Notification.Action.Builder((android.graphics.drawable.Icon)null,
                        "Parar transmissão", stop).build());
        if (Build.VERSION.SDK_INT >= 31)
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return builder.build();
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent command, int flags, int startId) {
        Session s = current;
        if (s == null || command == null || !s.id.equals(command.getAction()) || s.service != null) {
            if (owner == null) stopSelfResult(startId);
            return START_NOT_STICKY;
        }
        owner = s;
        s.service = this;
        try {
            startForeground(NOTICE, notice(s), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
            s.begin();
        } catch (RuntimeException error) {
            s.close(true);
        }
        return START_NOT_STICKY;
    }

    @Override public void onDestroy() {
        if (owner != null) owner.close(false);
        super.onDestroy();
    }

    private static final class Session extends MediaProjection.Callback implements FramePump.Listener {
        final String id = UUID.randomUUID().toString();
        final Handler main = new Handler(Looper.getMainLooper());
        final Runnable timeout = () -> close(true);
        final Listener listener;
        final Rect bounds;
        Intent permission;
        ProjectionService service;
        MediaProjection projection;
        VirtualDisplay display;
        FramePump pump;
        boolean waiting, probing;

        // A static display may stop producing images. Ask for a liveness
        // response separately, without holding or resending the last image.
        final Runnable probe = this::checkReceiver;
        void checkReceiver() {
            if (current != this || waiting) return;
            if (locked()) { close(false); return; }
            probing = true;
            arm();
            listener.onIdle();
        }
        void idle() {
            probing = false;
            main.removeCallbacks(timeout);
            main.removeCallbacks(probe);
            main.postDelayed(probe, 2500);
        }
        boolean locked() {
            return !service.getSystemService(PowerManager.class).isInteractive()
                    || service.getSystemService(KeyguardManager.class).isKeyguardLocked();
        }

        Session(Intent permission, Listener listener, Rect bounds) {
            this.bounds = bounds;
            this.permission = permission;
            this.listener = listener;
        }

        void arm() {
            main.removeCallbacks(timeout);
            main.postDelayed(timeout, 9000);
        }

        void begin() {
            Intent result = permission;
            permission = null;
            projection = service.getSystemService(MediaProjectionManager.class)
                    .getMediaProjection(Activity.RESULT_OK, result);
            if (projection == null) { close(true); return; }
            projection.registerCallback(this, main);
            int side = Math.max(bounds.width(), bounds.height());
            if (side <= 0) { close(true); return; }
            float scale = Math.min(1f, 640f / side);
            int width = Math.max(2, (int)(bounds.width() * scale) & ~1);
            int height = Math.max(2, (int)(bounds.height() * scale) & ~1);
            int dpi = service.getResources().getConfiguration().densityDpi;
            pump = new FramePump(width, height, this);
            display = projection.createVirtualDisplay("BLACKWIRE", width, height, dpi,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, pump.surface(), null, main);
            if (display == null) close(true);
        }

        @Override public void frame(String jpeg) {
            if (current != this || waiting) return;
            if (locked()) {
                close(false);
                return;
            }
            main.removeCallbacks(probe);
            probing = false;
            waiting = true;
            arm();
            listener.onFrame(jpeg);
        }
        @Override public void error() { close(true); }
        @Override public void onStop() { close(false); }
        @Override public void onCapturedContentVisibilityChanged(boolean visible) {
            if (!visible) close(false);
        }

        void close(boolean failed) {
            if (current != this) return;
            current = null;
            permission = null;
            main.removeCallbacks(timeout);
            main.removeCallbacks(probe);
            if (display != null) {
                try { display.release(); } catch (RuntimeException ignored) {}
            }
            if (pump != null) {
                try { pump.close(); } catch (RuntimeException ignored) {}
            }
            if (projection != null) {
                try { projection.unregisterCallback(this); } catch (RuntimeException ignored) {}
                try { projection.stop(); } catch (RuntimeException ignored) {}
            }
            if (service != null) {
                service.owner = null;
                service.stopForeground(STOP_FOREGROUND_REMOVE);
                service.stopSelf();
            }
            listener.onClosed(failed);
        }
    }
}
