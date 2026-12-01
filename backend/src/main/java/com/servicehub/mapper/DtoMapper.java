package com.servicehub.mapper;

import com.servicehub.dto.*;
import com.servicehub.entity.*;

import java.util.List;

/**
 * Small, explicit mapper. Keeps entities out of API responses and avoids
 * exposing passwords or lazy-loading surprises.
 *
 * <p>Two privacy rules are enforced here, at the single point where API
 * payloads are built:
 * <ul>
 *   <li>Public worker payloads never carry email addresses or phone numbers.
 *       Contact details are released only inside a booking, where both parties
 *       are confirmed participants.</li>
 *   <li>Service request payloads hide the customer's exact address, contact
 *       number and reference image from workers who have not booked the job.</li>
 * </ul>
 */
public final class DtoMapper {

    private DtoMapper() {
    }

    public static UserResponse toUser(User user, WorkerProfile workerProfile) {
        return new UserResponse(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getRole().name(),
                user.getAddressLine(),
                user.getArea(),
                user.getTown(),
                user.getCity(),
                user.getState(),
                user.getPincode(),
                user.isActive(),
                workerProfile == null ? null : workerProfile.getId(),
                workerProfile == null ? null : workerProfile.getAverageRating(),
                workerProfile == null ? null : workerProfile.getTotalReviews(),
                user.getCreatedAt(),
                workerProfile == null ? null : workerProfile.isApproved()
        );
    }

    public static CategoryResponse toCategory(ServiceCategory category) {
        return new CategoryResponse(category.getId(), category.getName(),
                category.getDescription(), category.getIcon(), category.isActive());
    }

    public static WorkerSummaryResponse toWorkerSummary(WorkerProfile worker) {
        User user = worker.getUser();
        return new WorkerSummaryResponse(
                worker.getId(),
                user.getId(),
                user.getFullName(),
                worker.getOccupation(),
                worker.getPrimaryCategory().getId(),
                worker.getPrimaryCategory().getName(),
                worker.getExperienceYears(),
                worker.getHourlyRate(),
                worker.getDailyRate(),
                worker.getAverageRating(),
                worker.getTotalReviews(),
                worker.isAvailable(),
                worker.isApproved(),
                worker.getProfilePhotoUrl(),
                worker.getSkills(),
                user.getCity(),
                user.getArea(),
                worker.getLanguages()
        );
    }

    public static WorkerDetailResponse toWorkerDetail(WorkerProfile worker, List<WorkerServiceArea> areas) {
        User user = worker.getUser();
        List<ServiceAreaDto> areaDtos = areas.stream()
                .map(a -> new ServiceAreaDto(a.getCity(), a.getArea(), a.getPincode()))
                .toList();
        return new WorkerDetailResponse(
                worker.getId(),
                user.getId(),
                user.getFullName(),
                worker.getOccupation(),
                worker.getPrimaryCategory().getId(),
                worker.getPrimaryCategory().getName(),
                worker.getExperienceYears(),
                worker.getHourlyRate(),
                worker.getDailyRate(),
                worker.getAverageRating(),
                worker.getTotalReviews(),
                worker.isAvailable(),
                worker.isApproved(),
                user.isActive(),
                worker.getProfilePhotoUrl(),
                worker.getSkills(),
                worker.getDescription(),
                worker.getWorkingDays(),
                worker.getLanguages(),
                worker.getAvailableFrom(),
                worker.getAvailableTo(),
                user.getCity(),
                user.getArea(),
                areaDtos
        );
    }

    public static MatchingWorkerResponse toMatchingWorker(WorkerProfile worker) {
        return new MatchingWorkerResponse(
                worker.getId(),
                worker.getUser().getFullName(),
                worker.getOccupation(),
                worker.getPrimaryCategory().getName(),
                worker.getExperienceYears(),
                worker.getHourlyRate(),
                worker.getAverageRating(),
                worker.getTotalReviews(),
                worker.getProfilePhotoUrl(),
                worker.getUser().getCity()
        );
    }

