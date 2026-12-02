package com.servicehub.repository;

import com.servicehub.entity.ServiceRequest;
import com.servicehub.enums.DistributionMode;
import com.servicehub.enums.RequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ServiceRequestRepository extends JpaRepository<ServiceRequest, Long> {

    List<ServiceRequest> findByCustomerIdOrderByCreatedAtDesc(Long customerId);

    List<ServiceRequest> findAllByOrderByCreatedAtDesc();

    long countByStatus(RequestStatus status);

    long countByCustomerId(Long customerId);

    List<ServiceRequest> findTop5ByOrderByCreatedAtDesc();

    /**
     * Row lock used while accepting a quotation so two clients cannot create two bookings.
     * Written as native SQL because Hibernate's JPQL pessimistic lock emits MySQL 8's
     * {@code FOR UPDATE OF alias}, which TiDB parses as a table name; plain
     * {@code FOR UPDATE} works on both MySQL 8 and TiDB.
     */
    @Query(value = "SELECT * FROM service_requests WHERE id = :id FOR UPDATE", nativeQuery = true)
    Optional<ServiceRequest> findByIdForUpdate(@Param("id") Long id);

    /** Used by the private request-image endpoint to resolve ownership from the URL. */
    Optional<ServiceRequest> findFirstByImageUrl(String imageUrl);

    /**
     * Open requests a worker is eligible for right now: same category, a matching service
     * area, and either distributed to all matching workers or explicitly sent to this worker.
     * This deliberately does not rely only on the recipient rows created at posting time, so a
     * worker who registered or became available later still sees matching open work.
     */
    @Query("""
            SELECT DISTINCT r FROM ServiceRequest r
            JOIN FETCH r.customer
            JOIN FETCH r.category
            WHERE r.status IN (:openStatus, :quotedStatus)
              AND r.category.id = :categoryId
              AND (r.distributionMode = :allMatching
                   OR EXISTS (SELECT 1 FROM RequestRecipient rr
                              WHERE rr.request = r AND rr.worker.id = :workerId))
              AND EXISTS (SELECT 1 FROM WorkerServiceArea a
                          WHERE a.worker.id = :workerId
                            AND (LOWER(TRIM(a.city)) = LOWER(TRIM(r.city))
                                 OR (r.pincode IS NOT NULL AND r.pincode <> ''
                                     AND a.pincode = r.pincode)))
            ORDER BY r.createdAt DESC
            """)
    List<ServiceRequest> findOpenMatchingForWorker(@Param("workerId") Long workerId,
                                                   @Param("categoryId") Long categoryId,
                                                   @Param("openStatus") RequestStatus openStatus,
                                                   @Param("quotedStatus") RequestStatus quotedStatus,
                                                   @Param("allMatching") DistributionMode allMatching);
}
