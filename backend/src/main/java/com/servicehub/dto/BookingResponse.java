package com.servicehub.dto;

import com.servicehub.enums.BookingStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public record BookingResponse(
        Long id,
        Long requestId,
        String requestTitle,
        Long quotationId,
        Long customerId,
        String customerName,
        String customerPhone,
        Long workerId,
        String workerName,
        String workerPhone,
        String workerOccupation,
        String categoryName,
        String addressLine,
        String area,
        String city,
        String pincode,
        LocalDate scheduledDate,
        LocalTime scheduledTime,
        BigDecimal amount,
        BookingStatus status,
        String notes,
        String cancellationReason,
        boolean hasReview,
        LocalDateTime createdAt,
        LocalDateTime startedAt,
        LocalDateTime completedAt
) {
}
