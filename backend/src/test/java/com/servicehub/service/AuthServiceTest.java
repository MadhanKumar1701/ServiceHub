package com.servicehub.service;

import com.servicehub.dto.*;
import com.servicehub.entity.ServiceCategory;
import com.servicehub.entity.User;
import com.servicehub.entity.WorkerProfile;
import com.servicehub.entity.WorkerServiceArea;
import com.servicehub.enums.Role;
import com.servicehub.exception.ApiException;
import com.servicehub.repository.*;
import com.servicehub.security.CurrentUserService;
import com.servicehub.security.JwtService;
import com.servicehub.support.TestFixtures;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock UserRepository userRepository;
    @Mock WorkerProfileRepository workerProfileRepository;
    @Mock WorkerServiceAreaRepository areaRepository;
    @Mock ServiceCategoryRepository categoryRepository;
    @Mock JwtService jwtService;
    @Mock CurrentUserService currentUserService;

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(userRepository, workerProfileRepository, areaRepository,
                categoryRepository, passwordEncoder, jwtService, currentUserService);
    }

    @Test
    @DisplayName("Customer registration stores a BCrypt hash, never the plain password")
    void registerCustomerHashesPassword() {
        when(userRepository.existsByEmailIgnoreCase("madhan@test.com")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User user = inv.getArgument(0);
            user.setId(1L);
            return user;
        });
        when(jwtService.generateToken(any(User.class))).thenReturn("jwt-token");
        when(jwtService.getExpirationSeconds()).thenReturn(3600L);

        AuthResponse response = authService.registerCustomer(customerRequest(
                "madhan@test.com", "Pass@1234", "Pass@1234"));

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User saved = captor.getValue();

        assertEquals(Role.CUSTOMER, saved.getRole());
        assertNotEquals("Pass@1234", saved.getPassword());
        assertTrue(saved.getPassword().startsWith("$2"));
        assertTrue(passwordEncoder.matches("Pass@1234", saved.getPassword()));
        assertEquals("jwt-token", response.token());
        assertEquals("CUSTOMER", response.user().role());
    }

    @Test
    @DisplayName("Duplicate email is rejected with 409 Conflict")
    void duplicateEmailRejected() {
        when(userRepository.existsByEmailIgnoreCase("madhan@test.com")).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class,
                () -> authService.registerCustomer(customerRequest("madhan@test.com", "Pass@1234", "Pass@1234")));

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        assertTrue(ex.getMessage().contains("Email already exists"));
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("Duplicate phone number is rejected with a clear 409 Conflict")
    void duplicatePhoneRejected() {
        when(userRepository.existsByEmailIgnoreCase("new@test.com")).thenReturn(false);
        when(userRepository.existsByPhone("9876543210")).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class,
                () -> authService.registerCustomer(customerRequest("new@test.com", "Pass@1234", "Pass@1234")));

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        assertTrue(ex.getMessage().contains("Phone number"));
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("Mismatched password confirmation is rejected")
    void passwordMismatchRejected() {
        ApiException ex = assertThrows(ApiException.class,
                () -> authService.registerCustomer(customerRequest("a@b.com", "Pass@1234", "Other@1234")));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    @Test
    @DisplayName("Login rejects a wrong password")
    void loginWithWrongPasswordFails() {
        User user = TestFixtures.user(2L, "Madhan", "madhan@test.com", Role.CUSTOMER);
        user.setPassword(passwordEncoder.encode("Correct@123"));
        when(userRepository.findByEmailIgnoreCase("madhan@test.com")).thenReturn(Optional.of(user));

        ApiException ex = assertThrows(ApiException.class,
                () -> authService.login(new LoginRequest("madhan@test.com", "Wrong@123")));

        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
        verify(jwtService, never()).generateToken(any());
    }

    @Test
    @DisplayName("Login returns a JWT for correct credentials")
    void loginSucceeds() {
        User user = TestFixtures.user(2L, "Madhan", "madhan@test.com", Role.CUSTOMER);
        user.setPassword(passwordEncoder.encode("Correct@123"));
        when(userRepository.findByEmailIgnoreCase("madhan@test.com")).thenReturn(Optional.of(user));
        when(jwtService.generateToken(user)).thenReturn("signed-jwt");
        when(jwtService.getExpirationSeconds()).thenReturn(86400L);

        AuthResponse response = authService.login(new LoginRequest("madhan@test.com", "Correct@123"));

        assertEquals("signed-jwt", response.token());
        assertEquals(2L, response.user().id());
    }

    @Test
    @DisplayName("Worker registration creates the profile and deduplicated service areas")
    void workerRegistrationCreatesProfileAndAreas() {
        ServiceCategory category = TestFixtures.category(1L, "Cleaning");
        when(userRepository.existsByEmailIgnoreCase("shivam@test.com")).thenReturn(false);
        when(categoryRepository.findById(1L)).thenReturn(Optional.of(category));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User user = inv.getArgument(0);
            user.setId(10L);
            return user;
        });
        when(workerProfileRepository.save(any(WorkerProfile.class))).thenAnswer(inv -> {
            WorkerProfile profile = inv.getArgument(0);
            profile.setId(20L);
            return profile;
        });
        when(jwtService.generateToken(any(User.class))).thenReturn("worker-jwt");
        when(jwtService.getExpirationSeconds()).thenReturn(3600L);

        RegisterWorkerRequest request = workerRequest(List.of(
                new ServiceAreaDto("Hosur", "Town", "635109"),
                new ServiceAreaDto("Hosur", "Town", "635109"),
                new ServiceAreaDto("Krishnagiri", "", "")
        ));

        AuthResponse response = authService.registerWorker(request);

        ArgumentCaptor<WorkerProfile> profileCaptor = ArgumentCaptor.forClass(WorkerProfile.class);
        verify(workerProfileRepository).save(profileCaptor.capture());
        WorkerProfile profile = profileCaptor.getValue();
        assertEquals(category, profile.getPrimaryCategory());
        assertEquals(3, profile.getExperienceYears());
        // Business rule: new workers await explicit admin approval.
        assertFalse(profile.isApproved());
        assertTrue(profile.isAvailable());
        assertEquals(0, profile.getAverageRating().compareTo(BigDecimal.ZERO));

        verify(areaRepository, times(2)).save(any(WorkerServiceArea.class));
        assertEquals("worker-jwt", response.token());
        assertEquals(20L, response.user().workerProfileId());
    }

    @Test
    @DisplayName("Registration cannot choose the ADMIN role")
    void publicRegistrationCannotCreateAdmin() {
        when(userRepository.existsByEmailIgnoreCase(anyString())).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User user = inv.getArgument(0);
            user.setId(3L);
            return user;
        });
        when(jwtService.generateToken(any(User.class))).thenReturn("t");
        when(jwtService.getExpirationSeconds()).thenReturn(1L);

        authService.registerCustomer(customerRequest("new@test.com", "Pass@1234", "Pass@1234"));

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertEquals(Role.CUSTOMER, captor.getValue().getRole());
    }

    private RegisterCustomerRequest customerRequest(String email, String password, String confirm) {
        return new RegisterCustomerRequest("Madhan", "Kumar", email, "9876543210",
                password, confirm, "12 MG Road", "Town", "Hosur", "Hosur",
                "Tamil Nadu", "635109");
    }

    private RegisterWorkerRequest workerRequest(List<ServiceAreaDto> areas) {
        return new RegisterWorkerRequest("Shivam", "Rao", "shivam@test.com", "9876543211",
                "Pass@1234", "Pass@1234", "5 Lake Road", "Town", "Hosur", "Hosur",
                "Tamil Nadu", "635109", 1L, "Deep cleaner", "Kitchen deep cleaning",
                3, "Reliable cleaner", new BigDecimal("250"), new BigDecimal("1500"),
                "Mon,Tue,Wed,Thu,Fri", "Tamil,English", "08:00", "18:00", null, areas);
    }
}
