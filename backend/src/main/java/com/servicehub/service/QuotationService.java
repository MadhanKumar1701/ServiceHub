package com.servicehub.service;

import com.servicehub.dto.*;
import com.servicehub.entity.*;
import com.servicehub.enums.BookingStatus;
import com.servicehub.enums.DistributionMode;
import com.servicehub.enums.PricingType;
import com.servicehub.enums.QuotationStatus;
import com.servicehub.enums.RequestStatus;
import com.servicehub.enums.Role;
import com.servicehub.exception.ApiException;
import com.servicehub.mapper.DtoMapper;
import com.servicehub.repository.BookingRepository;
import com.servicehub.repository.QuotationRepository;
import com.servicehub.repository.RequestRecipientRepository;
import com.servicehub.repository.ServiceRequestRepository;
import com.servicehub.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class QuotationService {

    private final QuotationRepository quotationRepository;
    private final ServiceRequestRepository requestRepository;
    private final RequestRecipientRepository recipientRepository;
    private final BookingRepository bookingRepository;
    private final CurrentUserService currentUserService;
    private final NotificationService notificationService;
    private final WorkerService workerService;

    @Transactional
    public QuotationResponse submit(QuotationCreateRequest dto) {
        WorkerProfile worker = currentUserService.requireWorkerProfile();

        if (!worker.isApproved()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your worker profile is awaiting admin approval.");
        }
        if (!worker.isAvailable()) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Set yourself available before submitting a quotation.");
        }

        ServiceRequest request = requestRepository.findById(dto.requestId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service request not found."));

        if (request.getStatus() != RequestStatus.OPEN && request.getStatus() != RequestStatus.QUOTATIONS_RECEIVED) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "This request is no longer accepting quotations.");
        }
        boolean eligible = workerService.findMatchingProfiles(request.getCategory().getId(),
                        request.getCity(), request.getPincode()).stream()
                .anyMatch(candidate -> candidate.getId().equals(worker.getId()));
        if (!eligible) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "This request is outside your category or service area, so you cannot quote for it.");
        }
        boolean alreadyRecipient = recipientRepository.existsByRequestIdAndWorkerId(
                request.getId(), worker.getId());
        if (request.getDistributionMode() == DistributionMode.SELECTED && !alreadyRecipient) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "The customer chose specific workers for this request.");
        }
        if (!alreadyRecipient) {
            // Attach the worker to the request the first time they quote, so the customer's
            // recipient list and request counts stay accurate.
            recipientRepository.save(new RequestRecipient(request, worker));
        }
        if (quotationRepository.existsByRequestIdAndWorkerId(request.getId(), worker.getId())) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "You have already submitted a quotation for this request.");
        }
        validateDates(dto.availableDate(), dto.validUntil());

        Quotation quotation = new Quotation();
        quotation.setRequest(request);
        quotation.setWorker(worker);
        quotation.setAmount(dto.amount());
        quotation.setPricingType(dto.pricingType());
        quotation.setEstimatedHours(dto.estimatedHours() != null ? dto.estimatedHours() : request.getDurationHours());
        quotation.setEstimatedTotal(resolveEstimatedTotal(dto.amount(), dto.pricingType(),
                quotation.getEstimatedHours(), dto.estimatedTotal()));
        quotation.setAvailableDate(dto.availableDate());
        quotation.setAvailableTime(dto.availableTime());
        quotation.setNotes(trimToNull(dto.notes()));
        quotation.setValidUntil(dto.validUntil());
        quotation.setStatus(QuotationStatus.PENDING);
        quotationRepository.save(quotation);

        request.setStatus(RequestStatus.QUOTATIONS_RECEIVED);
        requestRepository.save(request);

        notificationService.notify(request.getCustomer(), "QUOTATION_RECEIVED", "New quotation received",
                worker.getUser().getFullName() + " quoted Rs." + quotation.getEstimatedTotal()
                        + " for \"" + request.getTitle() + "\".",
                "/customer/requests/" + request.getId());

        return DtoMapper.toQuotation(quotation);
    }

    @Transactional
    public QuotationResponse update(Long id, QuotationUpdateRequest dto) {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        Quotation quotation = quotationRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Quotation not found."));

        if (!quotation.getWorker().getId().equals(worker.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only edit your own quotation.");
        }
        if (quotation.getStatus() != QuotationStatus.PENDING) {
            throw new ApiException(HttpStatus.CONFLICT, "Only a pending quotation can be edited.");
        }
        RequestStatus requestStatus = quotation.getRequest().getStatus();
        if (requestStatus != RequestStatus.OPEN && requestStatus != RequestStatus.QUOTATIONS_RECEIVED) {
            throw new ApiException(HttpStatus.CONFLICT, "This request is closed for quotation changes.");
        }
        validateDates(dto.availableDate(), dto.validUntil());

        quotation.setAmount(dto.amount());
        quotation.setPricingType(dto.pricingType());
        quotation.setEstimatedHours(dto.estimatedHours() != null ? dto.estimatedHours() : quotation.getEstimatedHours());
        quotation.setEstimatedTotal(resolveEstimatedTotal(dto.amount(), dto.pricingType(),
                quotation.getEstimatedHours(), dto.estimatedTotal()));
        quotation.setAvailableDate(dto.availableDate());
        quotation.setAvailableTime(dto.availableTime());
        quotation.setNotes(trimToNull(dto.notes()));
        quotation.setValidUntil(dto.validUntil());
        quotationRepository.save(quotation);
        return DtoMapper.toQuotation(quotation);
    }

    @Transactional
    public QuotationResponse withdraw(Long id) {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        Quotation quotation = quotationRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Quotation not found."));

        if (!quotation.getWorker().getId().equals(worker.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only withdraw your own quotation.");
        }
        if (quotation.getStatus() != QuotationStatus.PENDING) {
            throw new ApiException(HttpStatus.CONFLICT, "Only a pending quotation can be withdrawn.");
        }
        quotation.setStatus(QuotationStatus.CLOSED);
        quotationRepository.save(quotation);

        notificationService.notify(quotation.getRequest().getCustomer(), "QUOTATION_WITHDRAWN",
                "Quotation withdrawn",
                worker.getUser().getFullName() + " withdrew the quotation for \""
                        + quotation.getRequest().getTitle() + "\".",
                "/customer/requests/" + quotation.getRequest().getId());

        return DtoMapper.toQuotation(quotation);
    }

    @Transactional(readOnly = true)
    public List<QuotationResponse> listForRequest(Long requestId) {
        ServiceRequest request = requestRepository.findById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service request not found."));
        User user = currentUserService.getCurrentUser();

        if (!request.getCustomer().getId().equals(user.getId()) && user.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Only the request owner can compare quotations.");
        }
        return quotationRepository.findByRequestIdOrderByAmountAsc(requestId).stream()
                .map(DtoMapper::toQuotation)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<QuotationResponse> myQuotations() {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        return quotationRepository.findByWorkerIdOrderByCreatedAtDesc(worker.getId()).stream()
                .map(DtoMapper::toQuotation)
                .toList();
    }

    @Transactional(readOnly = true)
    public QuotationResponse getById(Long id) {
        Quotation quotation = quotationRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Quotation not found."));
        User user = currentUserService.getCurrentUser();

        boolean isWorker = quotation.getWorker().getUser().getId().equals(user.getId());
        boolean isCustomer = quotation.getRequest().getCustomer().getId().equals(user.getId());
        if (!isWorker && !isCustomer && user.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You do not have access to this quotation.");
        }
        return DtoMapper.toQuotation(quotation);
    }

    /**
     * Accepts exactly one quotation, closes all competing quotations, and creates
     * the single booking for the request. The request row is locked to prevent
     * double acceptance from concurrent requests.
     */
    @Transactional
    public BookingResponse accept(Long quotationId) {
        Quotation quotation = quotationRepository.findByIdWithDetails(quotationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Quotation not found."));

        ServiceRequest request = requestRepository.findByIdForUpdate(quotation.getRequest().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service request not found."));

        User customer = currentUserService.getCurrentUser();
        if (!request.getCustomer().getId().equals(customer.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "You can only accept quotations for your own requests.");
        }
        if (request.getStatus() != RequestStatus.OPEN && request.getStatus() != RequestStatus.QUOTATIONS_RECEIVED) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "This request is no longer open for quotation selection.");
        }
        if (quotation.getStatus() != QuotationStatus.PENDING) {
            throw new ApiException(HttpStatus.CONFLICT, "This quotation is no longer available.");
        }
        if (quotation.getValidUntil() != null && quotation.getValidUntil().isBefore(LocalDate.now())) {
            quotation.setStatus(QuotationStatus.EXPIRED);
            quotationRepository.save(quotation);
            throw new ApiException(HttpStatus.BAD_REQUEST, "This quotation has expired.");
        }
        if (bookingRepository.existsByRequestId(request.getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "A booking already exists for this request.");
        }

        for (Quotation competing : quotationRepository
                .findByRequestIdAndStatus(request.getId(), QuotationStatus.PENDING)) {
            if (!competing.getId().equals(quotation.getId())) {
                competing.setStatus(QuotationStatus.CLOSED);
                quotationRepository.save(competing);
            }
        }

        quotation.setStatus(QuotationStatus.ACCEPTED);
        quotationRepository.save(quotation);

        request.setStatus(RequestStatus.QUOTATION_SELECTED);
        requestRepository.save(request);

        Booking booking = new Booking();
        booking.setRequest(request);
        booking.setQuotation(quotation);
        booking.setCustomer(customer);
        booking.setWorker(quotation.getWorker());
        booking.setScheduledDate(quotation.getAvailableDate() != null
                ? quotation.getAvailableDate()
                : (request.getPreferredDate() != null ? request.getPreferredDate() : LocalDate.now().plusDays(1)));
        booking.setScheduledTime(quotation.getAvailableTime() != null
                ? quotation.getAvailableTime()
                : (request.getPreferredTime() != null ? request.getPreferredTime() : LocalTime.of(9, 0)));
        booking.setAmount(quotation.getEstimatedTotal());
        booking.setNotes(quotation.getNotes());
        booking.setStatus(BookingStatus.AWAITING_WORKER_CONFIRMATION);
        bookingRepository.save(booking);

        notificationService.notify(quotation.getWorker().getUser(), "QUOTATION_ACCEPTED",
                "Quotation accepted - confirm the job",
                "Your quotation for \"" + request.getTitle() + "\" was accepted. Please confirm the booking.",
                "/worker/jobs");
        notificationService.notify(customer, "BOOKING_CREATED", "Booking requested",
                "You accepted the quotation from " + quotation.getWorker().getUser().getFullName()
                        + ". Waiting for worker confirmation.",
                "/customer/bookings");

        return DtoMapper.toBooking(booking, false);
    }

    @Transactional(readOnly = true)
    public List<QuotationResponse> allQuotations() {
        return quotationRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(DtoMapper::toQuotation)
                .toList();
    }

    private BigDecimal resolveEstimatedTotal(BigDecimal amount, PricingType pricingType,
                                             Integer hours, BigDecimal providedTotal) {
        if (providedTotal != null) {
            return providedTotal;
        }
        int effectiveHours = hours == null || hours < 1 ? 1 : hours;
        return switch (pricingType) {
            case FIXED -> amount;
            case HOURLY -> amount.multiply(BigDecimal.valueOf(effectiveHours));
            case DAILY -> amount.multiply(BigDecimal.valueOf(Math.max(1, (int) Math.ceil(effectiveHours / 8.0))));
        };
    }

    private void validateDates(LocalDate availableDate, LocalDate validUntil) {
        if (availableDate != null && availableDate.isBefore(LocalDate.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Available date cannot be in the past.");
        }
        if (validUntil != null && validUntil.isBefore(LocalDate.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Quotation validity cannot be in the past.");
        }
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
