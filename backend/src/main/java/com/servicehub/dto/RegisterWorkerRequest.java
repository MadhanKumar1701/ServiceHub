package com.servicehub.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.List;

public record RegisterWorkerRequest(
        @NotBlank @Size(max = 60) String firstName,
        @NotBlank @Size(max = 60) String lastName,
        @NotBlank @Email @Size(max = 150) String email,
        @NotBlank @Pattern(regexp = "^[0-9]{10}$", message = "Phone must be exactly 10 digits") String phone,
        @NotBlank @Size(min = 8, max = 64, message = "Password must be 8-64 characters") String password,
        @NotBlank String confirmPassword,
        @Size(max = 200) String addressLine,
        @Size(max = 100) String area,
        @Size(max = 100) String town,
        @NotBlank @Size(max = 100) String city,
        @NotBlank @Size(max = 100) String state,
        @NotBlank @Pattern(regexp = "^[0-9]{6}$", message = "PIN code must be exactly 6 digits") String pincode,

        @NotNull(message = "Primary category is required") Long categoryId,
        @NotBlank @Size(max = 100) String occupation,
        @Size(max = 1000) String skills,
        @NotNull @Min(0) @Max(60) Integer experienceYears,
        @Size(max = 2000) String description,
        @DecimalMin(value = "0.0", message = "Hourly rate cannot be negative") BigDecimal hourlyRate,
        @DecimalMin(value = "0.0", message = "Daily rate cannot be negative") BigDecimal dailyRate,
        @Size(max = 100) String workingDays,
        @Size(max = 100) String languages,
        @Size(max = 20) String availableFrom,
        @Size(max = 20) String availableTo,
        @Size(max = 500) String profilePhotoUrl,
        @NotEmpty(message = "At least one service area is required")
        @Size(max = 15, message = "You can add at most 15 service areas")
        List<@Valid ServiceAreaDto> serviceAreas
) {
}
