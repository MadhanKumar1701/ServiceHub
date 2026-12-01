package com.servicehub.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.*;

class RateLimitServiceTest {

    @Test
    @DisplayName("Requests are allowed up to the limit and rejected afterwards with a retry delay")
    void fixedWindowLimit() {
        RateLimitService service = new RateLimitService(1000);
        long now = 1_000_000L;

        for (int i = 0; i < 3; i++) {
            assertTrue(service.check("client|login", 3, 60_000, now).allowed());
        }
        RateLimitService.Decision blocked = service.check("client|login", 3, 60_000, now);
        assertFalse(blocked.allowed());
        assertEquals(60, blocked.retryAfterSeconds());

        // The next window starts fresh.
        assertTrue(service.check("client|login", 3, 60_000, now + 60_000).allowed());
    }

    @Test
    @DisplayName("Buckets are independent per endpoint and per client address")
    void bucketsAreIsolated() {
        RateLimitService service = new RateLimitService(1000);
        long now = 5L;

        assertTrue(service.check("a|login", 1, 60_000, now).allowed());
        assertFalse(service.check("a|login", 1, 60_000, now).allowed());
        assertTrue(service.check("a|register", 1, 60_000, now).allowed());
        assertTrue(service.check("b|login", 1, 60_000, now).allowed());
        assertEquals(3, service.trackedKeys());
    }

    @Test
    @DisplayName("Concurrent requests cannot exceed the configured limit")
    void concurrentRequestsAreCountedAtomically() throws Exception {
        RateLimitService service = new RateLimitService(1000);
        ExecutorService pool = Executors.newFixedThreadPool(8);
        try {
            List<Callable<Boolean>> calls = new ArrayList<>();
            for (int i = 0; i < 40; i++) {
                calls.add(() -> service.check("flood|upload", 10, 60_000, 42L).allowed());
            }
            List<Future<Boolean>> results = pool.invokeAll(calls);
            int allowed = 0;
            for (Future<Boolean> result : results) {
                if (result.get()) {
                    allowed++;
                }
            }
            assertEquals(10, allowed);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    @DisplayName("Tracking stays bounded and expired entries are swept")
    void trackedKeysAreBounded() {
        RateLimitService service = new RateLimitService(100);
        long now = 0L;
        for (int i = 0; i < 500; i++) {
            service.check("client-" + i + "|write", 5, 1_000, now);
        }
        assertTrue(service.trackedKeys() <= 100, "tracked keys must stay bounded");

        // After the window has passed, expired windows are removed as new keys arrive.
        for (int i = 500; i < 520; i++) {
            service.check("later-" + i + "|write", 5, 1_000, now + 5_000);
        }
        assertTrue(service.trackedKeys() <= 100);
    }

    @Test
    @DisplayName("A non-positive limit disables limiting for that bucket")
    void zeroLimitDisables() {
        RateLimitService service = new RateLimitService(100);
        for (int i = 0; i < 50; i++) {
            assertTrue(service.check("any|disabled", 0, 1_000, 0L).allowed());
        }
    }
}
