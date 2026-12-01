package com.servicehub.controller;

import com.servicehub.dto.BookingActionRequest;
import com.servicehub.dto.BookingResponse;
import com.servicehub.service.BookingService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
@Tag(name = "Bookings")
public class BookingController {

    private final BookingService bookingService;

    @GetMapping("/my")
    public List<BookingResponse> myBookings() {
        return bookingService.myBookings();
    }

    @GetMapping("/{id}")
    public BookingResponse get(@PathVariable Long id) {
        return bookingService.getById(id);
    }

    @PostMapping("/{id}/confirm")
    @PreAuthorize("hasRole('WORKER')")
    public BookingResponse confirm(@PathVariable Long id) {
        return bookingService.confirm(id);
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasRole('WORKER')")
    public BookingResponse reject(@PathVariable Long id,
                                  @RequestBody(required = false) BookingActionRequest body) {
        return bookingService.reject(id, body == null ? null : body.reason());
    }

    @PostMapping("/{id}/start")
    @PreAuthorize("hasRole('WORKER')")
    public BookingResponse start(@PathVariable Long id) {
        return bookingService.start(id);
    }

    @PostMapping("/{id}/complete")
    @PreAuthorize("hasRole('WORKER')")
    public BookingResponse complete(@PathVariable Long id) {
        return bookingService.complete(id);
    }

    @PostMapping("/{id}/cancel")
    public BookingResponse cancel(@PathVariable Long id,
                                  @RequestBody(required = false) BookingActionRequest body) {
        return bookingService.cancel(id, body == null ? null : body.reason());
    }
}
