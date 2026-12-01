package com.servicehub.controller;

import com.servicehub.dto.*;
import com.servicehub.service.WorkerService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/workers")
@RequiredArgsConstructor
@PreAuthorize("hasRole('WORKER')")
@Tag(name = "Worker account")
public class WorkerController {

    private final WorkerService workerService;

    @GetMapping("/profile")
    public WorkerDetailResponse profile() {
        return workerService.myProfile();
    }

    @PutMapping("/profile")
    public WorkerDetailResponse updateProfile(@Valid @RequestBody UpdateWorkerProfileRequest request) {
        return workerService.updateMyProfile(request);
    }

    @PutMapping("/availability")
    public WorkerDetailResponse updateAvailability(@Valid @RequestBody UpdateAvailabilityRequest request) {
        return workerService.updateAvailability(request);
    }

    @GetMapping("/service-areas")
    public List<ServiceAreaDto> serviceAreas() {
        return workerService.myServiceAreas();
    }

    @PostMapping("/service-areas")
    public ResponseEntity<List<ServiceAreaDto>> addServiceArea(@Valid @RequestBody ServiceAreaDto request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(workerService.addServiceArea(request));
    }

    @DeleteMapping("/service-areas/{areaId}")
    public List<ServiceAreaDto> removeServiceArea(@PathVariable Long areaId) {
        return workerService.removeServiceArea(areaId);
    }

    @DeleteMapping("/service-areas")
    public List<ServiceAreaDto> removeServiceAreaByLocation(
            @RequestParam String city,
            @RequestParam(defaultValue = "") String area,
            @RequestParam(defaultValue = "") String pincode) {
        return workerService.removeServiceAreaByLocation(city, area, pincode);
    }

    @GetMapping("/dashboard")
    public WorkerDashboardResponse dashboard() {
        return workerService.dashboard();
    }
}
