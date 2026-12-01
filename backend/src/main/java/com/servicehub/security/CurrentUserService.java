package com.servicehub.security;

import com.servicehub.entity.User;
import com.servicehub.entity.WorkerProfile;
import com.servicehub.enums.Role;
import com.servicehub.exception.ApiException;
import com.servicehub.repository.UserRepository;
import com.servicehub.repository.WorkerProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

/**
 * Single place that answers "who is calling this API?".
 * Ownership checks are always performed against this user, never a client id.
 */
@Service
public class CurrentUserService {

    private final UserRepository userRepository;
    private final WorkerProfileRepository workerProfileRepository;

    public CurrentUserService(UserRepository userRepository,
                              WorkerProfileRepository workerProfileRepository) {
        this.userRepository = userRepository;
        this.workerProfileRepository = workerProfileRepository;
    }

    public User getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()
                || authentication.getName() == null
                || "anonymousUser".equals(authentication.getName())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required. Please log in.");
        }
        return userRepository.findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Account no longer exists."));
    }

    public User getCurrentUserIfPresent() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()
                || authentication.getName() == null
                || "anonymousUser".equals(authentication.getName())) {
            return null;
        }
        return userRepository.findByEmailIgnoreCase(authentication.getName()).orElse(null);
    }

    public WorkerProfile requireWorkerProfile() {
        User user = getCurrentUser();
        if (user.getRole() != Role.WORKER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only workers can perform this action.");
        }
        return workerProfileRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Worker profile not found."));
    }

    public boolean isAdmin(User user) {
        return user.getRole() == Role.ADMIN;
    }
}
