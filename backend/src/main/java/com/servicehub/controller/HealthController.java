package com.servicehub.controller;

import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

/**
 * Liveness endpoint for the hosting platform's health check.
 *
 * <p>It deliberately does not touch the database: a transient database hiccup
 * should not make the platform restart a healthy process. Startup already fails
 * fast when the datasource is unreachable, so a running process that answers
 * here has completed datasource initialization.
 */
@RestController
@RequestMapping("/api/health")
@Tag(name = "Health")
public class HealthController {

    @GetMapping
    public ResponseEntity<Map<String, String>> health() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(Map.of("status", "UP", "timestamp", Instant.now().toString()));
    }
}
