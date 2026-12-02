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
 * attractive to abuse.
 *
 * <p>The client key is the socket peer address by default. A reverse proxy
 * makes every request share the proxy address, so on a hosting platform the
 * caller's address can instead be read from the last {@code X-Forwarded-For}
 * hop. That is only done when {@code app.rate-limit.trust-forwarded-headers} is
 * enabled <em>and</em> the socket peer is a private or loopback address (the
 * proxy hop). A remote client cannot make its own connection appear to come
 * from a private address, so it cannot spoof a key; a public peer never has its
 * forwarded header trusted. Values are accepted only when they parse as an IP
 * literal, so a header cannot inject arbitrary key text.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final RateLimitService rateLimitService;
    private final ObjectMapper objectMapper;
    private final boolean enabled;
    private final boolean trustForwardedHeaders;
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
                           @Value("${app.rate-limit.trust-forwarded-headers:false}")
                           boolean trustForwardedHeaders,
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
        this.trustForwardedHeaders = trustForwardedHeaders;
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
            String client = clientAddress(request, trustForwardedHeaders);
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
     * Returns the address used as the rate-limit key. Forwarded headers are
     * honoured only for a private/loopback peer (the platform's proxy) and only
     * for the right-most hop, which is the entry that proxy appended itself.
     */
    static String clientAddress(HttpServletRequest request, boolean trustForwardedHeaders) {
        String peer = request.getRemoteAddr();
        if (trustForwardedHeaders && isPrivateOrLoopback(peer)) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                String[] hops = forwarded.split(",");
                for (int i = hops.length - 1; i >= 0; i--) {
                    String candidate = normalizeIpLiteral(hops[i].trim());
                    if (candidate != null) {
                        return candidate;
                    }
                }
            }
        }
        return peer == null || peer.isBlank() ? "unknown" : peer;
    }

    /**
     * Accepts only a plain IPv4/IPv6 literal (optionally bracketed, with an
     * optional port). No name resolution is ever attempted, so a header value
     * cannot trigger DNS lookups or smuggle arbitrary text into the key.
     */
    private static String normalizeIpLiteral(String raw) {
        String value = raw;
        if (value.length() > 1 && value.startsWith("\"") && value.endsWith("\"")) {
            value = value.substring(1, value.length() - 1);
        }
        if (value.startsWith("[")) {
            int end = value.indexOf(']');
            if (end < 0) {
                return null;
            }
            value = value.substring(1, end);
        } else {
            int firstColon = value.indexOf(':');
            if (firstColon >= 0 && value.indexOf(':', firstColon + 1) < 0) {
                value = value.substring(0, firstColon);
            }
        }
        if (value.isEmpty() || value.length() > 45) {
            return null;
        }
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            boolean allowed = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f')
                    || (c >= 'A' && c <= 'F') || c == ':' || c == '.';
            if (!allowed) {
                return null;
            }
        }
        return value;
    }

    private static boolean isPrivateOrLoopback(String address) {
        if (address == null || address.isBlank()) {
            return false;
        }
        String value = address.toLowerCase(Locale.ROOT);
        return value.startsWith("127.")
                || "::1".equals(value)
                || "0:0:0:0:0:0:0:1".equals(value)
                || value.startsWith("10.")
                || value.startsWith("192.168.")
                || isPrivate172(value)
                || value.startsWith("169.254.")
                || value.startsWith("fc")
                || value.startsWith("fd")
                || value.startsWith("fe80:");
    }

    /** 172.16.0.0/12, checked numerically rather than with a regex. */
    private static boolean isPrivate172(String value) {
        if (!value.startsWith("172.")) {
            return false;
        }
        int dot = value.indexOf('.', 4);
        if (dot < 0) {
            return false;
        }
        try {
            int second = Integer.parseInt(value.substring(4, dot));
            return second >= 16 && second <= 31;
        } catch (NumberFormatException ex) {
            return false;
        }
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
