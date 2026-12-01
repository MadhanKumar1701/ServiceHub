package com.servicehub.service;

import com.servicehub.dto.BookingResponse;
import com.servicehub.entity.Booking;
import com.servicehub.entity.User;
import com.servicehub.entity.WorkerProfile;
import com.servicehub.enums.BookingStatus;
import com.servicehub.enums.RequestStatus;
import com.servicehub.enums.Role;
import com.servicehub.exception.ApiException;
import com.servicehub.mapper.DtoMapper;
import com.servicehub.repository.BookingRepository;
import com.servicehub.repository.ReviewRepository;
import com.servicehub.repository.ServiceRequestRepository;
import com.servicehub.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BookingService {

    private final BookingRepository bookingRepository;
    private final ReviewRepository reviewRepository;
    private final ServiceRequestRepository requestRepository;
    private final CurrentUserService currentUserService;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public List<BookingResponse> myBookings() {
        User user = currentUserService.getCurrentUser();
        List<Booking> bookings;
        if (user.getRole() == Role.CUSTOMER) {
            bookings = bookingRepository.findByCustomerIdOrderByCreatedAtDesc(user.getId());
        } else if (user.getRole() == Role.WORKER) {
            WorkerProfile worker = currentUserService.requireWorkerProfile();
            bookings = bookingRepository.findByWorkerIdOrderByCreatedAtDesc(worker.getId());
        } else {
            bookings = bookingRepository.findAllByOrderByCreatedAtDesc();
        }
        return bookings.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public BookingResponse getById(Long id) {
        Booking booking = load(id);
        User user = currentUserService.getCurrentUser();
        assertCanView(booking, user);
        return toResponse(booking);
    }

    @Transactional
    public BookingResponse confirm(Long id) {
        Booking booking = load(id);
        requireAssignedWorker(booking);
        requireStatus(booking, BookingStatus.AWAITING_WORKER_CONFIRMATION,
                "Only a booking awaiting confirmation can be confirmed.");

        booking.setStatus(BookingStatus.CONFIRMED);
        bookingRepository.save(booking);

        booking.getRequest().setStatus(RequestStatus.BOOKED);
        requestRepository.save(booking.getRequest());

        notificationService.notify(booking.getCustomer(), "BOOKING_CONFIRMED", "Booking confirmed",
                booking.getWorker().getUser().getFullName() + " confirmed your booking on "
                        + booking.getScheduledDate() + " at " + booking.getScheduledTime() + ".",
                "/customer/bookings");
        return toResponse(booking);
    }

    @Transactional
    public BookingResponse reject(Long id, String reason) {
        Booking booking = load(id);
        requireAssignedWorker(booking);
        requireStatus(booking, BookingStatus.AWAITING_WORKER_CONFIRMATION,
                "Only a booking awaiting confirmation can be declined.");

        booking.setStatus(BookingStatus.REJECTED);
        booking.setCancellationReason(trimToNull(reason) != null ? reason.trim()
                : "Declined by worker");
        bookingRepository.save(booking);

        booking.getRequest().setStatus(RequestStatus.CANCELLED);
        requestRepository.save(booking.getRequest());

        notificationService.notify(booking.getCustomer(), "BOOKING_REJECTED", "Worker declined the booking",
                booking.getWorker().getUser().getFullName() + " declined the job \""
                        + booking.getRequest().getTitle() + "\". You can create a new request.",
                "/customer/requests");
        return toResponse(booking);
    }

    @Transactional
    public BookingResponse start(Long id) {
        Booking booking = load(id);
        requireAssignedWorker(booking);
        requireStatus(booking, BookingStatus.CONFIRMED,
                "Only a confirmed booking can be started.");

        booking.setStatus(BookingStatus.IN_PROGRESS);
        booking.setStartedAt(LocalDateTime.now());
        bookingRepository.save(booking);

        notificationService.notify(booking.getCustomer(), "SERVICE_STARTED", "Service started",
                booking.getWorker().getUser().getFullName() + " started the service \""
                        + booking.getRequest().getTitle() + "\".",
                "/customer/bookings");
        return toResponse(booking);
    }

    @Transactional
    public BookingResponse complete(Long id) {
        Booking booking = load(id);
        requireAssignedWorker(booking);
        requireStatus(booking, BookingStatus.IN_PROGRESS,
                "Only an in-progress booking can be completed.");

        booking.setStatus(BookingStatus.COMPLETED);
        booking.setCompletedAt(LocalDateTime.now());
        bookingRepository.save(booking);

        booking.getRequest().setStatus(RequestStatus.COMPLETED);
        requestRepository.save(booking.getRequest());

        notificationService.notify(booking.getCustomer(), "SERVICE_COMPLETED", "Service completed",
                "The service \"" + booking.getRequest().getTitle() + "\" is complete. Leave a review for "
                        + booking.getWorker().getUser().getFullName() + ".",
                "/customer/reviews");
        return toResponse(booking);
    }

    @Transactional
    public BookingResponse cancel(Long id, String reason) {
        Booking booking = load(id);
        User user = currentUserService.getCurrentUser();

        boolean isCustomer = booking.getCustomer().getId().equals(user.getId());
        WorkerProfile worker = user.getRole() == Role.WORKER
                ? currentUserService.requireWorkerProfile() : null;
        boolean isWorker = worker != null && booking.getWorker().getId().equals(worker.getId());

        if (!isCustomer && !isWorker && user.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You cannot cancel this booking.");
        }
        if (booking.getStatus() != BookingStatus.AWAITING_WORKER_CONFIRMATION
                && booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Only a pending or confirmed booking can be cancelled.");
        }

        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancellationReason(trimToNull(reason) != null ? reason.trim() : "Cancelled");
        bookingRepository.save(booking);

        booking.getRequest().setStatus(RequestStatus.CANCELLED);
        requestRepository.save(booking.getRequest());

        User otherParty = isCustomer ? booking.getWorker().getUser() : booking.getCustomer();
        notificationService.notify(otherParty, "BOOKING_CANCELLED", "Booking cancelled",
                "The booking for \"" + booking.getRequest().getTitle() + "\" was cancelled.",
                isCustomer ? "/worker/jobs" : "/customer/bookings");
        return toResponse(booking);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> allBookings() {
        return bookingRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::toResponse).toList();
    }

    private Booking load(Long id) {
        return bookingRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found."));
    }

    private void requireAssignedWorker(Booking booking) {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        if (!booking.getWorker().getId().equals(worker.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Only the worker assigned to this booking can perform this action.");
        }
    }

    private void requireStatus(Booking booking, BookingStatus expected, String message) {
        if (booking.getStatus() != expected) {
            throw new ApiException(HttpStatus.CONFLICT, message);
        }
    }

    private void assertCanView(Booking booking, User user) {
        boolean isCustomer = booking.getCustomer().getId().equals(user.getId());
        boolean isWorker = user.getRole() == Role.WORKER
                && booking.getWorker().getUser().getId().equals(user.getId());
        if (!isCustomer && !isWorker && user.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You do not have access to this booking.");
        }
    }

    private BookingResponse toResponse(Booking booking) {
        return DtoMapper.toBooking(booking, reviewRepository.existsByBookingId(booking.getId()));
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
