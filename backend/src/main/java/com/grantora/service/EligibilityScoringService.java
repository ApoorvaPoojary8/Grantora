package com.grantora.service;

import com.grantora.dto.ApplicationDocumentResponse;
import com.grantora.dto.EligibilityAnswer;
import com.grantora.dto.EligibilityEvaluationResult;
import com.grantora.dto.MandatoryEligibilityRule;
import com.grantora.dto.MandatoryRuleResponse;
import com.grantora.entity.Beneficiary;
import com.grantora.entity.Scheme;
import com.grantora.entity.SchemeEligibilityQuestion;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class EligibilityScoringService {

    public EligibilityEvaluationResult evaluate(
            Long applicationId,
            Scheme scheme,
            Beneficiary beneficiary,
            List<EligibilityAnswer> answers) {
        return evaluate(applicationId, scheme, beneficiary, answers, List.of(), List.of(), LocalDate.now());
    }

    public EligibilityEvaluationResult evaluate(
            Long applicationId,
            Scheme scheme,
            Beneficiary beneficiary,
            List<EligibilityAnswer> answers,
            List<ApplicationDocumentResponse> uploadedDocuments) {
        return evaluate(applicationId, scheme, beneficiary, answers, List.of(), uploadedDocuments, LocalDate.now());
    }

    public EligibilityEvaluationResult evaluate(
            Long applicationId,
            Scheme scheme,
            Beneficiary beneficiary,
            List<EligibilityAnswer> answers,
            List<MandatoryRuleResponse> mandatoryRuleResponses,
            List<ApplicationDocumentResponse> uploadedDocuments) {
        return evaluate(
                applicationId,
                scheme,
                beneficiary,
                answers,
                mandatoryRuleResponses,
                uploadedDocuments,
                LocalDate.now());
    }

    EligibilityEvaluationResult evaluate(
            Long applicationId,
            Scheme scheme,
            Beneficiary beneficiary,
            List<EligibilityAnswer> answers,
            LocalDate today) {
        return evaluate(applicationId, scheme, beneficiary, answers, List.of(), List.of(), today);
    }

    EligibilityEvaluationResult evaluate(
            Long applicationId,
            Scheme scheme,
            Beneficiary beneficiary,
            List<EligibilityAnswer> answers,
            List<ApplicationDocumentResponse> uploadedDocuments,
            LocalDate today) {
        return evaluate(applicationId, scheme, beneficiary, answers, List.of(), uploadedDocuments, today);
    }

    EligibilityEvaluationResult evaluate(
            Long applicationId,
            Scheme scheme,
            Beneficiary beneficiary,
            List<EligibilityAnswer> answers,
            List<MandatoryRuleResponse> mandatoryRuleResponses,
            List<ApplicationDocumentResponse> uploadedDocuments,
            LocalDate today) {
        List<EligibilityEvaluationResult.MandatoryCriterionResult> criteria = new ArrayList<>();
        List<EligibilityEvaluationResult.QuestionResult> questionResults = new ArrayList<>();
        List<String> failedCriteria = new ArrayList<>();
        List<String> missingInformation = new ArrayList<>();
        List<String> missingDocuments = new ArrayList<>();
        List<EligibilityEvaluationResult.DocumentCheckResult> documentResults = new ArrayList<>();

        // LEVEL 1: Mandatory Eligibility Rules (PASS / FAIL)
        evaluateMandatoryRules(
                scheme,
                beneficiary,
                mandatoryRuleResponses,
                today,
                criteria,
                failedCriteria);
        String mandatoryLevelStatus = failedCriteria.isEmpty() ? "PASS" : "FAIL";

        // LEVEL 2: Weighted Questionnaire (SCORE / THRESHOLD)
        Map<Long, EligibilityAnswer> answersByQuestion = answers == null
                ? Map.of()
                : answers.stream()
                        .filter(a -> a != null && a.questionId() != null)
                        .collect(Collectors.toMap(
                                EligibilityAnswer::questionId,
                                Function.identity(),
                                (first, second) -> second));

        BigDecimal pointsEarned = BigDecimal.ZERO;
        BigDecimal maximumAvailablePoints = BigDecimal.ZERO;
        List<SchemeEligibilityQuestion> questions =
                scheme.getEligibilityQuestions() == null
                        ? List.of()
                        : scheme.getEligibilityQuestions();

        for (SchemeEligibilityQuestion question : questions) {
            BigDecimal questionMax = resolveQuestionMaxScore(question);
            maximumAvailablePoints = maximumAvailablePoints.add(questionMax);

            EligibilityAnswer answer = answersByQuestion.get(question.getId());
            QuestionEvaluationOutcome evaluated = evaluateQuestion(question, answer, questionMax);
            pointsEarned = pointsEarned.add(evaluated.pointsEarned());
            if (evaluated.missingRequired()) {
                missingInformation.add("Answer required: " + question.getQuestionText());
            }
            questionResults.add(evaluated.result());
        }

        BigDecimal configuredTotalScore = scheme.getTotalScore() != null
                ? scheme.getTotalScore()
                : maximumAvailablePoints;
        BigDecimal effectiveMax = maximumAvailablePoints.signum() > 0
                ? maximumAvailablePoints
                : (configuredTotalScore != null ? configuredTotalScore : BigDecimal.ZERO);

        BigDecimal scoreOutOf100 = effectiveMax.signum() == 0
                ? BigDecimal.ZERO
                : pointsEarned.multiply(BigDecimal.valueOf(100))
                        .divide(effectiveMax, 2, RoundingMode.HALF_UP);

        BigDecimal minimumEligibilityScore;
        BigDecimal effectiveThresholdPct;
        if (scheme.getMinimumEligibilityScore() != null) {
            minimumEligibilityScore = scheme.getMinimumEligibilityScore();
            effectiveThresholdPct = effectiveMax.signum() == 0
                    ? BigDecimal.ZERO
                    : minimumEligibilityScore.multiply(BigDecimal.valueOf(100))
                            .divide(effectiveMax, 2, RoundingMode.HALF_UP);
        } else {
            effectiveThresholdPct = scheme.getEligibilityThreshold() != null
                    ? scheme.getEligibilityThreshold()
                    : BigDecimal.ZERO;
            minimumEligibilityScore = effectiveMax.multiply(effectiveThresholdPct)
                    .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        }

        boolean scorePassed;
        if (questions.isEmpty()) {
            scorePassed = false;
            missingInformation.add("No weighted questionnaire is configured for this scheme.");
        } else if (scheme.getMinimumEligibilityScore() != null) {
            scorePassed = pointsEarned.compareTo(minimumEligibilityScore) >= 0;
        } else {
            scorePassed = scoreOutOf100.compareTo(effectiveThresholdPct) >= 0;
        }
        String questionnaireLevelStatus = scorePassed ? "PASS" : "FAIL";

        // LEVEL 3: Required Document Upload (COMPLETE / INCOMPLETE)
        evaluateRequiredDocuments(
                scheme.getRequiredDocuments(),
                uploadedDocuments,
                documentResults,
                missingDocuments);
        String documentLevelStatus = missingDocuments.isEmpty() ? "COMPLETE" : "INCOMPLETE";

        // COMBINED ELIGIBILITY DECISION (Strict Order: Level 1 -> Level 2 -> Level 3 -> Ready)
        String status;
        String explanation;
        String nextStep;
        if ("FAIL".equals(mandatoryLevelStatus)) {
            status = "INELIGIBLE";
            explanation = "Level 1 (Mandatory Eligibility Rules) failed: "
                    + String.join("; ", failedCriteria);
            nextStep = "Review failed mandatory criteria. This application is ineligible and cannot proceed to officer verification.";
        } else if ("FAIL".equals(questionnaireLevelStatus)) {
            status = "NOT_ELIGIBLE_SCORE";
            explanation = "Level 2 (Weighted Questionnaire) score "
                    + formatScore(pointsEarned) + " / " + formatScore(effectiveMax)
                    + " (" + scoreOutOf100 + "%) is below the configured minimum score of "
                    + formatScore(minimumEligibilityScore) + " (" + effectiveThresholdPct + "%).";
            nextStep = "The weighted questionnaire score did not meet the minimum eligibility threshold. This application cannot proceed to officer verification.";
        } else if ("INCOMPLETE".equals(documentLevelStatus)) {
            status = "DOCUMENTS_PENDING";
            explanation = "Mandatory rules and weighted score passed, but required documents are pending upload: "
                    + String.join(", ", missingDocuments) + ".";
            nextStep = "Upload the missing required documents (" + String.join(", ", missingDocuments)
                    + ") to complete eligibility and become ready for verification.";
        } else {
            status = "READY_FOR_VERIFICATION";
            explanation = "All three eligibility levels passed (Mandatory Rules: PASS, Weighted Score: "
                    + formatScore(pointsEarned) + " / " + formatScore(effectiveMax)
                    + ", Required Documents: COMPLETE).";
            nextStep = "Application satisfies all three levels and is eligible for verification routing.";
        }

        EligibilityEvaluationResult.SchemeSnapshot snapshot = buildSnapshot(scheme, configuredTotalScore, minimumEligibilityScore, effectiveThresholdPct);

        return new EligibilityEvaluationResult(
                applicationId,
                scheme.getId(),
                status,
                scoreOutOf100,
                pointsEarned,
                effectiveMax,
                criteria,
                questionResults,
                failedCriteria,
                missingInformation,
                explanation,
                effectiveThresholdPct,
                LocalDateTime.now(),
                missingDocuments,
                snapshot,
                mandatoryLevelStatus,
                questionnaireLevelStatus,
                documentLevelStatus,
                configuredTotalScore,
                minimumEligibilityScore,
                documentResults,
                nextStep);
    }

    public EligibilityEvaluationResult reEvaluateDocumentsFromSnapshot(
            EligibilityEvaluationResult existing,
            List<ApplicationDocumentResponse> uploadedDocuments) {
        if (existing == null || existing.schemeSnapshot() == null) {
            return existing;
        }
        Set<String> requiredDocs = existing.schemeSnapshot().requiredDocuments();
        List<String> missingDocuments = new ArrayList<>();
        List<EligibilityEvaluationResult.DocumentCheckResult> documentResults = new ArrayList<>();
        evaluateRequiredDocuments(requiredDocs, uploadedDocuments, documentResults, missingDocuments);

        String documentLevelStatus = missingDocuments.isEmpty() ? "COMPLETE" : "INCOMPLETE";
        String status = existing.eligibilityStatus();
        String explanation = existing.explanation();
        String nextStep = existing.nextStep();

        if ("PASS".equals(existing.mandatoryLevelStatus())
                && "PASS".equals(existing.questionnaireLevelStatus())) {
            if (!missingDocuments.isEmpty()) {
                status = "DOCUMENTS_PENDING";
                explanation = "Mandatory rules and weighted score passed, but required documents are pending upload: "
                        + String.join(", ", missingDocuments) + ".";
                nextStep = "Upload the missing required documents (" + String.join(", ", missingDocuments)
                        + ") to complete eligibility and become ready for verification.";
            } else {
                status = "READY_FOR_VERIFICATION";
                explanation = "All three eligibility levels passed (Mandatory Rules: PASS, Weighted Score: "
                        + formatScore(existing.pointsEarned()) + " / " + formatScore(existing.maximumAvailablePoints())
                        + ", Required Documents: COMPLETE).";
                nextStep = "Application satisfies all three levels and is eligible for verification routing.";
            }
        }

        return new EligibilityEvaluationResult(
                existing.applicationId(),
                existing.schemeId(),
                status,
                existing.scoreOutOf100(),
                existing.pointsEarned(),
                existing.maximumAvailablePoints(),
                existing.mandatoryCriteriaResults(),
                existing.customQuestionResults(),
                existing.failedCriteria(),
                existing.missingInformation(),
                explanation,
                existing.eligibilityThreshold(),
                LocalDateTime.now(),
                missingDocuments,
                existing.schemeSnapshot(),
                existing.mandatoryLevelStatus(),
                existing.questionnaireLevelStatus(),
                documentLevelStatus,
                existing.configuredTotalScore(),
                existing.minimumEligibilityScore(),
                documentResults,
                nextStep);
    }

    private void evaluateMandatoryRules(
            Scheme scheme,
            Beneficiary beneficiary,
            List<MandatoryRuleResponse> mandatoryRuleResponses,
            LocalDate today,
            List<EligibilityEvaluationResult.MandatoryCriterionResult> results,
            List<String> failed) {
        if (scheme.getEligibleCategories() != null && !scheme.getEligibleCategories().isEmpty()) {
            evaluateCategory(scheme, beneficiary, results, failed);
        }
        if (scheme.getMaximumAnnualIncome() != null) {
            evaluateIncome(scheme, beneficiary, results, failed);
        }
        if (scheme.getMinimumAge() != null || scheme.getMaximumAge() != null) {
            evaluateAge(scheme, beneficiary, today, results, failed);
        }
        if ((scheme.getEligibleStates() != null && !scheme.getEligibleStates().isEmpty())
                || (scheme.getEligibleDistricts() != null && !scheme.getEligibleDistricts().isEmpty())) {
            evaluateLocation(scheme, beneficiary, results, failed);
        }

        Map<String, String> responseMap = new HashMap<>();
        if (mandatoryRuleResponses != null) {
            for (MandatoryRuleResponse resp : mandatoryRuleResponses) {
                if (resp != null && resp.ruleKey() != null) {
                    responseMap.put(resp.ruleKey().trim().toLowerCase(Locale.ROOT), resp.value());
                }
            }
        }

        if (scheme.getMandatoryRules() != null) {
            for (MandatoryEligibilityRule rule : scheme.getMandatoryRules()) {
                evaluateCustomMandatoryRule(rule, responseMap, results, failed);
            }
        }

        if (results.isEmpty()) {
            results.add(new EligibilityEvaluationResult.MandatoryCriterionResult(
                    "Scheme Mandatory Rules",
                    "PASS",
                    "No mandatory restrictions configured",
                    "Applicable",
                    "No scheme-specific mandatory restrictions apply."));
        }
    }

    private void evaluateAge(
            Scheme scheme,
            Beneficiary beneficiary,
            LocalDate today,
            List<EligibilityEvaluationResult.MandatoryCriterionResult> results,
            List<String> failed) {
        Integer minimum = scheme.getMinimumAge();
        Integer maximum = scheme.getMaximumAge();
        String expected = (minimum != null ? minimum : "0") + " to " + (maximum != null ? maximum : "No max");

        LocalDate dateOfBirth = beneficiary != null ? beneficiary.getDateOfBirth() : null;
        if (dateOfBirth == null) {
            addFailedCriterion("Age Criteria", "Date of birth is missing from the beneficiary profile.",
                    expected, "Not provided", results, failed);
            return;
        }
        if (dateOfBirth.isAfter(today)) {
            addFailedCriterion("Age Criteria", "Date of birth cannot be in the future.",
                    expected, dateOfBirth.toString(), results, failed);
            return;
        }
        int age = Period.between(dateOfBirth, today).getYears();
        boolean minOk = minimum == null || age >= minimum;
        boolean maxOk = maximum == null || age <= maximum;
        boolean passed = minOk && maxOk;
        String explanation = passed
                ? "Beneficiary age (" + age + " yrs) satisfies the scheme age criteria."
                : "Beneficiary age (" + age + " yrs) is outside the required range (" + expected + ").";
        results.add(new EligibilityEvaluationResult.MandatoryCriterionResult(
                "Age Criteria", passed ? "PASS" : "FAIL",
                expected, Integer.toString(age), explanation));
        if (!passed) {
            failed.add("Age Criteria: " + explanation);
        }
    }

    private void evaluateIncome(
            Scheme scheme,
            Beneficiary beneficiary,
            List<EligibilityEvaluationResult.MandatoryCriterionResult> results,
            List<String> failed) {
        BigDecimal maximum = scheme.getMaximumAnnualIncome();
        String expected = "At most ₹" + maximum.toPlainString();
        BigDecimal income = beneficiary != null ? beneficiary.getAnnualIncome() : null;
        if (income == null) {
            addFailedCriterion("Income Limit",
                    "Annual income is missing from the beneficiary profile.",
                    expected, "Not provided", results, failed);
            return;
        }
        boolean passed = income.signum() >= 0 && income.compareTo(maximum) <= 0;
        String explanation = passed
                ? "Annual income (₹" + income.toPlainString() + ") is within the scheme limit."
                : "Annual income (₹" + income.toPlainString() + ") exceeds the scheme limit of ₹" + maximum.toPlainString() + ".";
        results.add(new EligibilityEvaluationResult.MandatoryCriterionResult(
                "Income Limit", passed ? "PASS" : "FAIL",
                expected, "₹" + income.toPlainString(), explanation));
        if (!passed) {
            failed.add("Income Limit: " + explanation);
        }
    }

    private void evaluateCategory(
            Scheme scheme,
            Beneficiary beneficiary,
            List<EligibilityEvaluationResult.MandatoryCriterionResult> results,
            List<String> failed) {
        String expected = String.join(", ", scheme.getEligibleCategories());
        String category = beneficiary != null ? beneficiary.getCategory() : null;
        if (category == null || category.isBlank()) {
            addFailedCriterion("Beneficiary Category",
                    "Beneficiary category is missing from the profile.",
                    expected, "Not provided", results, failed);
            return;
        }
        boolean passed = scheme.getEligibleCategories().stream()
                .anyMatch(value -> value.equalsIgnoreCase(category.trim()));
        String explanation = passed
                ? "Beneficiary category (" + category.trim() + ") is eligible for this scheme."
                : "Beneficiary category (" + category.trim() + ") is not among eligible categories (" + expected + ").";
        results.add(new EligibilityEvaluationResult.MandatoryCriterionResult(
                "Beneficiary Category", passed ? "PASS" : "FAIL",
                expected, category.trim(), explanation));
        if (!passed) {
            failed.add("Beneficiary Category: " + explanation);
        }
    }

    private void evaluateLocation(
            Scheme scheme,
            Beneficiary beneficiary,
            List<EligibilityEvaluationResult.MandatoryCriterionResult> results,
            List<String> failed) {
        Set<String> allowedStates = scheme.getEligibleStates() == null ? Set.of() : scheme.getEligibleStates();
        Set<String> allowedDistricts = scheme.getEligibleDistricts() == null ? Set.of() : scheme.getEligibleDistricts();

        String state = beneficiary != null && beneficiary.getState() != null ? beneficiary.getState().trim() : "";
        String district = beneficiary != null && beneficiary.getDistrict() != null ? beneficiary.getDistrict().trim() : "";

        List<String> expectedParts = new ArrayList<>();
        if (!allowedStates.isEmpty()) expectedParts.add("States: " + String.join(", ", allowedStates));
        if (!allowedDistricts.isEmpty()) expectedParts.add("Districts: " + String.join(", ", allowedDistricts));
        String expected = String.join(" | ", expectedParts);
        String actual = (district.isEmpty() && state.isEmpty())
                ? "Not provided"
                : StreamJoinLocation(district, state);

        boolean statePassed = allowedStates.isEmpty() || (!state.isEmpty() && allowedStates.stream().anyMatch(s -> s.equalsIgnoreCase(state)));
        boolean districtPassed = allowedDistricts.isEmpty() || (!district.isEmpty() && allowedDistricts.stream().anyMatch(d -> d.equalsIgnoreCase(district)));

        boolean passed = statePassed && districtPassed;
        String explanation;
        if (passed) {
            explanation = "Beneficiary location (" + actual + ") meets the scheme's geographic criteria.";
        } else if (!statePassed && !districtPassed) {
            explanation = "Beneficiary state and district do not match the scheme's eligible locations.";
        } else if (!statePassed) {
            explanation = "Beneficiary state (" + (state.isEmpty() ? "missing" : state) + ") is outside eligible states (" + String.join(", ", allowedStates) + ").";
        } else {
            explanation = "Beneficiary district (" + (district.isEmpty() ? "missing" : district) + ") is outside eligible districts (" + String.join(", ", allowedDistricts) + ").";
        }

        results.add(new EligibilityEvaluationResult.MandatoryCriterionResult(
                "Location Criteria", passed ? "PASS" : "FAIL",
                expected, actual, explanation));
        if (!passed) {
            failed.add("Location Criteria: " + explanation);
        }
    }

    private String StreamJoinLocation(String district, String state) {
        if (!district.isEmpty() && !state.isEmpty()) return district + ", " + state;
        return !district.isEmpty() ? district : state;
    }

    private void evaluateCustomMandatoryRule(
            MandatoryEligibilityRule rule,
            Map<String, String> responseMap,
            List<EligibilityEvaluationResult.MandatoryCriterionResult> results,
            List<String> failed) {
        String key = rule.ruleKey() == null ? "" : rule.ruleKey().trim().toLowerCase(Locale.ROOT);
        String name = rule.ruleName() != null && !rule.ruleName().isBlank() ? rule.ruleName().trim() : key;
        String actual = responseMap.get(key);
        String type = rule.ruleType() == null ? "BOOLEAN" : rule.ruleType().trim().toUpperCase(Locale.ROOT);
        String expectedDisplay = buildRuleExpectedDisplay(rule, type);

        if (actual == null || actual.isBlank()) {
            if (!rule.required()) {
                results.add(new EligibilityEvaluationResult.MandatoryCriterionResult(
                        name, "PASS", expectedDisplay, "Not provided (optional)",
                        "Optional condition was not provided."));
                return;
            }
            String reason = "Mandatory response for \"" + name + "\" was not provided.";
            addFailedCriterion(name, reason, expectedDisplay, "Not provided", results, failed);
            return;
        }

        String trimmedActual = actual.trim();
        boolean passed = false;
        switch (type) {
            case "BOOLEAN" -> {
                String expected = (rule.expectedValue() == null || rule.expectedValue().isBlank())
                        ? "YES"
                        : rule.expectedValue().trim();
                passed = trimmedActual.equalsIgnoreCase(expected);
            }
            case "SELECT", "TEXT_MATCH" -> {
                if (rule.expectedValue() != null && !rule.expectedValue().isBlank()) {
                    String[] allowed = rule.expectedValue().split(",");
                    for (String candidate : allowed) {
                        if (candidate.trim().equalsIgnoreCase(trimmedActual)) {
                            passed = true;
                            break;
                        }
                    }
                } else if (rule.options() != null && !rule.options().isEmpty()) {
                    passed = rule.options().stream().anyMatch(opt -> opt.trim().equalsIgnoreCase(trimmedActual));
                } else {
                    passed = !trimmedActual.isBlank();
                }
            }
            case "NUMBER_MAX" -> {
                try {
                    BigDecimal val = new BigDecimal(trimmedActual);
                    passed = rule.maxValue() != null && val.compareTo(rule.maxValue()) <= 0;
                } catch (NumberFormatException ignored) {
                    passed = false;
                }
            }
            case "NUMBER_MIN" -> {
                try {
                    BigDecimal val = new BigDecimal(trimmedActual);
                    passed = rule.minValue() != null && val.compareTo(rule.minValue()) >= 0;
                } catch (NumberFormatException ignored) {
                    passed = false;
                }
            }
            case "NUMBER_RANGE" -> {
                try {
                    BigDecimal val = new BigDecimal(trimmedActual);
                    boolean minOk = rule.minValue() == null || val.compareTo(rule.minValue()) >= 0;
                    boolean maxOk = rule.maxValue() == null || val.compareTo(rule.maxValue()) <= 0;
                    passed = minOk && maxOk;
                } catch (NumberFormatException ignored) {
                    passed = false;
                }
            }
            default -> passed = false;
        }

        String failMsg = (rule.failureReason() != null && !rule.failureReason().isBlank())
                ? rule.failureReason().trim()
                : "Condition \"" + name + "\" failed (expected: " + expectedDisplay + ", provided: " + trimmedActual + ").";
        String explanation = passed
                ? "Condition \"" + name + "\" satisfied."
                : failMsg;
        results.add(new EligibilityEvaluationResult.MandatoryCriterionResult(
                name, passed ? "PASS" : "FAIL", expectedDisplay, trimmedActual, explanation));
        if (!passed) {
            failed.add(name + ": " + failMsg);
        }
    }

    private String buildRuleExpectedDisplay(MandatoryEligibilityRule rule, String type) {
        return switch (type) {
            case "BOOLEAN" -> (rule.expectedValue() == null || rule.expectedValue().isBlank())
                    ? "YES"
                    : rule.expectedValue().trim();
            case "NUMBER_MAX" -> "At most " + (rule.maxValue() != null ? rule.maxValue().toPlainString() : "—");
            case "NUMBER_MIN" -> "At least " + (rule.minValue() != null ? rule.minValue().toPlainString() : "—");
            case "NUMBER_RANGE" -> (rule.minValue() != null ? rule.minValue().toPlainString() : "0")
                    + " to " + (rule.maxValue() != null ? rule.maxValue().toPlainString() : "No max");
            default -> rule.expectedValue() != null && !rule.expectedValue().isBlank()
                    ? rule.expectedValue()
                    : String.join(", ", rule.options());
        };
    }

    private BigDecimal resolveQuestionMaxScore(SchemeEligibilityQuestion question) {
        if (question.getWeight() != null) {
            return question.getWeight();
        }
        List<SchemeEligibilityQuestion.AnswerOption> options = question.getAnswerOptions();
        if (options == null || options.isEmpty()) {
            return BigDecimal.ZERO;
        }
        String type = question.getQuestionType() == null
                ? ""
                : question.getQuestionType().trim().toUpperCase(Locale.ROOT);
        if ("MULTI_SELECT".equals(type)) {
            return options.stream()
                    .map(SchemeEligibilityQuestion.AnswerOption::points)
                    .filter(Objects::nonNull)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
        }
        return options.stream()
                .map(SchemeEligibilityQuestion.AnswerOption::points)
                .filter(Objects::nonNull)
                .max(BigDecimal::compareTo)
                .orElse(BigDecimal.ZERO);
    }

    private record QuestionEvaluationOutcome(
            BigDecimal pointsEarned,
            boolean missingRequired,
            EligibilityEvaluationResult.QuestionResult result) {}

    private QuestionEvaluationOutcome evaluateQuestion(
            SchemeEligibilityQuestion question,
            EligibilityAnswer answer,
            BigDecimal questionMax) {
        String type = question.getQuestionType() == null
                ? "MULTIPLE_CHOICE"
                : question.getQuestionType().trim().toUpperCase(Locale.ROOT);
        List<SchemeEligibilityQuestion.AnswerOption> options =
                question.getAnswerOptions() == null ? List.of() : question.getAnswerOptions();

        if ("MULTI_SELECT".equals(type)) {
            List<String> selectedValues = extractMultiSelectValues(answer);
            if (selectedValues.isEmpty()) {
                return unansweredQuestion(question, questionMax, type);
            }
            Set<String> normalized = selectedValues.stream()
                    .map(v -> v.trim().toLowerCase(Locale.ROOT))
                    .collect(Collectors.toCollection(LinkedHashSet::new));
            List<SchemeEligibilityQuestion.AnswerOption> matched = options.stream()
                    .filter(opt -> opt.value() != null
                            && normalized.contains(opt.value().trim().toLowerCase(Locale.ROOT)))
                    .toList();
            if (matched.isEmpty()) {
                return unansweredQuestion(question, questionMax, type);
            }
            BigDecimal rawPoints = matched.stream()
                    .map(SchemeEligibilityQuestion.AnswerOption::points)
                    .filter(Objects::nonNull)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal earned = questionMax.signum() > 0 && rawPoints.compareTo(questionMax) > 0
                    ? questionMax
                    : rawPoints;
            String labelJoined = matched.stream()
                    .map(SchemeEligibilityQuestion.AnswerOption::label)
                    .collect(Collectors.joining(", "));
            List<String> matchedValues = matched.stream()
                    .map(SchemeEligibilityQuestion.AnswerOption::value)
                    .toList();
            boolean meetsCond = matched.stream().anyMatch(SchemeEligibilityQuestion.AnswerOption::meetsEligibilityCondition);
            return new QuestionEvaluationOutcome(
                    earned,
                    false,
                    new EligibilityEvaluationResult.QuestionResult(
                            question.getId(),
                            question.getQuestionText(),
                            labelJoined,
                            String.join(",", matchedValues),
                            earned,
                            questionMax,
                            meetsCond,
                            question.isRequired(),
                            "Selected " + matched.size() + " option(s) earning " + formatScore(earned) + " / " + formatScore(questionMax) + " pts.",
                            type,
                            matchedValues));
        }

        if ("NUMERIC_RANGE".equals(type)) {
            if (answer == null || answer.answer() == null || answer.answer().isBlank()) {
                return unansweredQuestion(question, questionMax, type);
            }
            BigDecimal numericInput;
            try {
                numericInput = new BigDecimal(answer.answer().trim());
            } catch (NumberFormatException ex) {
                return new QuestionEvaluationOutcome(
                        BigDecimal.ZERO,
                        question.isRequired(),
                        new EligibilityEvaluationResult.QuestionResult(
                                question.getId(),
                                question.getQuestionText(),
                                answer.answer().trim(),
                                answer.answer().trim(),
                                BigDecimal.ZERO,
                                questionMax,
                                false,
                                question.isRequired(),
                                "Invalid numeric response.",
                                type,
                                List.of()));
            }
            SchemeEligibilityQuestion.AnswerOption matchedRule = options.stream()
                    .filter(opt -> (opt.minValue() == null || numericInput.compareTo(opt.minValue()) >= 0)
                            && (opt.maxValue() == null || numericInput.compareTo(opt.maxValue()) <= 0))
                    .findFirst()
                    .orElse(null);
            if (matchedRule == null) {
                return new QuestionEvaluationOutcome(
                        BigDecimal.ZERO,
                        false,
                        new EligibilityEvaluationResult.QuestionResult(
                                question.getId(),
                                question.getQuestionText(),
                                numericInput.toPlainString(),
                                numericInput.toPlainString(),
                                BigDecimal.ZERO,
                                questionMax,
                                false,
                                question.isRequired(),
                                "Numeric value did not match a scoring band (0 pts).",
                                type,
                                List.of()));
            }
            BigDecimal rawPoints = matchedRule.points() == null ? BigDecimal.ZERO : matchedRule.points();
            BigDecimal earned = questionMax.signum() > 0 && rawPoints.compareTo(questionMax) > 0
                    ? questionMax
                    : rawPoints;
            return new QuestionEvaluationOutcome(
                    earned,
                    false,
                    new EligibilityEvaluationResult.QuestionResult(
                            question.getId(),
                            question.getQuestionText(),
                            numericInput.toPlainString() + " (" + matchedRule.label() + ")",
                            numericInput.toPlainString(),
                            earned,
                            questionMax,
                            matchedRule.meetsEligibilityCondition(),
                            question.isRequired(),
                            "Matched range \"" + matchedRule.label() + "\" earning " + formatScore(earned) + " / " + formatScore(questionMax) + " pts.",
                            type,
                            List.of()));
        }

        // Default: YES_NO, MULTIPLE_CHOICE, SCALE
        SchemeEligibilityQuestion.AnswerOption selected = (answer == null || answer.answer() == null)
                ? null
                : options.stream()
                        .filter(option -> option.value() != null
                                && option.value().trim().equalsIgnoreCase(answer.answer().trim()))
                        .findFirst()
                        .orElse(null);
        if (selected == null) {
            return unansweredQuestion(question, questionMax, type);
        }
        BigDecimal rawPoints = selected.points() == null ? BigDecimal.ZERO : selected.points();
        BigDecimal earned = questionMax.signum() > 0 && rawPoints.compareTo(questionMax) > 0
                ? questionMax
                : rawPoints;
        return new QuestionEvaluationOutcome(
                earned,
                false,
                new EligibilityEvaluationResult.QuestionResult(
                        question.getId(),
                        question.getQuestionText(),
                        selected.label(),
                        selected.value(),
                        earned,
                        questionMax,
                        selected.meetsEligibilityCondition(),
                        question.isRequired(),
                        selected.meetsEligibilityCondition()
                                ? "The answer meets this configured condition."
                                : "The answer does not meet this configured condition; its configured points still contribute to the score.",
                        type,
                        List.of()));
    }

    private QuestionEvaluationOutcome unansweredQuestion(
            SchemeEligibilityQuestion question,
            BigDecimal questionMax,
            String type) {
        return new QuestionEvaluationOutcome(
                BigDecimal.ZERO,
                question.isRequired(),
                new EligibilityEvaluationResult.QuestionResult(
                        question.getId(),
                        question.getQuestionText(),
                        null,
                        null,
                        BigDecimal.ZERO,
                        questionMax,
                        false,
                        question.isRequired(),
                        question.isRequired()
                                ? "A response is required."
                                : "This optional question was not answered.",
                        type,
                        List.of()));
    }

    private List<String> extractMultiSelectValues(EligibilityAnswer answer) {
        if (answer == null) return List.of();
        if (answer.selectedValues() != null && !answer.selectedValues().isEmpty()) {
            return answer.selectedValues().stream()
                    .filter(Objects::nonNull)
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
        }
        if (answer.answer() != null && !answer.answer().isBlank()) {
            return Arrays.stream(answer.answer().split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
        }
        return List.of();
    }

    private void evaluateRequiredDocuments(
            Set<String> requiredDocuments,
            List<ApplicationDocumentResponse> uploadedDocuments,
            List<EligibilityEvaluationResult.DocumentCheckResult> documentResults,
            List<String> missingDocuments) {
        if (requiredDocuments == null || requiredDocuments.isEmpty()) {
            return;
        }
        List<ApplicationDocumentResponse> docs = uploadedDocuments == null ? List.of() : uploadedDocuments;
        for (String reqDoc : requiredDocuments) {
            if (reqDoc == null || reqDoc.isBlank()) continue;
            String reqTrimmed = reqDoc.trim();
            String reqLower = reqTrimmed.toLowerCase(Locale.ROOT);
            ApplicationDocumentResponse matchedDoc = docs.stream()
                    .filter(doc -> doc != null && doc.fileSize() > 0)
                    .filter(doc -> {
                        if (doc.documentType() != null && !doc.documentType().isBlank()) {
                            return doc.documentType().trim().equalsIgnoreCase(reqTrimmed);
                        }
                        String fileName = doc.fileName() == null ? "" : doc.fileName().toLowerCase(Locale.ROOT);
                        return fileName.contains(reqLower)
                                || fileName.replace(" ", "").contains(reqLower.replace(" ", ""));
                    })
                    .findFirst()
                    .orElse(null);

            if (matchedDoc == null) {
                missingDocuments.add(reqTrimmed);
                documentResults.add(new EligibilityEvaluationResult.DocumentCheckResult(
                        reqTrimmed,
                        "MISSING",
                        null,
                        "Required document \"" + reqTrimmed + "\" has not been uploaded."));
            } else {
                documentResults.add(new EligibilityEvaluationResult.DocumentCheckResult(
                        reqTrimmed,
                        "COMPLETE",
                        matchedDoc.fileName(),
                        "Uploaded and accessible (" + matchedDoc.fileName() + ")."));
            }
        }
    }

    private EligibilityEvaluationResult.SchemeSnapshot buildSnapshot(
            Scheme scheme,
            BigDecimal configuredTotalScore,
            BigDecimal minimumEligibilityScore,
            BigDecimal effectiveThresholdPct) {
        if (scheme == null) {
            return null;
        }
        List<EligibilityEvaluationResult.QuestionSnapshot> questionSnapshots =
                scheme.getEligibilityQuestions() == null
                        ? List.of()
                        : scheme.getEligibilityQuestions().stream()
                                .map(q -> new EligibilityEvaluationResult.QuestionSnapshot(
                                        q.getId(),
                                        q.getQuestionText(),
                                        q.getQuestionType(),
                                        resolveQuestionMaxScore(q),
                                        q.isRequired(),
                                        q.getAnswerOptions() == null ? List.of() : List.copyOf(q.getAnswerOptions())))
                                .toList();

        return new EligibilityEvaluationResult.SchemeSnapshot(
                scheme.getSchemeName(),
                scheme.getDepartment(),
                scheme.getSchemeCategory(),
                scheme.getBudget(),
                scheme.getMinimumGrantAmount(),
                scheme.getMaximumGrantAmount(),
                scheme.getMinimumAge(),
                scheme.getMaximumAge(),
                scheme.getMaximumAnnualIncome(),
                scheme.getEligibleCategories() == null ? Set.of() : new LinkedHashSet<>(scheme.getEligibleCategories()),
                effectiveThresholdPct,
                scheme.getRequiredDocuments() == null ? Set.of() : new LinkedHashSet<>(scheme.getRequiredDocuments()),
                scheme.getEligibleStates() == null ? Set.of() : new LinkedHashSet<>(scheme.getEligibleStates()),
                scheme.getEligibleDistricts() == null ? Set.of() : new LinkedHashSet<>(scheme.getEligibleDistricts()),
                scheme.getMandatoryRules() == null ? List.of() : List.copyOf(scheme.getMandatoryRules()),
                configuredTotalScore,
                minimumEligibilityScore,
                questionSnapshots);
    }

    private void addFailedCriterion(
            String criterion,
            String explanation,
            String expected,
            String actual,
            List<EligibilityEvaluationResult.MandatoryCriterionResult> results,
            List<String> failed) {
        results.add(new EligibilityEvaluationResult.MandatoryCriterionResult(
                criterion, "FAIL", expected, actual, explanation));
        failed.add(criterion + ": " + explanation);
    }

    private String formatScore(BigDecimal value) {
        if (value == null) return "0";
        return value.stripTrailingZeros().scale() <= 0
                ? value.toBigInteger().toString()
                : value.setScale(2, RoundingMode.HALF_UP).stripTrailingZeros().toPlainString();
    }
}
