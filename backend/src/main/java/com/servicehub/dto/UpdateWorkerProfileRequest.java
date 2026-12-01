package com.servicehub.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record UpdateWorkerProfileRequest(
        Long categoryId,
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
        @Size(max = 500) String profilePhotoUrl
) {
}
