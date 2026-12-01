package com.servicehub.dto;

import java.math.BigDecimal;
import java.util.List;

public record WorkerDetailResponse(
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
