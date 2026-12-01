package com.servicehub.service;

import com.servicehub.dto.ReviewCreateRequest;
import com.servicehub.dto.ReviewResponse;
import com.servicehub.entity.*;
import com.servicehub.enums.BookingStatus;
import com.servicehub.exception.ApiException;
import com.servicehub.mapper.DtoMapper;
import com.servicehub.repository.BookingRepository;
import com.servicehub.repository.ReviewRepository;
import com.servicehub.repository.WorkerProfileRepository;
import com.servicehub.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final BookingRepository bookingRepository;
    private final WorkerProfileRepository workerProfileRepository;
    private final CurrentUserService currentUserService;
    private final NotificationService notificationService;

    @Transactional
    public ReviewResponse create(ReviewCreateRequest dto) {
        User customer = currentUserService.getCurrentUser();
        Booking booking = bookingRepository.findById(dto.bookingId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found."));

        if (!booking.getCustomer().getId().equals(customer.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Only the customer of this booking can leave a review.");
        }
        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "You can only review a completed booking.");
        }
        if (reviewRepository.existsByBookingId(booking.getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "You have already reviewed this booking.");
        }

        Review review = new Review();
        review.setBooking(booking);
        review.setCustomer(customer);
        review.setWorker(booking.getWorker());
        review.setRating(dto.rating());
        review.setComment(dto.comment() == null ? null : dto.comment().trim());
        reviewRepository.save(review);

        recalculateWorkerRating(booking.getWorker());

        notificationService.notify(booking.getWorker().getUser(), "REVIEW_RECEIVED", "New review",
                customer.getFullName() + " rated you " + dto.rating() + "/5 for \""
                        + booking.getRequest().getTitle() + "\".",
                "/worker/reviews");

        return DtoMapper.toReview(review, false);
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> listForWorker(Long workerId) {
        WorkerProfile worker = workerProfileRepository.findById(workerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Worker not found."));
        // Public: show only a shortened customer name on the worker profile.
        return reviewRepository.findByWorkerIdOrderByCreatedAtDesc(worker.getId()).stream()
                .map(review -> DtoMapper.toReview(review, true)).toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> myReviews() {
        User user = currentUserService.getCurrentUser();
        return reviewRepository.findByCustomerIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(review -> DtoMapper.toReview(review, false)).toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> receivedReviews() {
        WorkerProfile worker = currentUserService.requireWorkerProfile();
        // Workers see reviewers without the customer's full identity.
        return reviewRepository.findByWorkerIdOrderByCreatedAtDesc(worker.getId()).stream()
                .map(review -> DtoMapper.toReview(review, true)).toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> allReviews() {
        return reviewRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(review -> DtoMapper.toReview(review, false)).toList();
    }

    private void recalculateWorkerRating(WorkerProfile worker) {
        Double average = reviewRepository.averageRatingForWorker(worker.getId());
        long count = reviewRepository.countByWorkerId(worker.getId());
        worker.setAverageRating(BigDecimal.valueOf(average == null ? 0.0 : average)
                .setScale(2, RoundingMode.HALF_UP));
        worker.setTotalReviews((int) count);
        workerProfileRepository.save(worker);
    }
}
