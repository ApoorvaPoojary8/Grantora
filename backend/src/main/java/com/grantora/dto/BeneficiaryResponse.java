package com.grantora.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record BeneficiaryResponse(
        Long id,
        Long userId,
        String fullName,
        String email,
        String phone,
        LocalDate dateOfBirth,
        BigDecimal annualIncome,
        String address,
        String state,
        String district,
        String category,
        Boolean active,
        LocalDateTime registrationDate
) {
    public BeneficiaryResponse(
            Long id,
            Long userId,
            String fullName,
            String email,
            String phone,
            LocalDate dateOfBirth,
            BigDecimal annualIncome,
            String address,
            String state,
            String district,
            String category) {
        this(id, userId, fullName, email, phone, dateOfBirth, annualIncome, address, state, district, category, true, null);
    }
}