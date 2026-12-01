package com.servicehub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
        @NotBlank @Size(max = 80) String name,
        @Size(max = 300) String description,
        @Size(max = 60) String icon,
        boolean active
) {
}
