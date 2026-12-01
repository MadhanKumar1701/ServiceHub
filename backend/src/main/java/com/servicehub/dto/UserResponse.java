package com.servicehub.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record UserResponse(
        Long id,
        String firstName,
        String lastName,
        String fullName,
        String email,
        String phone,
        String role,
        String addressLine,
        String area,
        String town,
        String city,
        String state,
        String pincode,
        boolean active,
        Long workerProfileId,
        BigDecimal averageRating,
        Integer totalReviews,
        LocalDateTime createdAt,
        /** Null for non-workers; false means the profile awaits admin approval. */
        Boolean workerApproved
) {
}
