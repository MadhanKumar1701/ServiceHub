package com.servicehub.dto;

import com.servicehub.enums.PricingType;
import com.servicehub.enums.QuotationStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public record QuotationResponse(
        Long id,
        Long requestId,
        String requestTitle,
        String requestCity,
        Long workerId,
        String workerName,
        String occupation,
        String profilePhotoUrl,
        Integer experienceYears,
        BigDecimal averageRating,
        Integer totalReviews,
        String skills,
        BigDecimal amount,
        PricingType pricingType,
        BigDecimal estimatedTotal,
        Integer estimatedHours,
        LocalDate availableDate,
        LocalTime availableTime,
        String notes,
        LocalDate validUntil,
        QuotationStatus status,
        LocalDateTime createdAt
) {
}
