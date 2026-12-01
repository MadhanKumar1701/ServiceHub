package com.servicehub.dto;

import com.servicehub.enums.DistributionMode;
import com.servicehub.enums.Urgency;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public record ServiceRequestCreateRequest(
        @NotNull(message = "Service category is required") Long categoryId,
        @NotBlank(message = "Title is required") @Size(max = 150) String title,
        @NotBlank(message = "Description is required") @Size(min = 10, max = 2000) String description,
        @NotBlank(message = "Address is required") @Size(max = 200) String addressLine,
        @Size(max = 100) String area,
        @NotBlank(message = "City is required") @Size(max = 100) String city,
        @Pattern(regexp = "^$|^[0-9]{6}$", message = "PIN code must be exactly 6 digits") String pincode,
        @NotNull(message = "Preferred date is required") @FutureOrPresent(message = "Preferred date cannot be in the past") LocalDate preferredDate,
        @NotNull(message = "Preferred time is required") LocalTime preferredTime,
        @NotNull @Min(1) @Max(24) Integer durationHours,
        @DecimalMin(value = "0.0", message = "Budget cannot be negative") BigDecimal budget,
        Urgency urgency,
        @Size(max = 500) String imageUrl,
        DistributionMode distributionMode,
        @Size(max = 5, message = "You can select at most 5 workers") List<Long> selectedWorkerIds
) {
}
