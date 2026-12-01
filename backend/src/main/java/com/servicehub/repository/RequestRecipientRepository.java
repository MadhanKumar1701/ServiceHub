package com.servicehub.repository;

import com.servicehub.entity.RequestRecipient;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface RequestRecipientRepository extends JpaRepository<RequestRecipient, Long> {

    List<RequestRecipient> findByRequestId(Long requestId);

    boolean existsByRequestIdAndWorkerId(Long requestId, Long workerId);

    long countByRequestId(Long requestId);

    @Query("""
            SELECT r FROM RequestRecipient r
            JOIN FETCH r.request req
            JOIN FETCH req.customer
            JOIN FETCH req.category
            WHERE r.worker.id = :workerId
            ORDER BY req.createdAt DESC
            """)
    List<RequestRecipient> findInboxForWorker(@Param("workerId") Long workerId);
}
