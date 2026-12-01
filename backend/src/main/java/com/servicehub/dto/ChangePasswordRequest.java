package com.servicehub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangePasswordRequest(
        @NotBlank String currentPassword,
        @NotBlank @Size(min = 8, max = 64, message = "New password must be 8-64 characters") String newPassword,
        @NotBlank String confirmPassword
) {
}
