package com.servicehub.dto;

public record CategoryResponse(
        Long id,
        String name,
        String description,
        String icon,
        boolean active
) {
}
