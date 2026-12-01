package com.servicehub.controller;

import com.servicehub.dto.ReviewCreateRequest;
import com.servicehub.dto.ReviewResponse;
import com.servicehub.service.ReviewService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reviews")
@RequiredArgsConstructor
@Tag(name = "Reviews")
public class ReviewController {

    private final ReviewService reviewService;

    @PostMapping
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<ReviewResponse> create(@Valid @RequestBody ReviewCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(reviewService.create(request));
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<ReviewResponse> myReviews() {
        return reviewService.myReviews();
    }

    @GetMapping("/worker")
    @PreAuthorize("hasRole('WORKER')")
    public List<ReviewResponse> received() {
        return reviewService.receivedReviews();
    }

    @GetMapping("/worker/{workerId}")
    public List<ReviewResponse> forWorker(@PathVariable Long workerId) {
        return reviewService.listForWorker(workerId);
    }
}
