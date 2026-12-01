package com.servicehub.dto;

import java.math.BigDecimal;

public record MatchingWorkerResponse(
        Long workerProfileId,
        String fullName,
        String occupation,
        String categoryName,
        Integer experienceYears,
        BigDecimal hourlyRate,
        BigDecimal averageRating,
        Integer totalReviews,
        String profilePhotoUrl,
        String city
) {
}
