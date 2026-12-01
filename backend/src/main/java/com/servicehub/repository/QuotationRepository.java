package com.servicehub.repository;

import com.servicehub.entity.Quotation;
import com.servicehub.enums.QuotationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface QuotationRepository extends JpaRepository<Quotation, Long> {

    List<Quotation> findByRequestIdOrderByAmountAsc(Long requestId);

    List<Quotation> findByRequestIdAndStatus(Long requestId, QuotationStatus status);

    List<Quotation> findByWorkerIdOrderByCreatedAtDesc(Long workerId);

    Optional<Quotation> findByRequestIdAndWorkerId(Long requestId, Long workerId);

    boolean existsByRequestIdAndWorkerId(Long requestId, Long workerId);

    long countByRequestId(Long requestId);

    long countByWorkerIdAndStatus(Long workerId, QuotationStatus status);

    List<Quotation> findAllByOrderByCreatedAtDesc();

    @Query("""
            SELECT q FROM Quotation q
            JOIN FETCH q.request r
            JOIN FETCH q.worker w
            JOIN FETCH w.user
            WHERE q.id = :id
            """)
    Optional<Quotation> findByIdWithDetails(@Param("id") Long id);
}
