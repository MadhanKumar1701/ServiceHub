package com.servicehub.dto;

import java.math.BigDecimal;

public record WorkerDashboardResponse(
        long newRequests,
        long sentQuotations,
        long acceptedQuotations,
        long awaitingConfirmation,
        long confirmedJobs,
        long inProgressJobs,
        long completedJobs,
        BigDecimal completedEarnings,
        BigDecimal averageRating,
        int totalReviews
) {
}
