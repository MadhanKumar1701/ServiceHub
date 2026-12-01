package com.servicehub.service;

import com.servicehub.dto.BookingResponse;
import com.servicehub.entity.*;
import com.servicehub.enums.*;
import com.servicehub.exception.ApiException;
import com.servicehub.repository.BookingRepository;
import com.servicehub.repository.ReviewRepository;
import com.servicehub.repository.ServiceRequestRepository;
import com.servicehub.security.CurrentUserService;
import com.servicehub.support.TestFixtures;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BookingServiceTest {

    @Mock BookingRepository bookingRepository;
    @Mock ReviewRepository reviewRepository;
    @Mock ServiceRequestRepository requestRepository;
    @Mock CurrentUserService currentUserService;
    @Mock NotificationService notificationService;

    private BookingService bookingService;

    private User customer;
    private WorkerProfile worker;
    private ServiceRequest request;
    private Quotation quotation;
    private Booking booking;

    @BeforeEach
    void setUp() {
        bookingService = new BookingService(bookingRepository, reviewRepository,
                requestRepository, currentUserService, notificationService);

        ServiceCategory category = TestFixtures.category(1L, "Cleaning");
        customer = TestFixtures.user(1L, "Madhan", "madhan@test.com", Role.CUSTOMER);
        worker = TestFixtures.worker(10L, TestFixtures.user(2L, "Shivam", "shivam@test.com", Role.WORKER), category);
        request = TestFixtures.request(100L, customer, category);
        request.setStatus(RequestStatus.QUOTATION_SELECTED);
        quotation = TestFixtures.quotation(200L, request, worker, QuotationStatus.ACCEPTED, "1200.00");
        booking = TestFixtures.booking(300L, request, quotation, BookingStatus.AWAITING_WORKER_CONFIRMATION);

        when(bookingRepository.findById(300L)).thenReturn(Optional.of(booking));
    }

    @Test
    @DisplayName("Worker confirmation moves booking to CONFIRMED and request to BOOKED")
    void confirmBooking() {
        when(currentUserService.requireWorkerProfile()).thenReturn(worker);

        BookingResponse response = bookingService.confirm(300L);

        assertEquals(BookingStatus.CONFIRMED, booking.getStatus());
        assertEquals(RequestStatus.BOOKED, request.getStatus());
        assertEquals("CONFIRMED", response.status().name());
        verify(notificationService).notify(eq(customer), eq("BOOKING_CONFIRMED"), any(), any(), any());
    }

    @Test
    @DisplayName("A booking cannot be confirmed twice")
    void confirmTwiceRejected() {
        booking.setStatus(BookingStatus.CONFIRMED);
        when(currentUserService.requireWorkerProfile()).thenReturn(worker);

        ApiException ex = assertThrows(ApiException.class, () -> bookingService.confirm(300L));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("A different worker cannot confirm the booking")
    void otherWorkerCannotConfirm() {
        WorkerProfile other = TestFixtures.worker(11L, TestFixtures.user(3L, "Ravi", "ravi@test.com", Role.WORKER),
                TestFixtures.category(1L, "Cleaning"));
        when(currentUserService.requireWorkerProfile()).thenReturn(other);

        ApiException ex = assertThrows(ApiException.class, () -> bookingService.confirm(300L));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    @DisplayName("Only an in-progress booking can be completed")
    void completeRequiresInProgress() {
        booking.setStatus(BookingStatus.CONFIRMED);
        when(currentUserService.requireWorkerProfile()).thenReturn(worker);

        ApiException ex = assertThrows(ApiException.class, () -> bookingService.complete(300L));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }

    @Test
    @DisplayName("Start then complete moves booking and request to their final states")
    void startAndComplete() {
        when(currentUserService.requireWorkerProfile()).thenReturn(worker);
        booking.setStatus(BookingStatus.CONFIRMED);

        bookingService.start(300L);
        assertEquals(BookingStatus.IN_PROGRESS, booking.getStatus());
        assertNotNull(booking.getStartedAt());

        bookingService.complete(300L);
        assertEquals(BookingStatus.COMPLETED, booking.getStatus());
        assertEquals(RequestStatus.COMPLETED, request.getStatus());
        assertNotNull(booking.getCompletedAt());
    }

    @Test
    @DisplayName("A cancelled booking cannot be started")
    void cancelledBookingCannotRestart() {
        booking.setStatus(BookingStatus.CANCELLED);
        when(currentUserService.requireWorkerProfile()).thenReturn(worker);

        ApiException ex = assertThrows(ApiException.class, () -> bookingService.start(300L));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }

    @Test
    @DisplayName("Worker rejection marks booking REJECTED and cancels the request")
    void rejectBooking() {
        when(currentUserService.requireWorkerProfile()).thenReturn(worker);

        bookingService.reject(300L, "Not available on that day");

        assertEquals(BookingStatus.REJECTED, booking.getStatus());
        assertEquals(RequestStatus.CANCELLED, request.getStatus());
        assertEquals("Not available on that day", booking.getCancellationReason());
        verify(notificationService).notify(eq(customer), eq("BOOKING_REJECTED"), any(), any(), any());
    }

    @Test
    @DisplayName("A customer can cancel a pending booking")
    void customerCancelsBooking() {
        when(currentUserService.getCurrentUser()).thenReturn(customer);

        bookingService.cancel(300L, "Plans changed");

        assertEquals(BookingStatus.CANCELLED, booking.getStatus());
        assertEquals(RequestStatus.CANCELLED, request.getStatus());
    }
}
