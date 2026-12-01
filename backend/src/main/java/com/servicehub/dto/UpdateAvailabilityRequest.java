package com.servicehub.dto;

import jakarta.validation.constraints.Size;

public record UpdateAvailabilityRequest(
        boolean available,
        @Size(max = 100) String workingDays,
        @Size(max = 20) String availableFrom,
        @Size(max = 20) String availableTo
) {
}
