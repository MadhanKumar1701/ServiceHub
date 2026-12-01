package com.servicehub.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Service category (Cleaning, Electrical, ...). Managed by admins.
 */
@Entity
@Table(name = "service_categories")
@Getter
@Setter
@NoArgsConstructor
public class ServiceCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 80)
    private String name;

    @Column(length = 300)
    private String description;

    /** Bootstrap icon class shown on the landing page, e.g. "bi-brush". */
    @Column(length = 60)
    private String icon;

    @Column(nullable = false)
    private boolean active = true;

    public ServiceCategory(String name, String description, String icon) {
        this.name = name;
        this.description = description;
        this.icon = icon;
    }
}
