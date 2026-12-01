package com.servicehub.service;

import com.servicehub.dto.*;
import com.servicehub.entity.User;
import com.servicehub.entity.WorkerProfile;
import com.servicehub.enums.BookingStatus;
import com.servicehub.enums.RequestStatus;
import com.servicehub.enums.Role;
import com.servicehub.exception.ApiException;
import com.servicehub.mapper.DtoMapper;
import com.servicehub.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final WorkerProfileRepository workerProfileRepository;
    private final ServiceRequestRepository requestRepository;
    private final QuotationRepository quotationRepository;
    private final BookingRepository bookingRepository;
    private final ReviewRepository reviewRepository;
    private final RequestService requestService;
    private final BookingService bookingService;
    private final ReviewService reviewService;
    private final QuotationService quotationService;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public AdminDashboardResponse dashboard() {
        List<ServiceRequestResponse> requests = requestService.allRequests();
        List<BookingResponse> bookings = bookingService.allBookings();

        Map<String, Long> categoryCounts = new LinkedHashMap<>();
        for (ServiceRequestResponse request : requests) {
            categoryCounts.merge(request.categoryName(), 1L, Long::sum);
        }
        List<AdminDashboardResponse.CategoryStat> breakdown = categoryCounts.entrySet().stream()
                .map(e -> new AdminDashboardResponse.CategoryStat(e.getKey(), e.getValue()))
                .toList();

        Double average = reviewRepository.averageAllRatings();

        return new AdminDashboardResponse(
                userRepository.countByRole(Role.CUSTOMER),
                workerProfileRepository.count(),
                workerProfileRepository.countByApprovedFalse(),
                requests.size(),
                requestRepository.countByStatus(RequestStatus.OPEN),
                quotationRepository.count(),
                bookings.size(),
                bookingRepository.countByStatus(BookingStatus.CONFIRMED)
                        + bookingRepository.countByStatus(BookingStatus.IN_PROGRESS),
                bookingRepository.countByStatus(BookingStatus.COMPLETED),
                bookingRepository.countByStatus(BookingStatus.CANCELLED)
                        + bookingRepository.countByStatus(BookingStatus.REJECTED),
                bookingRepository.sumAmountByStatus(BookingStatus.COMPLETED),
                BigDecimal.valueOf(average == null ? 0.0 : average).setScale(2, RoundingMode.HALF_UP),
                reviewRepository.count(),
                breakdown,
                requests.stream().limit(5).toList(),
                bookings.stream().limit(5).toList()
        );
    }

    @Transactional(readOnly = true)
    public List<UserResponse> customers() {
        return userRepository.findAllByRoleOrderByCreatedAtDesc(Role.CUSTOMER).stream()
                .map(u -> DtoMapper.toUser(u, null))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<WorkerSummaryResponse> workers() {
        return workerProfileRepository.findAllWithDetails().stream()
                .map(DtoMapper::toWorkerSummary)
                .toList();
    }

    @Transactional
    public WorkerSummaryResponse setWorkerApproval(Long workerProfileId, boolean approved) {
        WorkerProfile worker = workerProfileRepository.findById(workerProfileId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Worker not found."));

        worker.setApproved(approved);
        if (!approved) {
            worker.setAvailable(false);
        }
        workerProfileRepository.save(worker);

        notificationService.notify(worker.getUser(), approved ? "PROFILE_APPROVED" : "PROFILE_SUSPENDED",
                approved ? "Profile approved" : "Profile suspended",
                approved
                        ? "Your worker profile is approved. Matching customers can now send you requests."
                        : "Your worker profile was suspended by the admin. Contact support for details.",
                "/worker/profile");

        return DtoMapper.toWorkerSummary(worker);
    }

    @Transactional(readOnly = true)
    public List<UserResponse> allUsers() {
        return userRepository.findAll().stream()
                .map(u -> DtoMapper.toUser(u, null))
                .toList();
    }

    public List<ServiceRequestResponse> requests() {
        return requestService.allRequests();
    }

    public List<QuotationResponse> quotations() {
        return quotationService.allQuotations();
    }

    public List<BookingResponse> bookings() {
        return bookingService.allBookings();
    }

    public List<ReviewResponse> reviews() {
        return reviewService.allReviews();
    }
}
