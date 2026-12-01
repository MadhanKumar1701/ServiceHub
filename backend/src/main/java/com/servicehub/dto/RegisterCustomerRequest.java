package com.servicehub.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterCustomerRequest(
        @NotBlank @Size(max = 60) String firstName,
        @NotBlank @Size(max = 60) String lastName,
        @NotBlank @Email @Size(max = 150) String email,
        @NotBlank @Pattern(regexp = "^[0-9]{10}$", message = "Phone must be exactly 10 digits") String phone,
        @NotBlank @Size(min = 8, max = 64, message = "Password must be 8-64 characters") String password,
        @NotBlank String confirmPassword,
        @Size(max = 200) String addressLine,
        @Size(max = 100) String area,
        @Size(max = 100) String town,
        @NotBlank @Size(max = 100) String city,
        @NotBlank @Size(max = 100) String state,
        @NotBlank @Pattern(regexp = "^[0-9]{6}$", message = "PIN code must be exactly 6 digits") String pincode
) {
}