    /**
     * @param includePrivateDetails true only for the request owner and admins.
     *                              Workers receiving the request get the job
     *                              details without the customer's exact address,
     *                              phone number or reference image.
     */
    public static ServiceRequestResponse toRequest(ServiceRequest request,
                                                   long recipientCount,
                                                   long quotationCount,
                                                   Long myQuotationId,
                                                   String myQuotationStatus,
                                                   boolean includePrivateDetails) {
        return new ServiceRequestResponse(
                request.getId(),
                request.getCustomer().getId(),
                request.getCustomer().getFullName(),
                includePrivateDetails ? request.getCustomer().getPhone() : null,
                request.getCategory().getId(),
                request.getCategory().getName(),
                request.getTitle(),
                request.getDescription(),
                includePrivateDetails ? request.getAddressLine() : null,
                includePrivateDetails ? request.getArea() : null,
                request.getCity(),
                request.getPincode(),
                request.getPreferredDate(),
                request.getPreferredTime(),
                request.getDurationHours(),
                request.getBudget(),
                request.getUrgency(),
                includePrivateDetails ? request.getImageUrl() : null,
                request.getDistributionMode(),
                request.getStatus(),
                recipientCount,
                quotationCount,
                request.getCreatedAt(),
                myQuotationId,
                myQuotationStatus
        );
    }

    public static QuotationResponse toQuotation(Quotation quotation) {
        WorkerProfile worker = quotation.getWorker();
        return new QuotationResponse(
                quotation.getId(),
                quotation.getRequest().getId(),
                quotation.getRequest().getTitle(),
                quotation.getRequest().getCity(),
                worker.getId(),
                worker.getUser().getFullName(),
                worker.getOccupation(),
                worker.getProfilePhotoUrl(),
                worker.getExperienceYears(),
                worker.getAverageRating(),
                worker.getTotalReviews(),
                worker.getSkills(),
                quotation.getAmount(),
                quotation.getPricingType(),
                quotation.getEstimatedTotal(),
                quotation.getEstimatedHours(),
                quotation.getAvailableDate(),
                quotation.getAvailableTime(),
                quotation.getNotes(),
                quotation.getValidUntil(),
                quotation.getStatus(),
                quotation.getCreatedAt()
        );
    }

    public static BookingResponse toBooking(Booking booking, boolean hasReview) {
        ServiceRequest request = booking.getRequest();
        WorkerProfile worker = booking.getWorker();
        return new BookingResponse(
                booking.getId(),
                request.getId(),
                request.getTitle(),
                booking.getQuotation().getId(),
                booking.getCustomer().getId(),
                booking.getCustomer().getFullName(),
                booking.getCustomer().getPhone(),
                worker.getId(),
                worker.getUser().getFullName(),
                worker.getUser().getPhone(),
                worker.getOccupation(),
                request.getCategory().getName(),
                request.getAddressLine(),
                request.getArea(),
                request.getCity(),
                request.getPincode(),
                booking.getScheduledDate(),
                booking.getScheduledTime(),
                booking.getAmount(),
                booking.getStatus(),
                booking.getNotes(),
                booking.getCancellationReason(),
                hasReview,
                booking.getCreatedAt(),
                booking.getStartedAt(),
                booking.getCompletedAt()
        );
    }

    /**
     * @param maskCustomerName true for the public worker profile and the
     *                         worker's received-review list, where only a
     *                         shortened customer name is needed.
     */
    public static ReviewResponse toReview(Review review, boolean maskCustomerName) {
        return new ReviewResponse(
                review.getId(),
                review.getBooking().getId(),
                review.getBooking().getRequest().getTitle(),
                review.getWorker().getId(),
                review.getWorker().getUser().getFullName(),
                review.getCustomer().getId(),
                maskCustomerName ? shortenName(review.getCustomer().getFullName())
                        : review.getCustomer().getFullName(),
                review.getRating(),
                review.getComment(),
                review.getCreatedAt()
        );
    }

    public static NotificationResponse toNotification(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getLink(),
                notification.isRead(),
                notification.getCreatedAt()
        );
    }

    /** "Madhan Kumar" becomes "Madhan K." so reviews reveal no full identity. */
    private static String shortenName(String fullName) {
        if (fullName == null || fullName.isBlank()) {
            return "Customer";
        }
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length == 1) {
            return parts[0];
        }
        return parts[0] + " " + Character.toUpperCase(parts[parts.length - 1].charAt(0)) + ".";
    }
}
