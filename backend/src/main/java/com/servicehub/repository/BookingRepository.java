package com.servicehub.repository;

import com.servicehub.entity.Booking;
import com.servicehub.enums.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    List<Booking> findByCustomerIdOrderByCreatedAtDesc(Long customerId);

    List<Booking> findByWorkerIdOrderByCreatedAtDesc(Long workerId);

    Optional<Booking> findByRequestId(Long requestId);

    Optional<Booking> findByQuotationId(Long quotationId);

    boolean existsByRequestId(Long requestId);

    List<Booking> findAllByOrderByCreatedAtDesc();

    long countByStatus(BookingStatus status);

    long countByWorkerIdAndStatus(Long workerId, BookingStatus status);

    @Query("SELECT COALESCE(SUM(b.amount), 0) FROM Booking b WHERE b.worker.id = :workerId AND b.status = :status")
    BigDecimal sumAmountByWorker(@Param("workerId") Long workerId, @Param("status") BookingStatus status);

    @Query("SELECT COALESCE(SUM(b.amount), 0) FROM Booking b WHERE b.status = :status")
    BigDecimal sumAmountByStatus(@Param("status") BookingStatus status);
}
