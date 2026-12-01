package com.servicehub.controller;

import com.servicehub.dto.BookingResponse;
import com.servicehub.dto.QuotationCreateRequest;
import com.servicehub.dto.QuotationResponse;
import com.servicehub.dto.QuotationUpdateRequest;
import com.servicehub.service.QuotationService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/quotations")
@RequiredArgsConstructor
@Tag(name = "Quotations")
public class QuotationController {

    private final QuotationService quotationService;

    @PostMapping
    @PreAuthorize("hasRole('WORKER')")
    public ResponseEntity<QuotationResponse> submit(@Valid @RequestBody QuotationCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(quotationService.submit(request));
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('WORKER')")
    public List<QuotationResponse> myQuotations() {
        return quotationService.myQuotations();
    }

    @GetMapping("/request/{requestId}")
    @PreAuthorize("hasAnyRole('CUSTOMER','ADMIN')")
    public List<QuotationResponse> forRequest(@PathVariable Long requestId) {
        return quotationService.listForRequest(requestId);
    }

    @GetMapping("/{id}")
    public QuotationResponse get(@PathVariable Long id) {
        return quotationService.getById(id);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('WORKER')")
    public QuotationResponse update(@PathVariable Long id,
                                    @Valid @RequestBody QuotationUpdateRequest request) {
        return quotationService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('WORKER')")
    public QuotationResponse withdraw(@PathVariable Long id) {
        return quotationService.withdraw(id);
    }

    @PostMapping("/{id}/accept")
    @PreAuthorize("hasRole('CUSTOMER')")
    public BookingResponse accept(@PathVariable Long id) {
        return quotationService.accept(id);
    }
}
