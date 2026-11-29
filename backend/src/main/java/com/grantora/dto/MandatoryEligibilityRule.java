package com.grantora.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.math.BigDecimal;
import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record MandatoryEligibilityRule(
        String ruleKey,
        String ruleName,
        String description,
        String ruleType,
        String expectedValue,
        BigDecimal minValue,
        BigDecimal maxValue,
        List<String> options,
        String failureReason,
        boolean required
) {
    public MandatoryEligibilityRule {
        options = options == null ? List.of() : List.copyOf(options);
    }
}
