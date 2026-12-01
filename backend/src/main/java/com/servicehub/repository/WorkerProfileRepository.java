package com.servicehub.repository;

import com.servicehub.entity.WorkerProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface WorkerProfileRepository extends JpaRepository<WorkerProfile, Long> {

    Optional<WorkerProfile> findByUserId(Long userId);

    Optional<WorkerProfile> findByUserEmailIgnoreCase(String email);

    @Query("""
            SELECT DISTINCT w FROM WorkerProfile w
            JOIN FETCH w.user u
            JOIN FETCH w.primaryCategory c
            WHERE w.approved = true
              AND w.available = true
              AND u.active = true
              AND w.primaryCategory.id = :categoryId
              AND EXISTS (
                  SELECT 1 FROM WorkerServiceArea a
                  WHERE a.worker = w
                    AND (LOWER(TRIM(a.city)) = LOWER(TRIM(:city))
                         OR (:pincode <> '' AND a.pincode = :pincode))
              )
            ORDER BY w.averageRating DESC, w.experienceYears DESC
            """)
    List<WorkerProfile> findMatchingWorkers(@Param("categoryId") Long categoryId,
                                            @Param("city") String city,
                                            @Param("pincode") String pincode);

    @Query("""
            SELECT w FROM WorkerProfile w
            JOIN FETCH w.user u
            JOIN FETCH w.primaryCategory c
            WHERE w.approved = true AND w.available = true AND u.active = true
            ORDER BY w.averageRating DESC, w.totalReviews DESC, w.experienceYears DESC
            """)
    List<WorkerProfile> findFeatured();

    /** Available workers serving a customer's city or PIN code, across all categories. */
    @Query("""
            SELECT DISTINCT w FROM WorkerProfile w
            JOIN FETCH w.user u
            JOIN FETCH w.primaryCategory c
            WHERE w.approved = true
              AND w.available = true
              AND u.active = true
              AND EXISTS (SELECT 1 FROM WorkerServiceArea a
                          WHERE a.worker = w
                            AND (LOWER(TRIM(a.city)) = LOWER(TRIM(:city))
                                 OR (:pincode <> '' AND a.pincode = :pincode)))
            ORDER BY w.averageRating DESC, w.totalReviews DESC, w.experienceYears DESC
            """)
    List<WorkerProfile> findSuggestedForLocation(@Param("city") String city,
                                                 @Param("pincode") String pincode);

    @Query("""
            SELECT w FROM WorkerProfile w
            JOIN FETCH w.user u
            JOIN FETCH w.primaryCategory c
            WHERE w.approved = true
              AND w.available = true
              AND u.active = true
              AND (LOWER(:query) = ''
                   OR LOWER(u.firstName) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(u.lastName) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(w.occupation) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(c.name) LIKE LOWER(CONCAT('%', :query, '%')))
            ORDER BY w.averageRating DESC
            """)
    List<WorkerProfile> search(@Param("query") String query);

    @Query("""
            SELECT w FROM WorkerProfile w
            JOIN FETCH w.user u
            JOIN FETCH w.primaryCategory c
            ORDER BY w.createdAt DESC
            """)
    List<WorkerProfile> findAllWithDetails();

    long countByApprovedFalse();
}
