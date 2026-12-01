package com.servicehub.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Small fixed-window rate limiter for public demo hosting.
 *
 * <p>State is in-memory and deliberately bounded: each client/endpoint pair
 * owns one counter object, expired counters are swept, and if the table is
 * still full the oldest entries are evicted so a flood of unique client
 * addresses cannot grow it without limit. No Redis or external service is
 * involved, so counters are per application instance and reset on restart.
 *
 * <p>All updates go through {@link ConcurrentHashMap#compute}, which makes a
 * single key's check-and-increment atomic under concurrent requests.
 */
@Service
public class RateLimitService {

    public record Decision(boolean allowed, long retryAfterSeconds) {
        static final Decision ALLOWED = new Decision(true, 0);
    }

    private static final class Window {
        private long start;
        private int count;

        private Window(long start, int count) {
            this.start = start;
            this.count = count;
        }
    }

    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();
    private final int maxTrackedKeys;

    public RateLimitService(
            @Value("${app.rate-limit.max-tracked-keys:10000}") int maxTrackedKeys) {
        this.maxTrackedKeys = Math.max(100, maxTrackedKeys);
    }

    public Decision check(String key, int limit, long windowMs, long nowMs) {
        if (limit <= 0) {
            return Decision.ALLOWED;
        }
        evictIfCrowded(nowMs, windowMs);

        Decision[] outcome = new Decision[1];
        windows.compute(key, (ignored, existing) -> {
            Window window = existing;
            if (window == null || nowMs - window.start >= windowMs) {
                window = new Window(nowMs, 0);
            }
            if (window.count >= limit) {
                long remainingMs = window.start + windowMs - nowMs;
                outcome[0] = new Decision(false, Math.max(1, (remainingMs + 999) / 1000));
                return window;
            }
            window.count++;
            outcome[0] = Decision.ALLOWED;
            return window;
        });
        return outcome[0];
    }

    /** Visible for tests and diagnostics. */
    public int trackedKeys() {
        return windows.size();
    }

    private void evictIfCrowded(long nowMs, long windowMs) {
        if (windows.size() < maxTrackedKeys) {
            return;
        }
        Iterator<Map.Entry<String, Window>> iterator = windows.entrySet().iterator();
        while (iterator.hasNext()) {
            if (windows.size() < maxTrackedKeys) {
                return;
            }
            if (nowMs - iterator.next().getValue().start >= windowMs) {
                iterator.remove();
            }
        }
        // Still full of unexpired windows: drop the oldest entries rather than
        // allow unbounded growth. Evicted clients simply start a new window.
        while (windows.size() >= maxTrackedKeys) {
            String oldestKey = null;
            long oldestStart = Long.MAX_VALUE;
            for (Map.Entry<String, Window> entry : windows.entrySet()) {
                if (entry.getValue().start < oldestStart) {
                    oldestStart = entry.getValue().start;
                    oldestKey = entry.getKey();
                }
            }
            if (oldestKey == null) {
                return;
            }
            windows.remove(oldestKey);
        }
    }
}
