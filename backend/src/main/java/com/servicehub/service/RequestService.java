package com.servicehub.service;

import com.servicehub.dto.*;
import com.servicehub.entity.*;
import com.servicehub.enums.DistributionMode;
import com.servicehub.enums.QuotationStatus;
import com.servicehub.enums.RequestStatus;
import com.servicehub.enums.Role;
import com.servicehub.enums.Urgency;
import com.servicehub.exception.ApiException;
import com.servicehub.mapper.DtoMapper;
import com.servicehub.repository.*;
import com.servicehub.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class RequestService {

    private final ServiceRequestRepository requestRepository;
    private final ServiceCategoryRepository categoryRepository;
    private final WorkerProfileRepository workerProfileRepository;
    private final RequestRecipientRepository recipientRepository;
    private final QuotationRepository quotationRepository;
    private final NotificationService notificationService;
    private final WorkerService workerService;
    private final CurrentUserService currentUserService;

    @Transactional
    public ServiceRequestResponse create(ServiceRequestCreateRequest dto) {
        User customer = currentUserService.getCurrentUser();
        if (customer.getRole() != Role.CUSTOMER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only customers can create service requests.");
        }

        ServiceCategory category = categoryRepository.findById(dto.categoryId())
                .filter(ServiceCategory::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Selected service category is not available."));

        List<WorkerProfile> matching = workerService.findMatchingProfiles(
                category.getId(), dto.city(), dto.pincode());

        DistributionMode mode = dto.distributionMode() == null
                ? DistributionMode.ALL_MATCHING : dto.distributionMode();
        List<WorkerProfile> recipients = selectRecipients(mode, dto.selectedWorkerIds(), matching);

        ServiceRequest request = new ServiceRequest();
        request.setCustomer(customer);
        request.setCategory(category);
        request.setTitle(dto.title().trim());
        request.setDescription(dto.description().trim());
        request.setAddressLine(dto.addressLine().trim());
        request.setArea(trimToNull(dto.area()));
        request.setCity(dto.city().trim());
        request.setPincode(trimToNull(dto.pincode()));
        request.setPreferredDate(dto.preferredDate());
        request.setPreferredTime(dto.preferredTime());
        request.setDurationHours(dto.durationHours());
        request.setBudget(dto.budget());
        request.setUrgency(dto.urgency() == null ? Urgency.NORMAL : dto.urgency());
        request.setImageUrl(trimToNull(dto.imageUrl()));
        request.setDistributionMode(mode);
        request.setStatus(RequestStatus.OPEN);
        requestRepository.save(request);

        for (WorkerProfile worker : recipients) {
            recipientRepository.save(new RequestRecipient(request, worker));
            notificationService.notify(worker.getUser(), "REQUEST_RECEIVED", "New service request",
                    category.getName() + " request in " + request.getCity() + ": " + request.getTitle(),
                    "/worker/requests/" + request.getId());
        }
        notificationService.notify(customer, "REQUEST_CREATED", "Request created",
                "Your request \"" + request.getTitle() + "\" was sent to " + recipients.size() + " matching worker(s).",
                "/customer/requests/" + request.getId());

        return toResponse(request, customer);
    }

    private List<WorkerProfile> selectRecipients(DistributionMode mode, List<Long> selectedIds,
                                                  List<WorkerProfile> matching) {
        if (mode == DistributionMode.ALL_MATCHING) {
            return matching;
        }
        if (selectedIds == null || selectedIds.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Select at least one worker to send this request to.");
        }

        Map<Long, WorkerProfile> eligible = new LinkedHashMap<>();
        matching.forEach(w -> eligible.put(w.getId(), w));

        List<WorkerProfile> chosen = new ArrayList<>();
        Set<Long> seen = new HashSet<>();
        for (Long workerId : selectedIds) {
            if (workerId == null || !seen.add(workerId)) {
                continue;
            }
            WorkerProfile worker = eligible.get(workerId);
            if (worker == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "One or more selected workers are not eligible for this request.");
            }
            chosen.add(worker);
        }
        if (chosen.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Select at least one eligible worker.");
        }
        return chosen;
    }

    @Transactional(readOnly = true)
    public List<ServiceRequestResponse> myRequests() {
        User customer = currentUserService.getCurrentUser();
        if (customer.getRole() != Role.CUSTOMER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only customers have customer requests.");
        }
        return requestRepository.findByCustomerIdOrderByCreatedAtDesc(customer.getId()).stream()
                .map(r -> toResponse(r, customer))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MatchingWorkerResponse> matchingPreview(Long categoryId, String city, String pincode) {
        return workerService.matchingWorkers(categoryId, city, pincode);
    }

    @Transactional(readOnly = true)
    public ServiceRequestResponse getById(Long id) {
        ServiceRequest request = requestRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service request not found."));
        User user = currentUserService.getCurrentUser();
        assertCanView(request, user);
        return toResponse(request, user);
    }

    @Transactional(readOnly = true)
    public List<WorkerSummaryResponse> recipients(Long requestId) {
        ServiceRequest request = requestRepository.findById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service request not found."));
        User user = currentUserService.getCurrentUser();
        if (!request.getCustomer().getId().equals(user.getId()) && user.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You cannot view the recipients of this request.");
        }
        return recipientRepository.findByRequestId(requestId).stream()
                .map(r -> DtoMapper.toWorkerSummary(r.getWorker()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ServiceRequestResponse> workerInbox() {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        User user = currentUserService.getCurrentUser();

        // An unapproved worker is not part of the marketplace yet: no inbox,
        // no request details, and no matching notifications.
        if (!worker.isApproved() || !user.isActive()) {
            return List.of();
        }

        Map<Long, ServiceRequest> inbox = new LinkedHashMap<>();
        recipientRepository.findInboxForWorker(worker.getId())
                .forEach(recipient -> inbox.put(recipient.getRequest().getId(), recipient.getRequest()));

        // Open work is matched live as well, so workers who registered, became available, or
        // added a service area after the request was posted still receive it.
        requestRepository.findOpenMatchingForWorker(worker.getId(), worker.getPrimaryCategory().getId(),
                        RequestStatus.OPEN, RequestStatus.QUOTATIONS_RECEIVED, DistributionMode.ALL_MATCHING)
                .forEach(request -> inbox.putIfAbsent(request.getId(), request));

        List<ServiceRequest> requests = new ArrayList<>(inbox.values());
        requests.sort(Comparator.comparing(ServiceRequest::getCreatedAt,
                Comparator.nullsLast(Comparator.reverseOrder())));
        return requests.stream()
                .map(r -> toResponse(r, user))
                .toList();
    }

    @Transactional
    public ServiceRequestResponse cancel(Long requestId) {
        User customer = currentUserService.getCurrentUser();
        ServiceRequest request = requestRepository.findById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service request not found."));

        if (!request.getCustomer().getId().equals(customer.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only cancel your own requests.");
        }
        if (request.getStatus() != RequestStatus.OPEN
                && request.getStatus() != RequestStatus.QUOTATIONS_RECEIVED) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "This request can no longer be cancelled in its current status.");
        }

        request.setStatus(RequestStatus.CANCELLED);
        requestRepository.save(request);

        for (Quotation quotation : quotationRepository.findByRequestIdAndStatus(requestId, QuotationStatus.PENDING)) {
            quotation.setStatus(QuotationStatus.CLOSED);
            quotationRepository.save(quotation);
            notificationService.notify(quotation.getWorker().getUser(), "REQUEST_CANCELLED",
                    "Request cancelled",
                    "The customer cancelled the request \"" + request.getTitle() + "\".",
                    "/worker/requests/" + request.getId());
        }
        notificationService.notify(customer, "REQUEST_CANCELLED", "Request cancelled",
                "You cancelled the request \"" + request.getTitle() + "\".",
                "/customer/requests/" + request.getId());

        return toResponse(request, customer);
    }

    @Transactional(readOnly = true)
    public List<ServiceRequestResponse> allRequests() {
        User admin = currentUserService.getCurrentUser();
        return requestRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(r -> toResponse(r, admin))
                .toList();
    }

    private void assertCanView(ServiceRequest request, User user) {
        if (request.getCustomer().getId().equals(user.getId()) || user.getRole() == Role.ADMIN) {
            return;
        }
        if (user.getRole() == Role.WORKER) {
            WorkerProfile worker = workerProfileRepository.findByUserId(user.getId()).orElse(null);
            if (worker != null && recipientRepository.existsByRequestIdAndWorkerId(request.getId(), worker.getId())) {
                return;
            }
            boolean openForLiveMatching = (request.getStatus() == RequestStatus.OPEN
                    || request.getStatus() == RequestStatus.QUOTATIONS_RECEIVED)
                    && request.getDistributionMode() == DistributionMode.ALL_MATCHING;
            if (worker != null && openForLiveMatching
                    && workerService.findMatchingProfiles(request.getCategory().getId(),
                            request.getCity(), request.getPincode()).stream()
                    .anyMatch(candidate -> candidate.getId().equals(worker.getId()))) {
                return;
            }
        }
        throw new ApiException(HttpStatus.FORBIDDEN, "You do not have access to this request.");
    }

    private ServiceRequestResponse toResponse(ServiceRequest request, User currentUser) {
        long recipientCount = recipientRepository.countByRequestId(request.getId());
        long quotationCount = quotationRepository.countByRequestId(request.getId());
        Long myQuotationId = null;
        String myQuotationStatus = null;

        if (currentUser != null && currentUser.getRole() == Role.WORKER) {
            WorkerProfile worker = workerProfileRepository.findByUserId(currentUser.getId()).orElse(null);
            if (worker != null) {
                Quotation quotation = quotationRepository
                        .findByRequestIdAndWorkerId(request.getId(), worker.getId()).orElse(null);
                if (quotation != null) {
                    myQuotationId = quotation.getId();
                    myQuotationStatus = quotation.getStatus().name();
                }
            }
        }
        return DtoMapper.toRequest(request, recipientCount, quotationCount, myQuotationId, myQuotationStatus,
                includePrivateDetails(request, currentUser));
    }

    /**
     * Full address, contact number and reference image are only for the request
     * owner and platform admins. Workers see the job, never the customer's
     * private details, until a booking makes them a confirmed participant.
     */
    private boolean includePrivateDetails(ServiceRequest request, User currentUser) {
        if (currentUser == null) {
            return false;
        }
        return request.getCustomer().getId().equals(currentUser.getId())
                || currentUser.getRole() == Role.ADMIN;
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
