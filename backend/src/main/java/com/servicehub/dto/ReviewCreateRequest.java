package com.servicehub.dto;

import jakarta.validation.constraints.*;

public record ReviewCreateRequest(
        @NotNull(message = "Booking is required") Long bookingId,
        @NotNull @Min(value = 1, message = "Rating must be between 1 and 5")
        @Max(value = 5, message = "Rating must be between 1 and 5") Integer rating,
        @Size(max = 1000) String comment
) {
}
