package com.servicehub.dto;

import java.math.BigDecimal;

public record WorkerSummaryResponse(
        Long workerProfileId,
        Long userId,
        String fullName,
        String email,
        String phone,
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
