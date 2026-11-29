package com.grantora.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.grantora.entity.SchemeEligibilityQuestion;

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
        SchemeSnapshot schemeSnapshot,
        String mandatoryLevelStatus,
        String questionnaireLevelStatus,
        String documentLevelStatus,
        BigDecimal configuredTotalScore,
        BigDecimal minimumEligibilityScore,
        List<DocumentCheckResult> documentResults,
        String nextStep) {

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
                null,
                null,
                null,
                null,
                maximumAvailablePoints,
                null,
                List.of(),
                null);
    }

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
            LocalDateTime evaluatedAt,
            List<String> missingDocuments,
            SchemeSnapshot schemeSnapshot) {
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
                missingDocuments,
                schemeSnapshot,
                null,
                null,
                null,
                maximumAvailablePoints,
                null,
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
            String explanation,
            String questionType,
            List<String> selectedValues) {

        public QuestionResult(
                Long questionId,
                String questionText,
                String answer,
                String answerValue,
                BigDecimal pointsEarned,
                BigDecimal maximumAvailablePoints,
                boolean meetsEligibilityCondition,
                boolean required,
                String explanation) {
            this(
                    questionId,
                    questionText,
                    answer,
                    answerValue,
                    pointsEarned,
                    maximumAvailablePoints,
                    meetsEligibilityCondition,
                    required,
                    explanation,
                    null,
                    List.of());
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record DocumentCheckResult(
            String documentType,
            String status,
            String uploadedFileName,
            String explanation) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record QuestionSnapshot(
            Long questionId,
            String questionText,
            String questionType,
            BigDecimal weight,
            boolean required,
            List<SchemeEligibilityQuestion.AnswerOption> answerOptions) {}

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
            Set<String> requiredDocuments,
            Set<String> eligibleStates,
            Set<String> eligibleDistricts,
            List<MandatoryEligibilityRule> mandatoryRules,
            BigDecimal totalScore,
            BigDecimal minimumEligibilityScore,
            List<QuestionSnapshot> questions) {

        public SchemeSnapshot(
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
                Set<String> requiredDocuments) {
            this(
                    schemeName,
                    department,
                    schemeCategory,
                    budget,
                    minimumGrantAmount,
                    maximumGrantAmount,
                    minimumAge,
                    maximumAge,
                    maximumAnnualIncome,
                    eligibleCategories,
                    eligibilityThreshold,
                    requiredDocuments,
                    Set.of(),
                    Set.of(),
                    List.of(),
                    null,
                    null,
                    List.of());
        }
    }
}
