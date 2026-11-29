package com.grantora.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@JsonIgnoreProperties(ignoreUnknown = true)
public record EligibilityEvaluationResult(
        Long applicationId,
        Long schemeId,
        String eligibilityStatus,
        BigDecimal scoreOutOf100,
        BigDecimal pointsEarned,
        BigDecimal maximumAvailablePoints,
        List<MandatoryCriterionResult> mandatoryCriteriaResults,
        List<QuestionResult> customQuestionResults,
        List<String> failedCriteria,
        List<String> missingInformation,
        String explanation,
        BigDecimal eligibilityThreshold,
        LocalDateTime evaluatedAt,
        List<String> missingDocuments,
        SchemeSnapshot schemeSnapshot) {

    public EligibilityEvaluationResult(
            Long applicationId,
            Long schemeId,
            String eligibilityStatus,
            BigDecimal scoreOutOf100,
            BigDecimal pointsEarned,
            BigDecimal maximumAvailablePoints,
            List<MandatoryCriterionResult> mandatoryCriteriaResults,
            List<QuestionResult> customQuestionResults,
            List<String> failedCriteria,
            List<String> missingInformation,
            String explanation,
            BigDecimal eligibilityThreshold,
            LocalDateTime evaluatedAt) {
        this(
                applicationId,
                schemeId,
                eligibilityStatus,
                scoreOutOf100,
                pointsEarned,
                maximumAvailablePoints,
                mandatoryCriteriaResults,
                customQuestionResults,
                failedCriteria,
                missingInformation,
                explanation,
                eligibilityThreshold,
                evaluatedAt,
                List.of(),
                null);
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record MandatoryCriterionResult(
            String criterion,
            String status,
            String expected,
            String actual,
            String explanation) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record QuestionResult(
            Long questionId,
            String questionText,
            String answer,
            String answerValue,
            BigDecimal pointsEarned,
            BigDecimal maximumAvailablePoints,
            boolean meetsEligibilityCondition,
            boolean required,
            String explanation) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record SchemeSnapshot(
            String schemeName,
            String department,
            String schemeCategory,
            BigDecimal budget,
            BigDecimal minimumGrantAmount,
            BigDecimal maximumGrantAmount,
            Integer minimumAge,
            Integer maximumAge,
            BigDecimal maximumAnnualIncome,
            Set<String> eligibleCategories,
            BigDecimal eligibilityThreshold,
            Set<String> requiredDocuments) {}
}
