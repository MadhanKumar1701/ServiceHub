package com.servicehub.controller;

import com.servicehub.dto.*;
import com.servicehub.service.RequestService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/requests")
@RequiredArgsConstructor
@Tag(name = "Service requests")
public class RequestController {

    private final RequestService requestService;

    @PostMapping
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<ServiceRequestResponse> create(
            @Valid @RequestBody ServiceRequestCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(requestService.create(request));
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<ServiceRequestResponse> myRequests() {
        return requestService.myRequests();
    }

    @GetMapping("/matching")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<MatchingWorkerResponse> matching(@RequestParam Long categoryId,
                                                 @RequestParam String city,
                                                 @RequestParam(defaultValue = "") String pincode) {
        return requestService.matchingPreview(categoryId, city, pincode);
    }

    @GetMapping("/inbox")
    @PreAuthorize("hasRole('WORKER')")
    public List<ServiceRequestResponse> inbox() {
        return requestService.workerInbox();
    }

    @GetMapping("/{id}")
    public ServiceRequestResponse get(@PathVariable Long id) {
        return requestService.getById(id);
    }

    @GetMapping("/{id}/recipients")
    @PreAuthorize("hasAnyRole('CUSTOMER','ADMIN')")
    public List<WorkerSummaryResponse> recipients(@PathVariable Long id) {
        return requestService.recipients(id);
    }

    @PutMapping("/{id}/cancel")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ServiceRequestResponse cancel(@PathVariable Long id) {
        return requestService.cancel(id);
    }
}
