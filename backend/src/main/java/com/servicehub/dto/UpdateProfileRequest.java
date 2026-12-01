package com.servicehub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank @Size(max = 60) String firstName,
        @NotBlank @Size(max = 60) String lastName,
        @NotBlank @Pattern(regexp = "^[0-9]{10}$", message = "Phone must be exactly 10 digits") String phone,
        @Size(max = 200) String addressLine,
        @Size(max = 100) String area,
        @Size(max = 100) String town,
        @NotBlank @Size(max = 100) String city,
        @NotBlank @Size(max = 100) String state,
        @NotBlank @Pattern(regexp = "^[0-9]{6}$", message = "PIN code must be exactly 6 digits") String pincode
) {
}
