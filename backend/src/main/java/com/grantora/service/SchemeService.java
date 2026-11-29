package com.grantora.service;

import com.grantora.dto.MandatoryEligibilityRule;
import com.grantora.entity.Scheme;
import com.grantora.entity.SchemeEligibilityQuestion;
import com.grantora.repository.SchemeRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;

@Service
public class SchemeService {

    private static final Set<String> VALID_QUESTION_TYPES = Set.of(
            "YES_NO", "MULTIPLE_CHOICE", "MULTI_SELECT", "NUMERIC_RANGE", "SCALE");
    private static final Set<String> VALID_MANDATORY_RULE_TYPES = Set.of(
            "BOOLEAN", "SELECT", "NUMBER_MAX", "NUMBER_MIN", "NUMBER_RANGE", "TEXT_MATCH");

    private final SchemeRepository schemeRepository;

    public SchemeService(SchemeRepository schemeRepository) {
        this.schemeRepository = schemeRepository;
    }

    public List<Scheme> getAllSchemes() {
        return getAllSchemes(null, null, null, null);
    }

    public List<Scheme> getAllSchemes(String search, String status, String category, String department) {
        List<Scheme> all = schemeRepository.findAll();
        return all.stream()
                .filter(s -> {
                    if (status != null && !status.isBlank()) {
                        if (!status.trim().equalsIgnoreCase(s.getStatus())) {
                            return false;
                        }
                    }
                    if (category != null && !category.isBlank()) {
                        if (s.getSchemeCategory() == null ||
                                !s.getSchemeCategory().trim().equalsIgnoreCase(category.trim())) {
                            return false;
                        }
                    }
                    if (department != null && !department.isBlank()) {
                        if (s.getDepartment() == null ||
                                !s.getDepartment().trim().equalsIgnoreCase(department.trim())) {
                            return false;
                        }
                    }
                    if (search != null && !search.isBlank()) {
                        String query = search.trim().toLowerCase(Locale.ROOT);
                        boolean matchesName = s.getSchemeName() != null && s.getSchemeName().toLowerCase(Locale.ROOT).contains(query);
                        boolean matchesDesc = s.getDescription() != null && s.getDescription().toLowerCase(Locale.ROOT).contains(query);
                        boolean matchesDept = s.getDepartment() != null && s.getDepartment().toLowerCase(Locale.ROOT).contains(query);
                        boolean matchesCat = s.getSchemeCategory() != null && s.getSchemeCategory().toLowerCase(Locale.ROOT).contains(query);
                        if (!matchesName && !matchesDesc && !matchesDept && !matchesCat) {
                            return false;
                        }
                    }
                    return true;
                })
                .toList();
    }

    public Scheme getSchemeById(Long id) {
        return schemeRepository.findById(id)
                .orElseThrow(() -> new RuntimeException(
                        "Scheme not found with ID: " + id));
    }

    public Scheme createScheme(Scheme scheme) {
        validateEligibilityConfiguration(scheme);
        replaceQuestions(scheme, scheme.getEligibilityQuestions());
        return schemeRepository.save(scheme);
    }

    public Scheme updateScheme(Long id, Scheme updatedScheme) {
        validateEligibilityConfiguration(updatedScheme);
        Scheme existing = getSchemeById(id);

        existing.setSchemeName(updatedScheme.getSchemeName());
        existing.setDescription(updatedScheme.getDescription());
        existing.setDepartment(updatedScheme.getDepartment());
        existing.setSchemeCategory(updatedScheme.getSchemeCategory());
        existing.setBudget(updatedScheme.getBudget());
        existing.setMinimumGrantAmount(updatedScheme.getMinimumGrantAmount());
        existing.setMinimumAge(updatedScheme.getMinimumAge());
        existing.setMaximumAge(updatedScheme.getMaximumAge());
        existing.setMaximumAnnualIncome(updatedScheme.getMaximumAnnualIncome());
        existing.setMaximumGrantAmount(updatedScheme.getMaximumGrantAmount());
        existing.setEligibilityThreshold(updatedScheme.getEligibilityThreshold());
        existing.setTotalScore(updatedScheme.getTotalScore());
        existing.setMinimumEligibilityScore(updatedScheme.getMinimumEligibilityScore());
        existing.setEligibleCategories(updatedScheme.getEligibleCategories());
        existing.setEligibleStates(updatedScheme.getEligibleStates());
        existing.setEligibleDistricts(updatedScheme.getEligibleDistricts());
        existing.setMandatoryRules(updatedScheme.getMandatoryRules());
        existing.setRequiredDocuments(updatedScheme.getRequiredDocuments());
        replaceQuestions(existing, updatedScheme.getEligibilityQuestions());
        existing.setApplicationStartDate(updatedScheme.getApplicationStartDate());
        existing.setApplicationEndDate(updatedScheme.getApplicationEndDate());
        existing.setStatus(updatedScheme.getStatus());

        return schemeRepository.save(existing);
    }

