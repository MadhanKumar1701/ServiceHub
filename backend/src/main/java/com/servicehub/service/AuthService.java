package com.servicehub.service;

import com.servicehub.dto.*;
import com.servicehub.entity.ServiceCategory;
import com.servicehub.entity.User;
import com.servicehub.entity.WorkerProfile;
import com.servicehub.entity.WorkerServiceArea;
import com.servicehub.enums.Role;
import com.servicehub.exception.ApiException;
import com.servicehub.mapper.DtoMapper;
import com.servicehub.repository.ServiceCategoryRepository;
import com.servicehub.repository.UserRepository;
import com.servicehub.repository.WorkerProfileRepository;
import com.servicehub.repository.WorkerServiceAreaRepository;
import com.servicehub.security.CurrentUserService;
import com.servicehub.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final WorkerProfileRepository workerProfileRepository;
    private final WorkerServiceAreaRepository workerServiceAreaRepository;
    private final ServiceCategoryRepository categoryRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final CurrentUserService currentUserService;

    @Transactional
    public AuthResponse registerCustomer(RegisterCustomerRequest request) {
        validatePasswords(request.password(), request.confirmPassword());
        String email = normalizeEmail(request.email());
        String phone = request.phone().trim();
        ensureEmailAvailable(email);
        ensurePhoneAvailable(phone, null);

        User user = new User();
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setEmail(email);
        user.setPhone(phone);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setRole(Role.CUSTOMER);
        applyAddress(user, request.addressLine(), request.area(), request.town(),
                request.city(), request.state(), request.pincode());
        userRepository.save(user);

        return buildAuthResponse(user, null);
    }

    @Transactional
    public AuthResponse registerWorker(RegisterWorkerRequest request) {
        validatePasswords(request.password(), request.confirmPassword());
        String email = normalizeEmail(request.email());
        String phone = request.phone().trim();
        ensureEmailAvailable(email);
        ensurePhoneAvailable(phone, null);

        ServiceCategory category = categoryRepository.findById(request.categoryId())
                .filter(ServiceCategory::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Selected service category is not available."));

        User user = new User();
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setEmail(email);
        user.setPhone(phone);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setRole(Role.WORKER);
        applyAddress(user, request.addressLine(), request.area(), request.town(),
                request.city(), request.state(), request.pincode());
        userRepository.save(user);

        WorkerProfile profile = new WorkerProfile();
        profile.setUser(user);
        profile.setPrimaryCategory(category);
        profile.setOccupation(request.occupation().trim());
        profile.setSkills(trimToNull(request.skills()));
        profile.setExperienceYears(request.experienceYears());
        profile.setDescription(trimToNull(request.description()));
        profile.setHourlyRate(request.hourlyRate() == null ? BigDecimal.ZERO : request.hourlyRate());
        profile.setDailyRate(request.dailyRate() == null ? BigDecimal.ZERO : request.dailyRate());
        profile.setWorkingDays(trimToNull(request.workingDays()));
        profile.setLanguages(trimToNull(request.languages()));
        profile.setAvailableFrom(trimToNull(request.availableFrom()));
        profile.setAvailableTo(trimToNull(request.availableTo()));
        profile.setProfilePhotoUrl(trimToNull(request.profilePhotoUrl()));
        // New worker profiles require explicit admin approval before they
        // become discoverable or can submit quotations.
        profile.setAvailable(true);
        profile.setApproved(false);
        profile.setAverageRating(BigDecimal.ZERO);
        profile.setTotalReviews(0);
        workerProfileRepository.save(profile);

        saveServiceAreas(profile, request.serviceAreas());
        return buildAuthResponse(user, profile);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(normalizeEmail(request.email()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password."));

        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account has been suspended. Contact support.");
        }

        WorkerProfile profile = user.getRole() == Role.WORKER
                ? workerProfileRepository.findByUserId(user.getId()).orElse(null)
                : null;
        return buildAuthResponse(user, profile);
    }

    @Transactional(readOnly = true)
    public UserResponse me() {
        User user = currentUserService.getCurrentUser();
        WorkerProfile profile = user.getRole() == Role.WORKER
                ? workerProfileRepository.findByUserId(user.getId()).orElse(null)
                : null;
        return DtoMapper.toUser(user, profile);
    }

    @Transactional
    public UserResponse updateProfile(UpdateProfileRequest request) {
        User user = currentUserService.getCurrentUser();
        String phone = request.phone().trim();
        ensurePhoneAvailable(phone, user.getId());
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setPhone(phone);
        applyAddress(user, request.addressLine(), request.area(), request.town(),
                request.city(), request.state(), request.pincode());
        return DtoMapper.toUser(userRepository.save(user), null);
    }

    @Transactional
    public void changePassword(ChangePasswordRequest request) {
        User user = currentUserService.getCurrentUser();
        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current password is incorrect.");
        }
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "New passwords do not match.");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "New password must be different from the current password.");
        }
        user.setPassword(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    private void saveServiceAreas(WorkerProfile profile, List<ServiceAreaDto> areas) {
        Set<String> seen = new HashSet<>();
        for (ServiceAreaDto area : areas) {
            String city = area.city().trim();
            String locality = area.area() == null ? "" : area.area().trim();
            String pincode = area.pincode() == null ? "" : area.pincode().trim();
            String key = (city + "|" + locality + "|" + pincode).toLowerCase(Locale.ROOT);
            if (seen.add(key)) {
                workerServiceAreaRepository.save(new WorkerServiceArea(profile, city, locality, pincode));
            }
        }
    }

    private AuthResponse buildAuthResponse(User user, WorkerProfile profile) {
        String token = jwtService.generateToken(user);
        return new AuthResponse(token, "Bearer", jwtService.getExpirationSeconds(),
                DtoMapper.toUser(user, profile));
    }

    private void ensureEmailAvailable(String email) {
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "Email already exists. Please log in instead.");
        }
    }

    private void ensurePhoneAvailable(String phone, Long currentUserId) {
        // Phone numbers are the second account key, so a collision must fail
        // before the insert rather than as a database constraint error.
        boolean taken = currentUserId == null
                ? userRepository.existsByPhone(phone)
                : userRepository.existsByPhoneAndIdNot(phone, currentUserId);
        if (taken) {
            throw new ApiException(HttpStatus.CONFLICT, "Phone number is already registered to another account.");
        }
    }

    private void validatePasswords(String password, String confirmPassword) {
        if (!password.equals(confirmPassword)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Passwords do not match.");
        }
    }

    private void applyAddress(User user, String addressLine, String area, String town,
                              String city, String state, String pincode) {
        user.setAddressLine(trimToNull(addressLine));
        user.setArea(trimToNull(area));
        user.setTown(trimToNull(town));
        user.setCity(city.trim());
        user.setState(state.trim());
        user.setPincode(pincode.trim());
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
