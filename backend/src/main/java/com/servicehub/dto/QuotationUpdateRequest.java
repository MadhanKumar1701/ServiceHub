package com.servicehub.dto;

import com.servicehub.enums.PricingType;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

public record QuotationUpdateRequest(
        @NotNull @DecimalMin(value = "1.0", message = "Amount must be greater than zero") BigDecimal amount,
        @NotNull PricingType pricingType,
        @DecimalMin(value = "1.0", message = "Estimated total must be greater than zero") BigDecimal estimatedTotal,
        @Min(1) @Max(24) Integer estimatedHours,
        LocalDate availableDate,
        LocalTime availableTime,
        @Size(max = 1000) String notes,
        LocalDate validUntil
) {
}
