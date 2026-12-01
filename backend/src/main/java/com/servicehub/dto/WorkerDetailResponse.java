package com.servicehub.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Public worker profile. No email address or phone number is exposed here;
 * the worker's own account details come from /api/auth/me.
 */
public record WorkerDetailResponse(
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
        boolean active,
        String profilePhotoUrl,
        String skills,
        String description,
        String workingDays,
        String languages,
        String availableFrom,
        String availableTo,
        String city,
        String area,
        List<ServiceAreaDto> serviceAreas
) {
}
