package com.servicehub.dto;

import java.math.BigDecimal;

/**
 * Public worker card. Deliberately carries no email address or phone number:
 * contact details are only released inside a booking, to confirmed
 * participants.
 */
public record WorkerSummaryResponse(
        Long workerProfileId,
        Long userId,
        String fullName,
        String occupation,
        Long categoryId,
        String categoryName,
        Integer experienceYears,
        BigDecimal hourlyRate,
        BigDecimal dailyRate,
        BigDecimal averageRating,
        Integer totalReviews,
        boolean available,
        boolean approved,
        String profilePhotoUrl,
        String skills,
        String city,
        String area,
        String languages
) {
}
