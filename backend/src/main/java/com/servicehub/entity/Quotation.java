package com.servicehub.entity;

import com.servicehub.enums.PricingType;
import com.servicehub.enums.QuotationStatus;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/**
 * A price offer from a worker for one service request.
 * A worker can submit only one quotation per request.
 */
@Entity
@Table(name = "quotations",
        uniqueConstraints = @UniqueConstraint(name = "uk_quotation_request_worker",
                columnNames = {"request_id", "worker_id"}),
        indexes = {
                @Index(name = "idx_quotation_request", columnList = "request_id"),
                @Index(name = "idx_quotation_worker", columnList = "worker_id")
        })
@Getter
@Setter
@NoArgsConstructor
public class Quotation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "request_id", nullable = false,
            foreignKey = @ForeignKey(name = "fk_quotation_request"))
    private ServiceRequest request;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "worker_id", nullable = false,
            foreignKey = @ForeignKey(name = "fk_quotation_worker"))
    private WorkerProfile worker;

    /** Base quoted amount (per hour / per day / total depending on pricingType). */
    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PricingType pricingType = PricingType.FIXED;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal estimatedTotal;

    private Integer estimatedHours;

    private LocalDate availableDate;

    private LocalTime availableTime;

    @Column(length = 1000)
    private String notes;

    private LocalDate validUntil;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private QuotationStatus status = QuotationStatus.PENDING;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
