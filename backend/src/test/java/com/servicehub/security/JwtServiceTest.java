package com.servicehub.security;

import com.servicehub.entity.User;
import com.servicehub.enums.Role;
import com.servicehub.support.TestFixtures;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private static final String SECRET =
            "local-jwt-secret-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789";

    @Test
    @DisplayName("Tokens carry the configured short expiry and validate correctly")
    void tokenExpiryIsConfigurable() {
        JwtService service = new JwtService(SECRET, 3_600_000L);
        User user = TestFixtures.user(5L, "Madhan", "madhan@test.com", Role.CUSTOMER);

        String token = service.generateToken(user);

        assertEquals("madhan@test.com", service.extractEmail(token));
        assertTrue(service.isValid(token));
        assertEquals(3600L, service.getExpirationSeconds());
        assertEquals(3_600_000L, service.getExpirationMs());
    }

    @Test
    @DisplayName("An already expired token is rejected")
    void expiredTokenIsRejected() {
        JwtService service = new JwtService(SECRET, 1L);
        User user = TestFixtures.user(6L, "Madhan", "expired@test.com", Role.CUSTOMER);
        String token = service.generateToken(user);

        assertFalse(service.isValid(token));
    }

    @Test
    @DisplayName("A token signed with another secret is rejected")
    void foreignSignatureIsRejected() {
        JwtService mine = new JwtService(SECRET, 3_600_000L);
        JwtService other = new JwtService(SECRET + "-different", 3_600_000L);
        User user = TestFixtures.user(7L, "Madhan", "forged@test.com", Role.CUSTOMER);

        assertFalse(mine.isValid(other.generateToken(user)));
    }

    @Test
    @DisplayName("Short, placeholder-like and over-long expiries are rejected at startup")
    void unsafeConfigurationIsRejected() {
        assertThrows(IllegalStateException.class, () -> new JwtService("too-short", 3_600_000L));
        assertThrows(IllegalStateException.class,
                () -> new JwtService("CHANGE_ME_TO_A_LONG_RANDOM_SECRET_VALUE_1234567890", 3_600_000L));
        assertThrows(IllegalStateException.class, () -> new JwtService(SECRET, 7L * 86_400_000L));
    }
}
