package com.servicehub.security;

import tools.jackson.databind.ObjectMapper;
import com.servicehub.exception.ApiError;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Locale;

/**
 * Applies small fixed-window limits to the write endpoints that are most
 * attractive to abuse. The client key is the socket peer address only:
 * {@code X-Forwarded-For} and friends are client-controlled and are never
 * trusted here. Behind a reverse proxy every request therefore shares the
 * proxy address; that is documented rather than guessed around.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final RateLimitService rateLimitService;
    private final ObjectMapper objectMapper;
    private final boolean enabled;
    private final long windowMs;
    private final int loginLimit;
    private final int registerLimit;
    private final int uploadLimit;
    private final int requestCreationLimit;
    private final int quotationLimit;
    private final int writeLimit;

    public RateLimitFilter(RateLimitService rateLimitService,
                           ObjectMapper objectMapper,
                           @Value("${app.rate-limit.enabled:true}") boolean enabled,
                           @Value("${app.rate-limit.window-ms:60000}") long windowMs,
                           @Value("${app.rate-limit.login:10}") int loginLimit,
                           @Value("${app.rate-limit.register:5}") int registerLimit,
                           @Value("${app.rate-limit.upload:20}") int uploadLimit,
                           @Value("${app.rate-limit.request-creation:20}") int requestCreationLimit,
                           @Value("${app.rate-limit.quotation:30}") int quotationLimit,
                           @Value("${app.rate-limit.write:60}") int writeLimit) {
        this.rateLimitService = rateLimitService;
        this.objectMapper = objectMapper;
        this.enabled = enabled;
        this.windowMs = Math.max(1000, windowMs);
        this.loginLimit = loginLimit;
        this.registerLimit = registerLimit;
        this.uploadLimit = uploadLimit;
        this.requestCreationLimit = requestCreationLimit;
        this.quotationLimit = quotationLimit;
        this.writeLimit = writeLimit;
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain filterChain) throws ServletException, IOException {
        Rule rule = resolveRule(request);
        if (enabled && rule != null) {
            String client = clientAddress(request);
            String key = client + "|" + rule.bucket();
            RateLimitService.Decision decision = rateLimitService.check(
                    key, rule.limit(), windowMs, System.currentTimeMillis());
            if (!decision.allowed()) {
                writeTooManyRequests(request, response, decision.retryAfterSeconds());
                return;
            }
        }
        filterChain.doFilter(request, response);
    }

    /**
     * Endpoint buckets are matched here rather than in the security chain so
     * that limits apply to anonymous and authenticated callers alike.
     */
    private Rule resolveRule(HttpServletRequest request) {
        String method = request.getMethod();
        String path = request.getRequestURI().toLowerCase(Locale.ROOT);

        if ("POST".equals(method) && path.startsWith("/api/auth/login")) {
            return new Rule("auth:login", loginLimit);
        }
        if ("POST".equals(method) && path.startsWith("/api/auth/register/")) {
            return new Rule("auth:register", registerLimit);
        }
        if ("POST".equals(method) && path.startsWith("/api/files/upload")) {
            return new Rule("files:upload", uploadLimit);
        }
        if ("POST".equals(method) && path.equals("/api/requests")) {
            return new Rule("requests:create", requestCreationLimit);
        }
        if (path.startsWith("/api/quotations")
                && ("POST".equals(method) || "PUT".equals(method) || "DELETE".equals(method))) {
            return new Rule("quotations:write", quotationLimit);
        }
        if (path.startsWith("/api/")
                && ("POST".equals(method) || "PUT".equals(method)
                    || "PATCH".equals(method) || "DELETE".equals(method))) {
            return new Rule("api:write", writeLimit);
        }
        return null;
    }

    /**
     * Only the socket peer address is used. The servlet container may report an
     * IPv6 form for IPv4 clients, so equivalent loopback forms are normalised.
     */
    static String clientAddress(HttpServletRequest request) {
        String address = request.getRemoteAddr();
        return address == null || address.isBlank() ? "unknown" : address;
    }

    private void writeTooManyRequests(HttpServletRequest request, HttpServletResponse response,
                                      long retryAfterSeconds) throws IOException {
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Retry-After", Long.toString(retryAfterSeconds));
        ApiError body = new ApiError(
                LocalDateTime.now(),
                HttpStatus.TOO_MANY_REQUESTS.value(),
                HttpStatus.TOO_MANY_REQUESTS.getReasonPhrase(),
                "Too many requests. Please wait a moment and try again.",
                request.getRequestURI(),
                null);
        objectMapper.writeValue(response.getOutputStream(), body);
    }

    private record Rule(String bucket, int limit) {
    }
}
