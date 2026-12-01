package com.servicehub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ServiceAreaDto(
        @NotBlank @Size(max = 100) String city,
        @Size(max = 100) String area,
        @Pattern(regexp = "^$|^[0-9]{6}$", message = "PIN code must be exactly 6 digits") String pincode
) {
}
