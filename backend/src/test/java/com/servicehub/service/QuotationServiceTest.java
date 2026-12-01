package com.servicehub.service;

import com.servicehub.dto.BookingResponse;
import com.servicehub.dto.QuotationCreateRequest;
import com.servicehub.entity.*;
import com.servicehub.enums.*;
import com.servicehub.exception.ApiException;
import com.servicehub.repository.BookingRepository;
import com.servicehub.repository.QuotationRepository;
import com.servicehub.repository.RequestRecipientRepository;
import com.servicehub.repository.ServiceRequestRepository;
import com.servicehub.security.CurrentUserService;
import com.servicehub.support.TestFixtures;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class QuotationServiceTest {

    @Mock QuotationRepository quotationRepository;
    @Mock ServiceRequestRepository requestRepository;
    @Mock RequestRecipientRepository recipientRepository;
    @Mock BookingRepository bookingRepository;
    @Mock CurrentUserService currentUserService;
    @Mock NotificationService notificationService;
    @Mock WorkerService workerService;

    private QuotationService quotationService;

    private User customer;
    private User workerUser;
    private WorkerProfile worker;
    private ServiceCategory category;
    private ServiceRequest request;

    @BeforeEach
    void setUp() {
        quotationService = new QuotationService(quotationRepository, requestRepository,
                recipientRepository, bookingRepository, currentUserService, notificationService,
                workerService);

        category = TestFixtures.category(1L, "Cleaning");
        customer = TestFixtures.user(1L, "Madhan", "madhan@test.com", Role.CUSTOMER);
        workerUser = TestFixtures.user(2L, "Shivam", "shivam@test.com", Role.WORKER);
        worker = TestFixtures.worker(10L, workerUser, category);
        request = TestFixtures.request(100L, customer, category);
    }

    @Test
    @DisplayName("A worker cannot submit two quotations for the same request")
    void duplicateQuotationRejected() {
        when(currentUserService.requireWorkerProfile()).thenReturn(worker);
        when(requestRepository.findById(100L)).thenReturn(Optional.of(request));
        when(workerService.findMatchingProfiles(any(), any(), any())).thenReturn(List.of(worker));
        when(recipientRepository.existsByRequestIdAndWorkerId(100L, 10L)).thenReturn(true);
        when(quotationRepository.existsByRequestIdAndWorkerId(100L, 10L)).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class, () -> quotationService.submit(quoteRequest()));

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        verify(quotationRepository, never()).save(any());
    }

    @Test
    @DisplayName("A matching worker not selected for a SELECTED request cannot quote")
    void nonSelectedWorkerCannotQuoteSelectedRequest() {
        request.setDistributionMode(DistributionMode.SELECTED);
        when(currentUserService.requireWorkerProfile()).thenReturn(worker);
        when(requestRepository.findById(100L)).thenReturn(Optional.of(request));
        when(workerService.findMatchingProfiles(any(), any(), any())).thenReturn(List.of(worker));
        when(recipientRepository.existsByRequestIdAndWorkerId(100L, 10L)).thenReturn(false);

        ApiException ex = assertThrows(ApiException.class, () -> quotationService.submit(quoteRequest()));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(quotationRepository, never()).save(any());
    }

    @Test
    @DisplayName("A worker outside the request category or area cannot quote")
    void nonMatchingWorkerCannotQuote() {
        when(currentUserService.requireWorkerProfile()).thenReturn(worker);
        when(requestRepository.findById(100L)).thenReturn(Optional.of(request));
        when(workerService.findMatchingProfiles(any(), any(), any())).thenReturn(List.of());

        ApiException ex = assertThrows(ApiException.class, () -> quotationService.submit(quoteRequest()));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    @DisplayName("An unavailable worker cannot submit a quotation")
    void unavailableWorkerCannotQuote() {
        worker.setAvailable(false);
        when(currentUserService.requireWorkerProfile()).thenReturn(worker);

        ApiException ex = assertThrows(ApiException.class, () -> quotationService.submit(quoteRequest()));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(requestRepository, never()).findById(any());
    }

    @Test
    @DisplayName("Accepting a quotation accepts exactly one, closes competitors and creates one booking")
    void acceptClosesCompetitorsAndCreatesBooking() {
        WorkerProfile otherWorker = TestFixtures.worker(11L, TestFixtures.user(3L, "Ravi", "ravi@test.com", Role.WORKER), category);
        Quotation chosen = TestFixtures.quotation(200L, request, worker, QuotationStatus.PENDING, "1200.00");
        Quotation competitor = TestFixtures.quotation(201L, request, otherWorker, QuotationStatus.PENDING, "1100.00");

        when(quotationRepository.findByIdWithDetails(200L)).thenReturn(Optional.of(chosen));
        when(requestRepository.findByIdForUpdate(100L)).thenReturn(Optional.of(request));
        when(currentUserService.getCurrentUser()).thenReturn(customer);
        when(bookingRepository.existsByRequestId(100L)).thenReturn(false);
        when(quotationRepository.findByRequestIdAndStatus(100L, QuotationStatus.PENDING))
                .thenReturn(List.of(chosen, competitor));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv -> {
            Booking booking = inv.getArgument(0);
            booking.setId(300L);
            return booking;
        });

        BookingResponse response = quotationService.accept(200L);

        assertEquals(QuotationStatus.ACCEPTED, chosen.getStatus());
        assertEquals(QuotationStatus.CLOSED, competitor.getStatus());
        assertEquals(RequestStatus.QUOTATION_SELECTED, request.getStatus());
        assertEquals(BookingStatus.AWAITING_WORKER_CONFIRMATION.name(), response.status().name());
        assertEquals(0, response.amount().compareTo(new BigDecimal("1200.00")));
        assertEquals(10L, response.workerId());

        ArgumentCaptor<Booking> bookingCaptor = ArgumentCaptor.forClass(Booking.class);
        verify(bookingRepository).save(bookingCaptor.capture());
        assertEquals(chosen, bookingCaptor.getValue().getQuotation());
        assertEquals(customer, bookingCaptor.getValue().getCustomer());
        verify(notificationService, times(2)).notify(any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("A customer cannot accept somebody else's quotation")
    void acceptRequiresRequestOwnership() {
        User otherCustomer = TestFixtures.user(9L, "Other", "other@test.com", Role.CUSTOMER);
        Quotation quotation = TestFixtures.quotation(200L, request, worker, QuotationStatus.PENDING, "1200.00");

        when(quotationRepository.findByIdWithDetails(200L)).thenReturn(Optional.of(quotation));
        when(requestRepository.findByIdForUpdate(100L)).thenReturn(Optional.of(request));
        when(currentUserService.getCurrentUser()).thenReturn(otherCustomer);

        ApiException ex = assertThrows(ApiException.class, () -> quotationService.accept(200L));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("A non-pending quotation cannot be accepted")
    void acceptOnlyPendingQuotation() {
        Quotation closed = TestFixtures.quotation(200L, request, worker, QuotationStatus.CLOSED, "1200.00");
        when(quotationRepository.findByIdWithDetails(200L)).thenReturn(Optional.of(closed));
        when(requestRepository.findByIdForUpdate(100L)).thenReturn(Optional.of(request));
        when(currentUserService.getCurrentUser()).thenReturn(customer);

        ApiException ex = assertThrows(ApiException.class, () -> quotationService.accept(200L));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }

    @Test
    @DisplayName("Estimated total is calculated for hourly pricing")
    void hourlyEstimateCalculated() {
        when(currentUserService.requireWorkerProfile()).thenReturn(worker);
        when(requestRepository.findById(100L)).thenReturn(Optional.of(request));
        when(workerService.findMatchingProfiles(any(), any(), any())).thenReturn(List.of(worker));
        when(recipientRepository.existsByRequestIdAndWorkerId(100L, 10L)).thenReturn(true);
        when(quotationRepository.existsByRequestIdAndWorkerId(100L, 10L)).thenReturn(false);
        when(quotationRepository.save(any(Quotation.class))).thenAnswer(inv -> {
            Quotation q = inv.getArgument(0);
            q.setId(250L);
            return q;
        });

        quotationService.submit(new QuotationCreateRequest(100L, new BigDecimal("250"),
                PricingType.HOURLY, null, 4, null, null, "Includes supplies", null));

        ArgumentCaptor<Quotation> captor = ArgumentCaptor.forClass(Quotation.class);
        verify(quotationRepository).save(captor.capture());
        assertEquals(0, captor.getValue().getEstimatedTotal().compareTo(new BigDecimal("1000")));
        verify(requestRepository).save(request);
        assertEquals(RequestStatus.QUOTATIONS_RECEIVED, request.getStatus());
        verify(notificationService).notify(eq(customer), eq("QUOTATION_RECEIVED"), any(), any(), any());
    }

    private QuotationCreateRequest quoteRequest() {
        return new QuotationCreateRequest(100L, new BigDecimal("1200"), PricingType.FIXED,
                new BigDecimal("1200"), 3, null, null, "Cleaner with own supplies", null);
    }
}
