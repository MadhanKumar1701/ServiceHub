package com.servicehub.dto;

import com.servicehub.enums.DistributionMode;
import com.servicehub.enums.RequestStatus;
import com.servicehub.enums.Urgency;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public record ServiceRequestResponse(
        Long id,
        Long customerId,
        String customerName,
        String customerPhone,
        Long categoryId,
        String categoryName,
        String title,
        String description,
        String addressLine,
        String area,
        String city,
        String pincode,
        LocalDate preferredDate,
        LocalTime preferredTime,
        Integer durationHours,
        BigDecimal budget,
        Urgency urgency,
        String imageUrl,
        DistributionMode distributionMode,
        RequestStatus status,
        long recipientCount,
        long quotationCount,
        LocalDateTime createdAt,
        Long myQuotationId,
        String myQuotationStatus
) {
}
