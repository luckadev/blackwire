package io.github.luckadev.blackwire;

import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.media.Image;
import android.media.ImageReader;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import android.view.Surface;

import java.io.OutputStream;
import java.nio.ByteBuffer;

// One instance per projection. The owner calls surface, ack and close on the
// main thread and enforces the acknowledgement deadline for its own session.
final class FramePump implements AutoCloseable {
    interface Listener {
        void frame(String base64);
        void error();
    }

    private static final int MAX_EDGE = 640;
    private static final int INTERVAL_MS = 200;
    private static final int MAX_JPEG = (512 * 1024 / 4) * 3;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final HandlerThread thread = new HandlerThread("BlackwireFrames");
    private final Handler worker;
    private final ImageReader reader;
    private final int width, height;
    private Listener listener;
    private boolean delivered;
    private volatile boolean closed, failed;

    // Only the capture thread touches the queue, pacing state and buffers.
    private Image queued;
    private boolean pending, scheduled;
    private long nextFrame;
    private Bitmap bitmap;
    private ByteBuffer packed;
    private JpegBuffer jpeg;

    FramePump(int width, int height, Listener listener) {
        if (width < 1 || width > MAX_EDGE || height < 1 || height > MAX_EDGE || listener == null)
            throw new IllegalArgumentException("Invalid frame pump parameters");
        this.width = width;
        this.height = height;
        this.listener = listener;
        // One retained image plus two free slots for acquireLatestImage()
        // to discard older buffers without losing the last screen change.
        reader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 3);
        try {
            thread.start();
            worker = new Handler(thread.getLooper());
            reader.setOnImageAvailableListener(this::read, worker);
        } catch (RuntimeException | Error failure) {
            reader.close();
            thread.quitSafely();
            throw failure;
        }
    }

    Surface surface() {
        if (closed) throw new IllegalStateException("Frame pump closed");
        return reader.getSurface();
    }

    void ack() {
        if (closed || !delivered) return;
        delivered = false;
        worker.post(() -> {
            pending = false;
            flush();
        });
    }

    private void read(ImageReader source) {
        if (closed || failed) return;
        try {
            Image latest = source.acquireLatestImage();
            if (latest == null) return;
            Image old = queued;
            queued = latest;
            if (old != null) old.close();
        } catch (RuntimeException | OutOfMemoryError failure) {
            reportFailure();
            return;
        }
        flush();
    }

    private void flush() {
        if (closed || failed || pending || scheduled || queued == null) return;
        try {
            // A static screen may produce no further callbacks. Wake once at
            // the deadline, using the same time base as Handler.postAtTime.
            long now = SystemClock.uptimeMillis();
            if (now < nextFrame) {
                scheduled = true;
                worker.postAtTime(() -> {
                    scheduled = false;
                    flush();
                }, nextFrame);
                return;
            }
            nextFrame = now + INTERVAL_MS;
            try (Image image = queued) {
                queued = null;
                copy(image);
            }
            if (closed) return;
            if (jpeg == null) jpeg = new JpegBuffer();
            jpeg.size = 0;
            jpeg.overflow = false;
            if (!bitmap.compress(Bitmap.CompressFormat.JPEG, 72, jpeg) || jpeg.overflow || jpeg.size < 1)
                throw new IllegalStateException("JPEG encoding failed");
            if (closed) return;
            String data = Base64.encodeToString(jpeg.bytes, 0, jpeg.size, Base64.NO_WRAP);
            pending = true;
            main.post(() -> {
                if (closed || failed) return;
                delivered = true;
                try {
                    listener.frame(data);
                } catch (RuntimeException failure) {
                    fail();
                }
            });
        } catch (RuntimeException | OutOfMemoryError failure) {
            reportFailure();
        }
    }

    private void reportFailure() {
        failed = true;
        main.post(this::fail);
    }

    private void copy(Image image) {
        Image.Plane[] planes = image.getPlanes();
        if (image.getFormat() != PixelFormat.RGBA_8888 || image.getWidth() != width ||
                image.getHeight() != height || planes.length != 1)
            throw new IllegalStateException("Unexpected capture format");

        Image.Plane plane = planes[0];
        ByteBuffer pixels = plane.getBuffer();
        int row = plane.getRowStride(), step = plane.getPixelStride();
        long required = (width - 1L) * step + 4L;
        if (step < 4 || row < required || (height - 1L) * row + required > pixels.remaining())
            throw new IllegalStateException("Invalid capture layout");

        if (bitmap == null) bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        if (step == 4 && row == width * 4) {
            bitmap.copyPixelsFromBuffer(pixels);
            return;
        }

        // The last row need not have trailing padding. Copy only actual pixels.
        if (packed == null) packed = ByteBuffer.allocate(width * height * 4);
        packed.clear();
        packed.order(pixels.order());
        int offset = pixels.position(), limit = pixels.limit();
        for (int y = 0; y < height; y++) {
            int start = offset + y * row;
            if (step == 4) {
                pixels.limit(limit);
                pixels.position(start);
                pixels.limit(start + width * 4);
                packed.put(pixels);
            } else {
                for (int x = 0; x < width; x++) packed.putInt(pixels.getInt(start + x * step));
            }
        }
        packed.flip();
        bitmap.copyPixelsFromBuffer(packed);
    }

    private void fail() {
        if (closed) return;
        Listener owner = listener;
        close();
        owner.error();
    }

    @Override public void close() {
        if (closed) return;
        closed = true;
        listener = null;
        main.removeCallbacksAndMessages(null);
        // Serialize release with the last use of the native Image buffers.
        worker.postAtFrontOfQueue(() -> {
            worker.removeCallbacksAndMessages(null);
            try {
                if (queued != null) queued.close();
            } catch (RuntimeException ignored) {}
            queued = null;
            try {
                reader.close();
            } catch (RuntimeException ignored) {
                // The surface may already have been invalidated.
            } finally {
                if (bitmap != null) bitmap.recycle();
                bitmap = null;
                packed = null;
                jpeg = null;
                thread.quitSafely();
            }
        });
    }

    // Cap compressed bytes before Base64 expansion. Never emit truncated images.
    private static final class JpegBuffer extends OutputStream {
        final byte[] bytes = new byte[MAX_JPEG];
        int size;
        boolean overflow;

        @Override public void write(int value) {
            if (size >= bytes.length) { overflow = true; return; }
            bytes[size++] = (byte) value;
        }

        @Override public void write(byte[] source, int offset, int count) {
            if (count < 0 || count > bytes.length - size) { overflow = true; return; }
            System.arraycopy(source, offset, bytes, size, count);
            size += count;
        }
    }
}