    public Scheme updateSchemeStatus(Long id, String status) {
        if (status == null || status.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status cannot be blank");
        }
        String normalizedStatus = status.trim().toUpperCase(Locale.ROOT);
        if (!List.of("DRAFT", "ACTIVE", "INACTIVE").contains(normalizedStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid scheme status: " + status);
        }
        Scheme scheme = getSchemeById(id);
        scheme.setStatus(normalizedStatus);
        return schemeRepository.save(scheme);
    }

    private void replaceQuestions(
            Scheme scheme,
            List<SchemeEligibilityQuestion> incomingQuestions) {
        List<SchemeEligibilityQuestion> replacements = new ArrayList<>();
        for (int index = 0; index < incomingQuestions.size(); index++) {
            SchemeEligibilityQuestion incoming = incomingQuestions.get(index);
            SchemeEligibilityQuestion question = new SchemeEligibilityQuestion();
            question.setScheme(scheme);
            question.setDisplayOrder(index);
            question.setQuestionText(incoming.getQuestionText().trim());
            question.setQuestionType(
                    incoming.getQuestionType().trim().toUpperCase(Locale.ROOT));
            question.setWeight(incoming.getWeight());
            question.setRequired(incoming.isRequired());
            question.setAnswerOptions(incoming.getAnswerOptions().stream()
                    .map(option -> new SchemeEligibilityQuestion.AnswerOption(
                            option.value().trim(),
                            option.label().trim(),
                            option.points(),
                            option.meetsEligibilityCondition(),
                            option.minValue(),
                            option.maxValue()))
                    .toList());
            replacements.add(question);
        }
        scheme.setEligibilityQuestions(replacements);
    }

    private void validateEligibilityConfiguration(Scheme scheme) {
        if (scheme.getSchemeCategory() != null) {
            String trimmedCat = scheme.getSchemeCategory().trim();
            if (trimmedCat.length() > 100) {
                invalidConfiguration("Scheme category must be at most 100 characters");
            }
            scheme.setSchemeCategory(trimmedCat.isEmpty() ? null : trimmedCat);
        }
        if (scheme.getBudget() != null) {
            if (scheme.getBudget().signum() < 0) {
                invalidConfiguration("Scheme budget must be zero or greater");
            }
            if (scheme.getBudget().stripTrailingZeros().scale() > 2) {
                invalidConfiguration("Scheme budget supports up to two decimal places");
            }
        }
        if (scheme.getMinimumGrantAmount() != null) {
            if (scheme.getMinimumGrantAmount().signum() < 0) {
                invalidConfiguration("Minimum grant amount must be zero or greater");
            }
            if (scheme.getMinimumGrantAmount().stripTrailingZeros().scale() > 2) {
                invalidConfiguration("Minimum grant amount supports up to two decimal places");
            }
        }
        if (scheme.getMaximumGrantAmount() != null) {
            if (scheme.getMaximumGrantAmount().signum() < 0) {
                invalidConfiguration("Maximum grant amount must be zero or greater");
            }
            if (scheme.getMaximumGrantAmount().stripTrailingZeros().scale() > 2) {
                invalidConfiguration("Maximum grant amount supports up to two decimal places");
            }
        }
        if (scheme.getMinimumGrantAmount() != null && scheme.getMaximumGrantAmount() != null) {
            if (scheme.getMaximumGrantAmount().compareTo(scheme.getMinimumGrantAmount()) < 0) {
                invalidConfiguration("Maximum grant amount must be greater than or equal to minimum grant amount");
            }
        }
        if (scheme.getApplicationStartDate() != null && scheme.getApplicationEndDate() != null) {
            if (scheme.getApplicationStartDate().isAfter(scheme.getApplicationEndDate())) {
                invalidConfiguration("Application start date must not be after application end date");
            }
        }

        // Level 3: Required documents
        scheme.setRequiredDocuments(normalizeStringSet(scheme.getRequiredDocuments(), 100, "Required document name"));

        // Level 1: Configurable Mandatory Eligibility Rules (no hardcoded universal rules)
        if (scheme.getMinimumAge() != null && scheme.getMinimumAge() < 0) {
            invalidConfiguration("Minimum age must be zero or greater");
        }
        if (scheme.getMaximumAge() != null && scheme.getMaximumAge() < 0) {
            invalidConfiguration("Maximum age must be zero or greater");
        }
        if (scheme.getMinimumAge() != null && scheme.getMaximumAge() != null
                && scheme.getMaximumAge() < scheme.getMinimumAge()) {
            invalidConfiguration("Minimum and maximum ages must be valid and ordered");
        }
        if (scheme.getMaximumAnnualIncome() != null) {
            if (scheme.getMaximumAnnualIncome().signum() < 0) {
                invalidConfiguration("Maximum annual income must be zero or greater");
            }
            if (scheme.getMaximumAnnualIncome().stripTrailingZeros().scale() > 2
                    || scheme.getMaximumAnnualIncome().precision()
                            - scheme.getMaximumAnnualIncome().scale() > 10) {
                invalidConfiguration("Maximum annual income supports up to two decimal places");
            }
        }
        scheme.setEligibleCategories(normalizeStringSet(scheme.getEligibleCategories(), 50, "Eligible category"));
        scheme.setEligibleStates(normalizeStringSet(scheme.getEligibleStates(), 100, "Eligible state"));
        scheme.setEligibleDistricts(normalizeStringSet(scheme.getEligibleDistricts(), 100, "Eligible district"));
        scheme.setMandatoryRules(validateAndNormalizeMandatoryRules(scheme.getMandatoryRules()));

        // Level 2: Configurable Weighted Questionnaire
        if (scheme.getEligibilityQuestions() == null
                || scheme.getEligibilityQuestions().isEmpty()) {
            invalidConfiguration("At least one weighted questionnaire question is required");
        }

        BigDecimal maximumPoints = BigDecimal.ZERO;
        for (SchemeEligibilityQuestion question : scheme.getEligibilityQuestions()) {
            if (question == null || question.getQuestionText() == null
                    || question.getQuestionText().isBlank()
                    || question.getQuestionText().length() > 500) {
                invalidConfiguration("Each eligibility question needs valid question text");
            }
            String type = question.getQuestionType() == null
                    ? ""
                    : question.getQuestionType().trim().toUpperCase(Locale.ROOT);
            if (!VALID_QUESTION_TYPES.contains(type)) {
                invalidConfiguration("Unsupported question type: " + question.getQuestionType());
            }
            if (question.getWeight() != null) {
                if (question.getWeight().signum() < 0
                        || question.getWeight().stripTrailingZeros().scale() > 2) {
                    invalidConfiguration("Question weight must be zero or greater with up to two decimal places");
                }
            }

            List<SchemeEligibilityQuestion.AnswerOption> options = question.getAnswerOptions();
            if ("NUMERIC_RANGE".equals(type)) {
                if (options == null || options.isEmpty()) {
                    invalidConfiguration("NUMERIC_RANGE questions need at least one scoring band");
                }
            } else {
                if (options == null || options.size() < 2) {
                    invalidConfiguration("Each eligibility question needs at least two options");
                }
            }

            Set<String> optionValues = new HashSet<>();
            BigDecimal computedMax = BigDecimal.ZERO;
            for (SchemeEligibilityQuestion.AnswerOption option : options) {
                if (option == null || option.value() == null || option.value().isBlank()
                        || option.value().length() > 100
                        || option.label() == null || option.label().isBlank()
                        || option.label().length() > 200
                        || option.points() == null || option.points().signum() < 0
                        || option.points().stripTrailingZeros().scale() > 2
                        || option.points().precision() - option.points().scale() > 10) {
                    invalidConfiguration(
                            "Answer options need a value, label, and non-negative points");
                }
                if (!optionValues.add(option.value().trim().toLowerCase(Locale.ROOT))) {
                    invalidConfiguration("Answer option values must be unique per question");
                }
                if ("NUMERIC_RANGE".equals(type)) {
                    if (option.minValue() == null && option.maxValue() == null) {
                        invalidConfiguration("NUMERIC_RANGE bands must define a minimum or maximum value");
                    }
                    if (option.minValue() != null && option.maxValue() != null
                            && option.maxValue().compareTo(option.minValue()) < 0) {
                        invalidConfiguration("NUMERIC_RANGE maximum value must be greater than or equal to minimum value");
                    }
                }
                if (question.getWeight() != null && option.points().compareTo(question.getWeight()) > 0) {
                    invalidConfiguration("Option points cannot exceed the question's configured weight");
                }
                if ("MULTI_SELECT".equals(type)) {
                    computedMax = computedMax.add(option.points());
                } else {
                    computedMax = computedMax.max(option.points());
                }
            }
            if ("YES_NO".equals(type)
                    && (options.size() != 2
                    || !optionValues.contains("yes")
                    || !optionValues.contains("no"))) {
                invalidConfiguration("YES_NO questions must have YES and NO answer values");
            }
            BigDecimal questionMax = question.getWeight() != null ? question.getWeight() : computedMax;
            if ("MULTI_SELECT".equals(type) && question.getWeight() != null && computedMax.compareTo(question.getWeight()) > 0) {
                // Multi-select caps earned points at weight during evaluation; weight remains the question max
                questionMax = question.getWeight();
            }
            maximumPoints = maximumPoints.add(questionMax);
        }

        if (maximumPoints.signum() <= 0) {
            invalidConfiguration("Questionnaire options must offer a positive total score");
        }

        if (scheme.getTotalScore() != null) {
            if (scheme.getTotalScore().signum() <= 0
                    || scheme.getTotalScore().stripTrailingZeros().scale() > 2) {
                invalidConfiguration("Configured total score must be greater than zero");
            }
            if (maximumPoints.compareTo(scheme.getTotalScore()) != 0) {
                invalidConfiguration(
                        "Sum of question weights/maximum scores (" + maximumPoints.stripTrailingZeros().toPlainString()
                                + ") must equal the configured total score ("
                                + scheme.getTotalScore().stripTrailingZeros().toPlainString() + ")");
            }
        } else {
            scheme.setTotalScore(maximumPoints);
        }

        BigDecimal effectiveTotalScore = scheme.getTotalScore();
        if (scheme.getMinimumEligibilityScore() != null) {
            if (scheme.getMinimumEligibilityScore().signum() < 0
                    || scheme.getMinimumEligibilityScore().stripTrailingZeros().scale() > 2
                    || scheme.getMinimumEligibilityScore().compareTo(effectiveTotalScore) > 0) {
                invalidConfiguration("Minimum eligibility score must be between 0 and the configured total score");
            }
            BigDecimal computedPct = scheme.getMinimumEligibilityScore()
                    .multiply(BigDecimal.valueOf(100))
                    .divide(effectiveTotalScore, 2, RoundingMode.HALF_UP);
            scheme.setEligibilityThreshold(computedPct);
        } else {
            if (scheme.getEligibilityThreshold() == null
                    || scheme.getEligibilityThreshold().compareTo(BigDecimal.ZERO) < 0
                    || scheme.getEligibilityThreshold().compareTo(BigDecimal.valueOf(100)) > 0
                    || scheme.getEligibilityThreshold().stripTrailingZeros().scale() > 2) {
                invalidConfiguration("Eligibility threshold must be between 0 and 100");
            }
            scheme.setMinimumEligibilityScore(
                    effectiveTotalScore.multiply(scheme.getEligibilityThreshold())
                            .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP));
        }
    }

