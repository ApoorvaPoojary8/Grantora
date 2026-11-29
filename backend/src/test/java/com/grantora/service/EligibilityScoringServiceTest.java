package com.grantora.service;

import com.grantora.dto.ApplicationDocumentResponse;
import com.grantora.dto.EligibilityAnswer;
import com.grantora.dto.EligibilityEvaluationResult;
import com.grantora.dto.MandatoryEligibilityRule;
import com.grantora.dto.MandatoryRuleResponse;
import com.grantora.entity.AnswerOptionListConverter;
import com.grantora.entity.Beneficiary;
import com.grantora.entity.EligibilityAnswerListConverter;
import com.grantora.entity.EligibilityEvaluationResultConverter;
import com.grantora.entity.MandatoryRuleListConverter;
import com.grantora.entity.MandatoryRuleResponseListConverter;
import com.grantora.entity.Scheme;
import com.grantora.entity.SchemeEligibilityQuestion;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class EligibilityScoringServiceTest {

    private final EligibilityScoringService scoringService =
            new EligibilityScoringService();
    private final LocalDate today = LocalDate.of(2026, 1, 1);

    @Test
    void allThreeLevelsPassProducesReadyForVerification() throws Exception {
        Scheme scheme = configuredScheme();
        Beneficiary beneficiary = completeBeneficiary();
        List<EligibilityAnswer> answers = List.of(
                answer(1, "YES"),
                answer(2, "YES"),
                answer(3, "YES"),
                answer(4, "YES"),
                answer(5, "NO"));

        EligibilityEvaluationResult result = scoringService.evaluate(
                42L, scheme, beneficiary, answers, List.of(), List.of(), today);

        assertEquals("READY_FOR_VERIFICATION", result.eligibilityStatus());
        assertEquals("PASS", result.mandatoryLevelStatus());
        assertEquals("PASS", result.questionnaireLevelStatus());
        assertEquals("COMPLETE", result.documentLevelStatus());
        assertEquals(new BigDecimal("80.00"), result.scoreOutOf100());
        assertEquals(new BigDecimal("80"), result.pointsEarned());
        assertEquals(new BigDecimal("100"), result.maximumAvailablePoints());
        assertEquals(new BigDecimal("80"), result.eligibilityThreshold());
        assertEquals(42L, result.applicationId());
        assertEquals(5, result.customQuestionResults().size());
        assertNotNull(result.evaluatedAt());
    }

    @Test
    void mandatoryFailureOverridesHighScoreAndMissingDocsWithIneligible() throws Exception {
        Scheme scheme = configuredScheme();
        scheme.setRequiredDocuments(Set.of("Income Certificate"));
        Beneficiary beneficiary = completeBeneficiary();
        beneficiary.setCategory("UNLISTED");
        List<EligibilityAnswer> answers = List.of(
                answer(1, "YES"),
                answer(2, "YES"),
                answer(3, "YES"),
                answer(4, "YES"),
                answer(5, "YES"));

        EligibilityEvaluationResult result = scoringService.evaluate(
                7L, scheme, beneficiary, answers, List.of(), List.of(), today);

        assertEquals("INELIGIBLE", result.eligibilityStatus());
        assertEquals("FAIL", result.mandatoryLevelStatus());
        assertEquals(new BigDecimal("100.00"), result.scoreOutOf100());
        assertEquals(1, result.failedCriteria().size());
    }

    @Test
    void locationCriteriaAndSchemeSpecificMandatoryRulesAreEvaluated() throws Exception {
        Scheme scheme = configuredScheme();
        scheme.setEligibleStates(Set.of("Maharashtra"));
        scheme.setEligibleDistricts(Set.of("Pune"));
        scheme.setMandatoryRules(List.of(
                new MandatoryEligibilityRule(
                        "land_limit", "Landholding Limit", "Must hold at most 2 hectares",
                        "NUMBER_MAX", null, null, new BigDecimal("2.0"), List.of(),
                        "Landholding exceeds 2 hectares", true),
                new MandatoryEligibilityRule(
                        "first_time", "First-time Applicant", "Must be first-time applicant",
                        "BOOLEAN", "YES", null, null, List.of(),
                        "Only first-time applicants qualify", true)));

        Beneficiary beneficiary = completeBeneficiary();
        beneficiary.setState("Maharashtra");
        beneficiary.setDistrict("Pune");

        List<EligibilityAnswer> answers = List.of(
                answer(1, "YES"), answer(2, "YES"), answer(3, "YES"), answer(4, "YES"), answer(5, "YES"));

        // Passing mandatory responses
        EligibilityEvaluationResult passResult = scoringService.evaluate(
                101L, scheme, beneficiary, answers,
                List.of(new MandatoryRuleResponse("land_limit", "1.5"),
                        new MandatoryRuleResponse("first_time", "YES")),
                List.of(), today);
        assertEquals("READY_FOR_VERIFICATION", passResult.eligibilityStatus());
        assertEquals("PASS", passResult.mandatoryLevelStatus());

        // Failing custom rule + wrong district
        beneficiary.setDistrict("Mumbai");
        EligibilityEvaluationResult failResult = scoringService.evaluate(
                102L, scheme, beneficiary, answers,
                List.of(new MandatoryRuleResponse("land_limit", "3.0"),
                        new MandatoryRuleResponse("first_time", "YES")),
                List.of(), today);
        assertEquals("INELIGIBLE", failResult.eligibilityStatus());
        assertEquals("FAIL", failResult.mandatoryLevelStatus());
        assertEquals(2, failResult.failedCriteria().size());
        assertTrue(failResult.failedCriteria().stream().anyMatch(m -> m.contains("Location Criteria")));
        assertTrue(failResult.failedCriteria().stream().anyMatch(m -> m.contains("Landholding exceeds 2 hectares")));
    }

    @Test
    void optionalAgeCriteriaWhenNotConfiguredDoesNotFailMandatoryLevel() throws Exception {
        Scheme scheme = configuredScheme();
        scheme.setMinimumAge(null);
        scheme.setMaximumAge(null);
        Beneficiary beneficiary = completeBeneficiary();
        beneficiary.setDateOfBirth(null);

        List<EligibilityAnswer> answers = List.of(
                answer(1, "YES"), answer(2, "YES"), answer(3, "YES"), answer(4, "YES"), answer(5, "YES"));

        EligibilityEvaluationResult result = scoringService.evaluate(
                103L, scheme, beneficiary, answers, List.of(), List.of(), today);

        assertEquals("READY_FOR_VERIFICATION", result.eligibilityStatus());
        assertEquals("PASS", result.mandatoryLevelStatus());
    }

    @Test
    void scoreBelowConfiguredMinimumProducesNotEligibleScore() throws Exception {
        Scheme scheme = configuredScheme();
        scheme.setRequiredDocuments(Set.of("Income Certificate"));
        Beneficiary beneficiary = completeBeneficiary();
        List<EligibilityAnswer> answers = List.of(
                answer(1, "YES"),
                answer(2, "YES"),
                answer(3, "YES"),
                answer(4, "NO"),
                answer(5, "NO"));

        EligibilityEvaluationResult result = scoringService.evaluate(
                8L, scheme, beneficiary, answers, List.of(), List.of(), today);

        assertEquals("NOT_ELIGIBLE_SCORE", result.eligibilityStatus());
        assertEquals("PASS", result.mandatoryLevelStatus());
        assertEquals("FAIL", result.questionnaireLevelStatus());
        assertEquals(new BigDecimal("60.00"), result.scoreOutOf100());
        assertEquals(0, result.failedCriteria().size());
    }

    @Test
    void missingMandatoryProfileFieldCausesMandatoryFailAndIneligible() throws Exception {
        Scheme scheme = configuredScheme();
        Beneficiary beneficiary = completeBeneficiary();
        beneficiary.setDateOfBirth(null);
        List<EligibilityAnswer> answers = List.of(
                answer(1, "YES"),
                answer(2, "YES"),
                answer(3, "YES"),
                answer(4, "YES"),
                answer(5, "YES"));

        EligibilityEvaluationResult result = scoringService.evaluate(
                9L, scheme, beneficiary, answers, List.of(), List.of(), today);

        assertEquals("INELIGIBLE", result.eligibilityStatus());
        assertEquals("FAIL", result.mandatoryLevelStatus());
        assertEquals(1, result.failedCriteria().size());
    }

    @Test
    void supportsArbitraryQuestionCountMultiSelectNumericRangeAndCustomTotalScore() throws Exception {
        Scheme scheme = new Scheme();
        scheme.setEligibleCategories(Set.of("GENERAL"));
        scheme.setTotalScore(new BigDecimal("50"));
        scheme.setMinimumEligibilityScore(new BigDecimal("35"));

        SchemeEligibilityQuestion q1 = new SchemeEligibilityQuestion();
        setQuestionId(q1, 1L);
        q1.setQuestionText("Select project impact areas");
        q1.setQuestionType("MULTI_SELECT");
        q1.setWeight(new BigDecimal("20"));
        q1.setRequired(true);
        q1.setAnswerOptions(List.of(
                new SchemeEligibilityQuestion.AnswerOption("JOBS", "Job Creation", new BigDecimal("10"), true),
                new SchemeEligibilityQuestion.AnswerOption("GREEN", "Clean Energy", new BigDecimal("10"), true),
                new SchemeEligibilityQuestion.AnswerOption("WOMEN", "Women Empowerment", new BigDecimal("10"), true)));

        SchemeEligibilityQuestion q2 = new SchemeEligibilityQuestion();
        setQuestionId(q2, 2L);
        q2.setQuestionText("Years of operational experience");
        q2.setQuestionType("NUMERIC_RANGE");
        q2.setWeight(new BigDecimal("30"));
        q2.setRequired(true);
        q2.setAnswerOptions(List.of(
                new SchemeEligibilityQuestion.AnswerOption("B1", "0-2 years", new BigDecimal("10"), false, BigDecimal.ZERO, BigDecimal.valueOf(2)),
                new SchemeEligibilityQuestion.AnswerOption("B2", "3+ years", new BigDecimal("30"), true, BigDecimal.valueOf(3), BigDecimal.valueOf(100))));

        scheme.setEligibilityQuestions(List.of(q1, q2));
        Beneficiary beneficiary = completeBeneficiary();

        // q1 selects 3 options (30 pts raw, capped at weight 20) + q2 input "4" (30 pts) -> 50/50
        EligibilityEvaluationResult pass = scoringService.evaluate(
                201L, scheme, beneficiary,
                List.of(
                        new EligibilityAnswer(1L, "JOBS,GREEN,WOMEN", List.of("JOBS", "GREEN", "WOMEN")),
                        new EligibilityAnswer(2L, "4")),
                List.of(), List.of(), today);
        assertEquals("READY_FOR_VERIFICATION", pass.eligibilityStatus());
        assertEquals(new BigDecimal("50"), pass.pointsEarned());
        assertEquals(new BigDecimal("50"), pass.maximumAvailablePoints());
        assertEquals(new BigDecimal("35"), pass.minimumEligibilityScore());

        // q1 selects 1 option (10 pts) + q2 input "1" (10 pts) -> 20/50 < 35
        EligibilityEvaluationResult fail = scoringService.evaluate(
                202L, scheme, beneficiary,
                List.of(
                        new EligibilityAnswer(1L, "JOBS", List.of("JOBS")),
                        new EligibilityAnswer(2L, "1")),
                List.of(), List.of(), today);
        assertEquals("NOT_ELIGIBLE_SCORE", fail.eligibilityStatus());
        assertEquals(new BigDecimal("20"), fail.pointsEarned());
    }

    @Test
    void persistedEligibilityJsonValuesRoundTrip() throws Exception {
        Scheme scheme = configuredScheme();
        List<MandatoryEligibilityRule> rules = List.of(
                new MandatoryEligibilityRule("r1", "Rule 1", "Desc", "BOOLEAN", "YES", null, null, List.of(), "Failed", true));
        scheme.setMandatoryRules(rules);
        List<MandatoryRuleResponse> ruleResponses = List.of(new MandatoryRuleResponse("r1", "YES"));

        EligibilityEvaluationResult evaluation = scoringService.evaluate(
                11L,
                scheme,
                completeBeneficiary(),
                List.of(answer(1, "YES")),
                ruleResponses,
                List.of(),
                today);

        EligibilityEvaluationResultConverter evaluationConverter =
                new EligibilityEvaluationResultConverter();
        EligibilityAnswerListConverter answerConverter =
                new EligibilityAnswerListConverter();
        AnswerOptionListConverter optionConverter = new AnswerOptionListConverter();
        MandatoryRuleListConverter ruleConverter = new MandatoryRuleListConverter();
        MandatoryRuleResponseListConverter respConverter = new MandatoryRuleResponseListConverter();

        List<EligibilityAnswer> answers = List.of(answer(1, "YES"));
        List<SchemeEligibilityQuestion.AnswerOption> options =
                scheme.getEligibilityQuestions().get(0).getAnswerOptions();

        assertEquals(evaluation, evaluationConverter.convertToEntityAttribute(
                evaluationConverter.convertToDatabaseColumn(evaluation)));
        assertEquals(answers, answerConverter.convertToEntityAttribute(
                answerConverter.convertToDatabaseColumn(answers)));
        assertEquals(options, optionConverter.convertToEntityAttribute(
                optionConverter.convertToDatabaseColumn(options)));
        assertEquals(rules, ruleConverter.convertToEntityAttribute(
                ruleConverter.convertToDatabaseColumn(rules)));
        assertEquals(ruleResponses, respConverter.convertToEntityAttribute(
                respConverter.convertToDatabaseColumn(ruleResponses)));
    }

    @Test
    void missingRequiredDocumentsProducesDocumentsPendingAndSnapshotReEvalRecovers() throws Exception {
        Scheme scheme = configuredScheme();
        scheme.setRequiredDocuments(Set.of("Aadhaar Card", "Income Certificate"));
        Beneficiary beneficiary = completeBeneficiary();
        List<EligibilityAnswer> answers = List.of(
                answer(1, "YES"), answer(2, "YES"), answer(3, "YES"), answer(4, "YES"), answer(5, "YES"));

        List<ApplicationDocumentResponse> uploaded = List.of(
                new ApplicationDocumentResponse(1L, "aadhaar.pdf", "application/pdf", 1024L, "User", LocalDateTime.now(), "Aadhaar Card"));

        EligibilityEvaluationResult pending = scoringService.evaluate(
                55L, scheme, beneficiary, answers, uploaded, today);

        assertEquals("DOCUMENTS_PENDING", pending.eligibilityStatus());
        assertEquals("PASS", pending.mandatoryLevelStatus());
        assertEquals("PASS", pending.questionnaireLevelStatus());
        assertEquals("INCOMPLETE", pending.documentLevelStatus());
        assertEquals(1, pending.missingDocuments().size());
        assertTrue(pending.missingDocuments().contains("Income Certificate"));

        // Now upload missing document and re-evaluate from stored snapshot
        List<ApplicationDocumentResponse> completeDocs = List.of(
                new ApplicationDocumentResponse(1L, "aadhaar.pdf", "application/pdf", 1024L, "User", LocalDateTime.now(), "Aadhaar Card"),
                new ApplicationDocumentResponse(2L, "income.pdf", "application/pdf", 2048L, "User", LocalDateTime.now(), "Income Certificate"));

        EligibilityEvaluationResult ready = scoringService.reEvaluateDocumentsFromSnapshot(pending, completeDocs);
        assertEquals("READY_FOR_VERIFICATION", ready.eligibilityStatus());
        assertEquals("COMPLETE", ready.documentLevelStatus());
        assertTrue(ready.missingDocuments().isEmpty());
    }

    @Test
    void weightedScoringCalculatesConfiguredPointsAccurately() throws Exception {
        Scheme scheme = new Scheme();
        scheme.setMinimumAge(18);
        scheme.setMaximumAge(60);
        scheme.setMaximumAnnualIncome(new BigDecimal("150000"));
        scheme.setEligibleCategories(Set.of("GENERAL"));
        scheme.setTotalScore(new BigDecimal("100"));
        scheme.setMinimumEligibilityScore(new BigDecimal("60"));

        // Example weights: 30, 25, 20, 15, 10 = 100 total points
        List<SchemeEligibilityQuestion> questions = new ArrayList<>();
        int[] weights = {30, 25, 20, 15, 10};
        for (long i = 1; i <= 5; i++) {
            SchemeEligibilityQuestion q = new SchemeEligibilityQuestion();
            setQuestionId(q, i);
            q.setQuestionText("Criterion " + i);
            q.setQuestionType("YES_NO");
            q.setWeight(BigDecimal.valueOf(weights[(int) i - 1]));
            q.setRequired(true);
            q.setAnswerOptions(List.of(
                    new SchemeEligibilityQuestion.AnswerOption("YES", "Yes", BigDecimal.valueOf(weights[(int) i - 1]), true),
                    new SchemeEligibilityQuestion.AnswerOption("NO", "No", BigDecimal.ZERO, false)));
            questions.add(q);
        }
        scheme.setEligibilityQuestions(questions);

        Beneficiary beneficiary = completeBeneficiary();
        // Answers: Q1: 30, Q2: 25, Q3: 0, Q4: 15, Q5: 0 -> 70 / 100 >= 60
        List<EligibilityAnswer> answers = List.of(
                answer(1, "YES"), answer(2, "YES"), answer(3, "NO"), answer(4, "YES"), answer(5, "NO"));

        EligibilityEvaluationResult result = scoringService.evaluate(
                57L, scheme, beneficiary, answers, List.of(), List.of(), today);

        assertEquals(new BigDecimal("70.00"), result.scoreOutOf100());
        assertEquals(new BigDecimal("70"), result.pointsEarned());
        assertEquals(new BigDecimal("100"), result.maximumAvailablePoints());
        assertEquals("READY_FOR_VERIFICATION", result.eligibilityStatus());
    }

    private Scheme configuredScheme() throws Exception {
        Scheme scheme = new Scheme();
        scheme.setMinimumAge(18);
        scheme.setMaximumAge(65);
        scheme.setMaximumAnnualIncome(new BigDecimal("100000"));
        scheme.setEligibleCategories(Set.of("GENERAL"));
        scheme.setEligibilityThreshold(new BigDecimal("80"));

        List<SchemeEligibilityQuestion> questions = new ArrayList<>();
        for (long id = 1; id <= 5; id++) {
            SchemeEligibilityQuestion question = new SchemeEligibilityQuestion();
            setQuestionId(question, id);
            question.setQuestionText("Question " + id);
            question.setQuestionType("YES_NO");
            question.setWeight(new BigDecimal("20"));
            question.setRequired(true);
            question.setAnswerOptions(List.of(
                    new SchemeEligibilityQuestion.AnswerOption(
                            "YES", "Yes", new BigDecimal("20"), true),
                    new SchemeEligibilityQuestion.AnswerOption(
                            "NO", "No", BigDecimal.ZERO, false)));
            questions.add(question);
        }
        scheme.setEligibilityQuestions(questions);
        return scheme;
    }

    private Beneficiary completeBeneficiary() {
        Beneficiary beneficiary = new Beneficiary();
        beneficiary.setDateOfBirth(LocalDate.of(1996, 1, 1));
        beneficiary.setAnnualIncome(new BigDecimal("50000"));
        beneficiary.setCategory("general");
        return beneficiary;
    }

    private EligibilityAnswer answer(long questionId, String value) {
        return new EligibilityAnswer(questionId, value);
    }

    private void setQuestionId(SchemeEligibilityQuestion question, long id)
            throws Exception {
        Field idField = SchemeEligibilityQuestion.class.getDeclaredField("id");
        idField.setAccessible(true);
        idField.set(question, id);
    }
}
