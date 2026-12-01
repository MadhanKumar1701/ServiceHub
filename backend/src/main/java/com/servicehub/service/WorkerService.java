package com.servicehub.service;

import com.servicehub.dto.*;
import com.servicehub.entity.ServiceCategory;
import com.servicehub.entity.WorkerProfile;
import com.servicehub.entity.WorkerServiceArea;
import com.servicehub.enums.BookingStatus;
import com.servicehub.entity.Booking;
import com.servicehub.entity.Quotation;
import com.servicehub.entity.RequestRecipient;
import com.servicehub.enums.RequestStatus;
import com.servicehub.enums.QuotationStatus;
import com.servicehub.exception.ApiException;
import com.servicehub.mapper.DtoMapper;
import com.servicehub.repository.*;
import com.servicehub.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class WorkerService {

    private final WorkerProfileRepository workerProfileRepository;
    private final WorkerServiceAreaRepository areaRepository;
    private final ServiceCategoryRepository categoryRepository;
    private final RequestRecipientRepository recipientRepository;
    private final ServiceRequestRepository requestRepository;
    private final QuotationRepository quotationRepository;
    private final BookingRepository bookingRepository;
    private final CurrentUserService currentUserService;

    @Transactional(readOnly = true)
    public List<WorkerSummaryResponse> featuredWorkers() {
        return workerProfileRepository.findFeatured().stream()
                .limit(12)
                .map(DtoMapper::toWorkerSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<WorkerSummaryResponse> searchWorkers(String query) {
        String value = query == null ? "" : query.trim();
        List<WorkerProfile> workers = value.isEmpty()
                ? workerProfileRepository.findFeatured()
                : workerProfileRepository.search(value);
        return workers.stream().limit(50).map(DtoMapper::toWorkerSummary).toList();
    }

    /**
     * Automatic customer-facing suggestions. Prefers available professionals who serve the
     * customer's own city/PIN; falls back to featured workers when no location is known.
     */
    @Transactional(readOnly = true)
    public List<WorkerSummaryResponse> suggestedWorkers(String city, String pincode, int limit) {
        int size = Math.max(1, Math.min(limit, 12));
        String normalizedCity = city == null ? "" : city.trim();
        String normalizedPin = pincode == null ? "" : pincode.trim();
        List<WorkerProfile> workers = normalizedCity.isEmpty() && normalizedPin.isEmpty()
                ? workerProfileRepository.findFeatured()
                : workerProfileRepository.findSuggestedForLocation(normalizedCity, normalizedPin);
        return workers.stream().limit(size).map(DtoMapper::toWorkerSummary).toList();
    }

    @Transactional(readOnly = true)
    public WorkerDetailResponse publicWorker(Long workerProfileId) {
        WorkerProfile worker = workerProfileRepository.findById(workerProfileId)
                .filter(WorkerProfile::isApproved)
                .filter(candidate -> candidate.getUser().isActive())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Worker not found."));
        List<WorkerServiceArea> areas = areaRepository.findByWorkerIdOrderByCityAsc(worker.getId());
        return DtoMapper.toWorkerDetail(worker, areas);
    }

    @Transactional(readOnly = true)
    public WorkerDetailResponse myProfile() {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        return DtoMapper.toWorkerDetail(worker, areaRepository.findByWorkerIdOrderByCityAsc(worker.getId()));
    }

    @Transactional
    public WorkerDetailResponse updateMyProfile(UpdateWorkerProfileRequest request) {
        WorkerProfile worker = currentUserService.requireWorkerProfile();

        if (request.categoryId() != null) {
            ServiceCategory category = categoryRepository.findById(request.categoryId())
                    .filter(ServiceCategory::isActive)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Selected service category is not available."));
            worker.setPrimaryCategory(category);
        }
        worker.setOccupation(request.occupation().trim());
        worker.setSkills(trimToNull(request.skills()));
        worker.setExperienceYears(request.experienceYears());
        worker.setDescription(trimToNull(request.description()));
        worker.setHourlyRate(request.hourlyRate() == null ? BigDecimal.ZERO : request.hourlyRate());
        worker.setDailyRate(request.dailyRate() == null ? BigDecimal.ZERO : request.dailyRate());
        worker.setWorkingDays(trimToNull(request.workingDays()));
        worker.setLanguages(trimToNull(request.languages()));
        worker.setAvailableFrom(trimToNull(request.availableFrom()));
        worker.setAvailableTo(trimToNull(request.availableTo()));
        worker.setProfilePhotoUrl(trimToNull(request.profilePhotoUrl()));
        workerProfileRepository.save(worker);

        return DtoMapper.toWorkerDetail(worker, areaRepository.findByWorkerIdOrderByCityAsc(worker.getId()));
    }

    @Transactional
    public WorkerDetailResponse updateAvailability(UpdateAvailabilityRequest request) {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        worker.setAvailable(request.available());
        worker.setWorkingDays(trimToNull(request.workingDays()));
        worker.setAvailableFrom(trimToNull(request.availableFrom()));
        worker.setAvailableTo(trimToNull(request.availableTo()));
        workerProfileRepository.save(worker);
        return DtoMapper.toWorkerDetail(worker, areaRepository.findByWorkerIdOrderByCityAsc(worker.getId()));
    }

    @Transactional(readOnly = true)
    public List<ServiceAreaDto> myServiceAreas() {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        return areaRepository.findByWorkerIdOrderByCityAsc(worker.getId()).stream()
                .map(a -> new ServiceAreaDto(a.getCity(), a.getArea(), a.getPincode()))
                .toList();
    }

    @Transactional
    public List<ServiceAreaDto> addServiceArea(ServiceAreaDto dto) {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        String city = dto.city().trim();
        String area = dto.area() == null ? "" : dto.area().trim();
        String pincode = dto.pincode() == null ? "" : dto.pincode().trim();

        boolean duplicate = areaRepository
                .existsByWorkerIdAndCityIgnoreCaseAndAreaIgnoreCaseAndPincode(worker.getId(), city, area, pincode);
        if (duplicate) {
            throw new ApiException(HttpStatus.CONFLICT, "This service area is already added.");
        }
        areaRepository.save(new WorkerServiceArea(worker, city, area, pincode));
        return myServiceAreas();
    }

    @Transactional
    public List<ServiceAreaDto> removeServiceArea(Long areaId) {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        WorkerServiceArea area = areaRepository.findById(areaId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service area not found."));
        if (!area.getWorker().getId().equals(worker.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only remove your own service areas.");
        }
        if (areaRepository.findByWorkerIdOrderByCityAsc(worker.getId()).size() <= 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Keep at least one service area.");
        }
        areaRepository.delete(area);
        return myServiceAreas();
    }

    /**
     * Removes a service area by its location values. Used by the dashboard editor, which works
     * with city/area/PIN rather than internal row ids.
     */
    @Transactional
    public List<ServiceAreaDto> removeServiceAreaByLocation(String city, String area, String pincode) {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        if (city == null || city.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "City is required.");
        }
        if (areaRepository.findByWorkerIdOrderByCityAsc(worker.getId()).size() <= 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Keep at least one service area.");
        }
        String locality = area == null ? "" : area.trim();
        String pin = pincode == null ? "" : pincode.trim();
        WorkerServiceArea match = areaRepository
                .findFirstByWorkerIdAndCityIgnoreCaseAndAreaIgnoreCaseAndPincode(
                        worker.getId(), city.trim(), locality, pin)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service area not found."));
        areaRepository.delete(match);
        return areaRepository.findByWorkerIdOrderByCityAsc(worker.getId()).stream()
                .map(a -> new ServiceAreaDto(a.getCity(), a.getArea(), a.getPincode()))
                .toList();
    }

    /**
     * Core matching rule: same active category, approved + available worker,
     * active account, and a service area in the request city (or matching PIN).
     */
    public List<WorkerProfile> findMatchingProfiles(Long categoryId, String city, String pincode) {
        if (city == null || city.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "City is required to find matching workers.");
        }
        String normalizedPin = pincode == null ? "" : pincode.trim();
        return workerProfileRepository.findMatchingWorkers(categoryId, city.trim(), normalizedPin);
    }

    @Transactional(readOnly = true)
    public List<MatchingWorkerResponse> matchingWorkers(Long categoryId, String city, String pincode) {
        categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Category not found."));
        return findMatchingProfiles(categoryId, city, pincode).stream()
                .map(DtoMapper::toMatchingWorker)
                .toList();
    }

    @Transactional(readOnly = true)
    public WorkerDashboardResponse dashboard() {
        WorkerProfile worker = currentUserService.requireWorkerProfile();

        long newRequests = !worker.isApproved() ? 0 : requestRepository.findOpenMatchingForWorker(
                worker.getId(), worker.getPrimaryCategory().getId(), RequestStatus.OPEN,
                RequestStatus.QUOTATIONS_RECEIVED, com.servicehub.enums.DistributionMode.ALL_MATCHING).size();

        List<Quotation> quotations = quotationRepository.findByWorkerIdOrderByCreatedAtDesc(worker.getId());
        long sent = quotations.size();
        long accepted = quotations.stream().filter(q -> q.getStatus() == QuotationStatus.ACCEPTED).count();

        long awaiting = bookingRepository.countByWorkerIdAndStatus(worker.getId(),
                BookingStatus.AWAITING_WORKER_CONFIRMATION);
        long confirmed = bookingRepository.countByWorkerIdAndStatus(worker.getId(),
                BookingStatus.CONFIRMED);
        long inProgress = bookingRepository.countByWorkerIdAndStatus(worker.getId(),
                BookingStatus.IN_PROGRESS);
        long completed = bookingRepository.countByWorkerIdAndStatus(worker.getId(),
                BookingStatus.COMPLETED);
        BigDecimal earnings = bookingRepository.sumAmountByWorker(worker.getId(), BookingStatus.COMPLETED);

        return new WorkerDashboardResponse(newRequests, sent, accepted, awaiting, confirmed,
                inProgress, completed, earnings, worker.getAverageRating(), worker.getTotalReviews());
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
