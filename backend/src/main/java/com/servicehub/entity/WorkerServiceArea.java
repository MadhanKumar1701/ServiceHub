package com.servicehub.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One serviceable location of a worker. A worker can serve many
 * cities / areas / PIN codes.
 */
@Entity
@Table(name = "worker_service_areas",
        uniqueConstraints = @UniqueConstraint(name = "uk_worker_service_area",
                columnNames = {"worker_id", "city", "area", "pincode"}),
        indexes = @Index(name = "idx_service_area_city", columnList = "city"))
@Getter
@Setter
@NoArgsConstructor
public class WorkerServiceArea {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "worker_id", nullable = false)
    private WorkerProfile worker;

    @Column(nullable = false, length = 100)
    private String city;

    @Column(nullable = false, length = 100)
    private String area = "";

    @Column(nullable = false, length = 10)
    private String pincode = "";

    public WorkerServiceArea(WorkerProfile worker, String city, String area, String pincode) {
        this.worker = worker;
        this.city = city;
        this.area = area == null ? "" : area.trim();
        this.pincode = pincode == null ? "" : pincode.trim();
    }
}
