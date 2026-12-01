package com.servicehub.dto;

import java.time.LocalDateTime;

public record ReviewResponse(
        Long id,
        Long bookingId,
        String requestTitle,
        Long workerId,
        String workerName,
        Long customerId,
        String customerName,
        Integer rating,
        String comment,
        LocalDateTime createdAt
) {
}
