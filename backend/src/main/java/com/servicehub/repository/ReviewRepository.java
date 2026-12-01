package com.servicehub.repository;

import com.servicehub.entity.Review;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    List<Review> findByWorkerIdOrderByCreatedAtDesc(Long workerId);

    List<Review> findByCustomerIdOrderByCreatedAtDesc(Long customerId);

    Optional<Review> findByBookingId(Long bookingId);

    boolean existsByBookingId(Long bookingId);

    List<Review> findAllByOrderByCreatedAtDesc();

    @Query("SELECT COALESCE(AVG(r.rating), 0) FROM Review r WHERE r.worker.id = :workerId")
    Double averageRatingForWorker(@Param("workerId") Long workerId);

    @Query("SELECT COALESCE(AVG(r.rating), 0) FROM Review r")
    Double averageAllRatings();

    long countByWorkerId(Long workerId);
}
