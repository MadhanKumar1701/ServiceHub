package com.servicehub.controller;

import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.concurrent.TimeUnit;

/**
 * Serves the packaged React single-page app shell for client-side routes.
 *
 * <p>Only the routes the router actually knows are mapped. Everything else —
 * {@code /api/**}, {@code /uploads/**}, {@code /swagger-ui/**},
 * {@code /v3/api-docs/**} and the built asset files — keeps its own handler, so
 * a mistyped API URL still returns a JSON 404 instead of the HTML shell.
 *
 * <p>When no frontend build is packaged (local development, where Vite serves
 * the UI on port 5173), these routes return 404 because {@code index.html} is
 * not on the classpath.
 */
@Controller
public class SpaController {

    private static final Resource INDEX = new ClassPathResource("static/index.html");

    @GetMapping({
            "/",
            "/login",
            "/signup/customer",
            "/signup/worker",
            "/workers/{id}",
            "/customer", "/customer/{*path}",
            "/worker", "/worker/{*path}",
            "/admin", "/admin/{*path}"
    })
    public ResponseEntity<Resource> appShell() {
        if (!INDEX.exists()) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok()
                .contentType(MediaType.TEXT_HTML)
                // A shell must be revalidated so a redeploy is picked up.
                .cacheControl(CacheControl.maxAge(0, TimeUnit.SECONDS).cachePublic().mustRevalidate())
                .body(INDEX);
    }
}
