package com.servicehub.mapper;

import com.servicehub.dto.ReviewResponse;
import com.servicehub.dto.ServiceRequestResponse;
import com.servicehub.dto.WorkerDetailResponse;
import com.servicehub.dto.WorkerSummaryResponse;
import com.servicehub.entity.Booking;
import com.servicehub.entity.Quotation;
import com.servicehub.entity.Review;
import com.servicehub.entity.ServiceRequest;
import com.servicehub.entity.User;
import com.servicehub.entity.WorkerProfile;
import com.servicehub.enums.BookingStatus;
import com.servicehub.enums.QuotationStatus;
import com.servicehub.enums.Role;
import com.servicehub.support.TestFixtures;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class DtoMapperPrivacyTest {

    @Test
    @DisplayName("Public worker payloads carry no email or phone fields")
    void workerPayloadsHaveNoContactFields() {
        WorkerProfile profile = workerProfile();
        WorkerSummaryResponse summary = DtoMapper.toWorkerSummary(profile);
        WorkerDetailResponse detail = DtoMapper.toWorkerDetail(profile, List.of());

        assertFalse(recordHasComponent(WorkerSummaryResponse.class, "email"));
        assertFalse(recordHasComponent(WorkerSummaryResponse.class, "phone"));
        assertFalse(recordHasComponent(WorkerDetailResponse.class, "email"));
        assertFalse(recordHasComponent(WorkerDetailResponse.class, "phone"));
        assertNotNull(summary.fullName());
        assertNotNull(detail.fullName());
    }

    @Test
    @DisplayName("Request payload hides address, contact number and image from non-participants")
    void requestPrivateDetailsAreRestricted() {
        ServiceRequest request = TestFixtures.request(11L, customer(), TestFixtures.category(1L, "Cleaning"));
        request.setImageUrl("/uploads/u1/reference.png");

        ServiceRequestResponse ownerView = DtoMapper.toRequest(request, 2, 0, null, null, true);
        assertEquals("9876543210", ownerView.customerPhone());
        assertEquals("12, MG Road", ownerView.addressLine());
        assertEquals("/uploads/u1/reference.png", ownerView.imageUrl());

        ServiceRequestResponse workerView = DtoMapper.toRequest(request, 2, 0, null, null, false);
        assertNull(workerView.customerPhone());
        assertNull(workerView.addressLine());
        assertNull(workerView.area());
        assertNull(workerView.imageUrl());
        // The job location is still usable for matching and decisions.
        assertEquals("Hosur", workerView.city());
        assertEquals(request.getTitle(), workerView.title());
    }

    @Test
    @DisplayName("Reviews shown publicly shorten the customer name")
    void publicReviewMasksCustomerName() {
        User customer = customer();
        ServiceRequest request = TestFixtures.request(12L, customer, TestFixtures.category(1L, "Cleaning"));
        WorkerProfile worker = workerProfile();
        Quotation quotation = TestFixtures.quotation(21L, request, worker, QuotationStatus.ACCEPTED, "1200");
        Booking booking = TestFixtures.booking(22L, request, quotation, BookingStatus.COMPLETED);

        Review review = new Review();
        review.setId(31L);
        review.setBooking(booking);
        review.setCustomer(customer);
        review.setWorker(worker);
        review.setRating(5);
        review.setComment("Great work");

        ReviewResponse masked = DtoMapper.toReview(review, true);
        assertEquals("Madhan K.", masked.customerName());

        ReviewResponse full = DtoMapper.toReview(review, false);
        assertEquals("Madhan Kumar", full.customerName());
    }

    private User customer() {
        return TestFixtures.user(1L, "Madhan", "madhan@test.com", Role.CUSTOMER);
    }

    private WorkerProfile workerProfile() {
        User workerUser = TestFixtures.user(2L, "Shivam", "shivam@test.com", Role.WORKER);
        return TestFixtures.worker(3L, workerUser, TestFixtures.category(1L, "Cleaning"));
    }

    private boolean recordHasComponent(Class<? extends Record> type, String name) {
        for (var component : type.getRecordComponents()) {
            if (component.getName().equals(name)) {
                return true;
            }
        }
        return false;
    }
}