    private Set<String> normalizeStringSet(Set<String> values, int maxLength, String fieldLabel) {
        Set<String> normalized = new LinkedHashSet<>();
        Set<String> seenKeys = new HashSet<>();
        if (values == null) {
            return normalized;
        }
        for (String item : values) {
            if (item == null || item.isBlank()) continue;
            String trimmed = item.trim();
            if (trimmed.length() > maxLength) {
                invalidConfiguration(fieldLabel + " must be at most " + maxLength + " characters");
            }
            if (seenKeys.add(trimmed.toLowerCase(Locale.ROOT))) {
                normalized.add(trimmed);
            }
        }
        return normalized;
    }

    private List<MandatoryEligibilityRule> validateAndNormalizeMandatoryRules(List<MandatoryEligibilityRule> rules) {
        if (rules == null || rules.isEmpty()) {
            return List.of();
        }
        List<MandatoryEligibilityRule> normalized = new ArrayList<>();
        Set<String> keys = new HashSet<>();
        int index = 1;
        for (MandatoryEligibilityRule rule : rules) {
            if (rule == null || rule.ruleName() == null || rule.ruleName().isBlank()) {
                invalidConfiguration("Each scheme-specific mandatory rule needs a rule name");
            }
            String ruleName = rule.ruleName().trim();
            if (ruleName.length() > 150) {
                invalidConfiguration("Mandatory rule name must be at most 150 characters");
            }
            String type = rule.ruleType() == null
                    ? "BOOLEAN"
                    : rule.ruleType().trim().toUpperCase(Locale.ROOT);
            if (!VALID_MANDATORY_RULE_TYPES.contains(type)) {
                invalidConfiguration("Unsupported mandatory rule type: " + rule.ruleType());
            }
            String rawKey = (rule.ruleKey() != null && !rule.ruleKey().isBlank())
                    ? rule.ruleKey().trim()
                    : ruleName.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "_").replaceAll("^_|_$", "");
            if (rawKey.isBlank()) {
                rawKey = "rule_" + index;
            }
            if (!keys.add(rawKey.toLowerCase(Locale.ROOT))) {
                invalidConfiguration("Mandatory rule keys must be unique per scheme");
            }

            if ("NUMBER_MAX".equals(type) && rule.maxValue() == null) {
                invalidConfiguration("NUMBER_MAX mandatory rule \"" + ruleName + "\" requires a maximum value");
            }
            if ("NUMBER_MIN".equals(type) && rule.minValue() == null) {
                invalidConfiguration("NUMBER_MIN mandatory rule \"" + ruleName + "\" requires a minimum value");
            }
            if ("NUMBER_RANGE".equals(type)) {
                if (rule.minValue() == null && rule.maxValue() == null) {
                    invalidConfiguration("NUMBER_RANGE mandatory rule \"" + ruleName + "\" requires min or max value");
                }
                if (rule.minValue() != null && rule.maxValue() != null
                        && rule.maxValue().compareTo(rule.minValue()) < 0) {
                    invalidConfiguration("NUMBER_RANGE mandatory rule \"" + ruleName + "\" has max < min");
                }
            }
            List<String> normalizedOptions = rule.options() == null
                    ? List.of()
                    : rule.options().stream()
                            .filter(Objects::nonNull)
                            .map(String::trim)
                            .filter(s -> !s.isEmpty())
                            .distinct()
                            .toList();
            if ("SELECT".equals(type) && normalizedOptions.isEmpty()
                    && (rule.expectedValue() == null || rule.expectedValue().isBlank())) {
                invalidConfiguration("SELECT mandatory rule \"" + ruleName + "\" requires options or an expected value");
            }

            String expectedValue = rule.expectedValue() == null ? null : rule.expectedValue().trim();
            if ("BOOLEAN".equals(type) && (expectedValue == null || expectedValue.isBlank())) {
                expectedValue = "YES";
            }

            normalized.add(new MandatoryEligibilityRule(
                    rawKey,
                    ruleName,
                    rule.description() == null ? null : rule.description().trim(),
                    type,
                    expectedValue,
                    rule.minValue(),
                    rule.maxValue(),
                    normalizedOptions,
                    rule.failureReason() == null ? null : rule.failureReason().trim(),
                    rule.required()));
            index++;
        }
        return normalized;
    }

    private void invalidConfiguration(String message) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    public void deleteScheme(Long id) {
        Scheme scheme = getSchemeById(id);
        schemeRepository.delete(scheme);
    }
}
