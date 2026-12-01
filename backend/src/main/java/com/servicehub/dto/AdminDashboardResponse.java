package com.servicehub.dto;

import java.math.BigDecimal;
import java.util.List;

public record AdminDashboardResponse(
        long totalCustomers,
        long totalWorkers,
        long pendingWorkers,
        long totalRequests,
        long openRequests,
        long totalQuotations,
        long totalBookings,
        long activeBookings,
        long completedBookings,
        long cancelledBookings,
        BigDecimal completedRevenue,
        BigDecimal averageRating,
        long totalReviews,
        List<CategoryStat> categoryBreakdown,
        List<ServiceRequestResponse> recentRequests,
        List<BookingResponse> recentBookings
) {
    public record CategoryStat(String categoryName, long requestCount) {
    }
}
