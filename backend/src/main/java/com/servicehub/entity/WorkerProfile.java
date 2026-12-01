package com.servicehub.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Worker-specific data: occupation, rates, availability and rating summary.
 * Serviceable locations are stored in {@link WorkerServiceArea}.
 */
@Entity
@Table(name = "worker_profiles",
        indexes = @Index(name = "idx_worker_category", columnList = "category_id"))
@Getter
@Setter
@NoArgsConstructor
public class WorkerProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private ServiceCategory primaryCategory;

    @Column(nullable = false, length = 100)
    private String occupation;

    @Column(length = 1000)
    private String skills;

    @Column(nullable = false)
    private Integer experienceYears = 0;

    @Column(length = 2000)
    private String description;

    @Column(precision = 10, scale = 2)
    private BigDecimal hourlyRate;

    @Column(precision = 10, scale = 2)
    private BigDecimal dailyRate;

    /** Comma separated working days, e.g. "Mon,Tue,Wed". */
    @Column(length = 100)
    private String workingDays;

    /** Comma separated languages, e.g. "Tamil,English". */
    @Column(length = 100)
    private String languages;

    @Column(length = 20)
    private String availableFrom;

    @Column(length = 20)
    private String availableTo;

    @Column(nullable = false)
    private boolean available = true;

    @Column(nullable = false)
    private boolean approved = true;

    @Column(length = 500)
    private String profilePhotoUrl;

    @Column(nullable = false, precision = 3, scale = 2)
    private BigDecimal averageRating = BigDecimal.ZERO;

    @Column(nullable = false)
    private int totalReviews = 0;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
