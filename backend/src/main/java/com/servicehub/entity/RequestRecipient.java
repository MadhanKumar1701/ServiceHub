package com.servicehub.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * Join table: which workers received a service request.
 * The unique constraint guarantees no duplicate recipients.
 */
@Entity
@Table(name = "request_recipients",
        uniqueConstraints = @UniqueConstraint(name = "uk_request_recipient",
                columnNames = {"request_id", "worker_id"}),
        indexes = @Index(name = "idx_recipient_worker", columnList = "worker_id"))
@Getter
@Setter
@NoArgsConstructor
public class RequestRecipient {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "request_id", nullable = false)
    private ServiceRequest request;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "worker_id", nullable = false)
    private WorkerProfile worker;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    public RequestRecipient(ServiceRequest request, WorkerProfile worker) {
        this.request = request;
        this.worker = worker;
    }
}
