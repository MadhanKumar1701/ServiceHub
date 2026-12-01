package com.servicehub.controller;

import com.servicehub.dto.*;
import com.servicehub.service.AdminService;
import com.servicehub.service.CategoryService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin")
public class AdminController {

    private final AdminService adminService;
    private final CategoryService categoryService;

    @GetMapping("/dashboard")
    public AdminDashboardResponse dashboard() {
        return adminService.dashboard();
    }

    @GetMapping("/customers")
    public List<UserResponse> customers() {
        return adminService.customers();
    }

    @GetMapping("/users")
    public List<UserResponse> users() {
        return adminService.allUsers();
    }

    @GetMapping("/workers")
    public List<WorkerSummaryResponse> workers() {
        return adminService.workers();
    }

    @PutMapping("/workers/{id}/approval")
    public WorkerSummaryResponse setWorkerApproval(@PathVariable Long id,
                                                   @RequestParam boolean approved) {
        return adminService.setWorkerApproval(id, approved);
    }

    @GetMapping("/categories")
    public List<CategoryResponse> categories() {
        return categoryService.listAll();
    }

    @PostMapping("/categories")
    public ResponseEntity<CategoryResponse> createCategory(@Valid @RequestBody CategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(categoryService.create(request));
    }

    @PutMapping("/categories/{id}")
    public CategoryResponse updateCategory(@PathVariable Long id,
                                           @Valid @RequestBody CategoryRequest request) {
        return categoryService.update(id, request);
    }

    @GetMapping("/requests")
    public List<ServiceRequestResponse> requests() {
        return adminService.requests();
    }

    @GetMapping("/quotations")
    public List<QuotationResponse> quotations() {
        return adminService.quotations();
    }

    @GetMapping("/bookings")
    public List<BookingResponse> bookings() {
        return adminService.bookings();
    }

    @GetMapping("/reviews")
    public List<ReviewResponse> reviews() {
        return adminService.reviews();
    }
}
