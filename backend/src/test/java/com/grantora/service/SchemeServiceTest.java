package com.grantora.service;

import com.grantora.dto.MandatoryEligibilityRule;
import com.grantora.entity.Scheme;
import com.grantora.entity.SchemeEligibilityQuestion;
import com.grantora.repository.SchemeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SchemeServiceTest {

    private SchemeRepository schemeRepository;
    private SchemeService schemeService;

    @BeforeEach
    void setUp() {
        schemeRepository = mock(SchemeRepository.class);
        schemeService = new SchemeService(schemeRepository);
    }

    private Scheme buildValidScheme() {
        Scheme scheme = new Scheme();
        scheme.setId(1L);
        scheme.setSchemeName("Youth Entrepreneurship Grant");
        scheme.setDescription("Support young innovators");
        scheme.setDepartment("Commerce");
        scheme.setSchemeCategory("Startup");
        scheme.setBudget(new BigDecimal("1000000.00"));
        scheme.setMinimumGrantAmount(new BigDecimal("10000.00"));
        scheme.setMaximumGrantAmount(new BigDecimal("50000.00"));
        scheme.setMinimumAge(18);
        scheme.setMaximumAge(35);
        scheme.setMaximumAnnualIncome(new BigDecimal("500000.00"));
        scheme.setEligibilityThreshold(new BigDecimal("75.00"));
        scheme.setEligibleCategories(Set.of("General", "OBC", "SC", "ST"));
        scheme.setRequiredDocuments(Set.of("Aadhaar Card", "Income Certificate"));
        scheme.setApplicationStartDate(LocalDate.of(2026, 1, 1));
        scheme.setApplicationEndDate(LocalDate.of(2026, 12, 31));
        scheme.setStatus("ACTIVE");

        List<SchemeEligibilityQuestion> questions = new ArrayList<>();
        for (int i = 1; i <= 5; i++) {
            SchemeEligibilityQuestion q = new SchemeEligibilityQuestion();
            q.setDisplayOrder(i);
            q.setQuestionText("Question " + i);
            q.setQuestionType("YES_NO");
            q.setRequired(true);
            q.setAnswerOptions(List.of(
                    new SchemeEligibilityQuestion.AnswerOption("YES", "Yes", new BigDecimal("20.00"), true),
                    new SchemeEligibilityQuestion.AnswerOption("NO", "No", BigDecimal.ZERO, false)
            ));
            questions.add(q);
        }
        scheme.setEligibilityQuestions(questions);
        return scheme;
    }

    @Test
    void getAllSchemesFiltersByStatusCategoryDepartmentAndSearch() {
        Scheme s1 = buildValidScheme();
        s1.setId(1L);
        s1.setSchemeName("Solar Subsidy Scheme");
        s1.setDepartment("Energy");
        s1.setSchemeCategory("Renewable");
        s1.setStatus("ACTIVE");

        Scheme s2 = buildValidScheme();
        s2.setId(2L);
        s2.setSchemeName("Farmer Irrigation Grant");
        s2.setDepartment("Agriculture");
        s2.setSchemeCategory("Farming");
        s2.setStatus("INACTIVE");

        when(schemeRepository.findAll()).thenReturn(List.of(s1, s2));

        // Test status
        List<Scheme> activeSchemes = schemeService.getAllSchemes(null, "ACTIVE", null, null);
        assertEquals(1, activeSchemes.size());
        assertEquals("Solar Subsidy Scheme", activeSchemes.get(0).getSchemeName());

        // Test category
        List<Scheme> farmingSchemes = schemeService.getAllSchemes(null, null, "Farming", null);
        assertEquals(1, farmingSchemes.size());
        assertEquals("Farmer Irrigation Grant", farmingSchemes.get(0).getSchemeName());

        // Test department
        List<Scheme> energySchemes = schemeService.getAllSchemes(null, null, null, "Energy");
        assertEquals(1, energySchemes.size());
        assertEquals("Solar Subsidy Scheme", energySchemes.get(0).getSchemeName());

        // Test search
        List<Scheme> searchResults = schemeService.getAllSchemes("Irrigation", null, null, null);
        assertEquals(1, searchResults.size());
        assertEquals("Farmer Irrigation Grant", searchResults.get(0).getSchemeName());
    }

    @Test
    void getSchemeByIdReturnsSchemeOrThrows() {
        Scheme scheme = buildValidScheme();
        when(schemeRepository.findById(1L)).thenReturn(Optional.of(scheme));
        when(schemeRepository.findById(999L)).thenReturn(Optional.empty());

        Scheme found = schemeService.getSchemeById(1L);
        assertEquals("Youth Entrepreneurship Grant", found.getSchemeName());

        assertThrows(RuntimeException.class, () -> schemeService.getSchemeById(999L));
    }

    @Test
    void createSchemeSavesValidatedSchemeWithAllNewFields() {
        Scheme scheme = buildValidScheme();
        when(schemeRepository.save(any(Scheme.class))).thenAnswer(inv -> inv.getArgument(0));

        Scheme created = schemeService.createScheme(scheme);

        assertNotNull(created);
        assertEquals("Startup", created.getSchemeCategory());
        assertEquals(new BigDecimal("1000000.00"), created.getBudget());
        assertEquals(new BigDecimal("10000.00"), created.getMinimumGrantAmount());
        assertEquals(2, created.getRequiredDocuments().size());
        verify(schemeRepository).save(scheme);
    }

    @Test
    void updateSchemeUpdatesExistingSchemeFields() {
        Scheme existing = buildValidScheme();
        existing.setId(1L);
        when(schemeRepository.findById(1L)).thenReturn(Optional.of(existing));
        when(schemeRepository.save(any(Scheme.class))).thenAnswer(inv -> inv.getArgument(0));

        Scheme updateData = buildValidScheme();
        updateData.setSchemeName("Updated Name");
        updateData.setSchemeCategory("Updated Category");
        updateData.setBudget(new BigDecimal("2000000.00"));
        updateData.setMinimumGrantAmount(new BigDecimal("15000.00"));
        updateData.setMaximumGrantAmount(new BigDecimal("60000.00"));
        updateData.setRequiredDocuments(Set.of("Aadhaar Card", "Bank Passbook"));

        Scheme updated = schemeService.updateScheme(1L, updateData);

        assertEquals("Updated Name", updated.getSchemeName());
        assertEquals("Updated Category", updated.getSchemeCategory());
        assertEquals(new BigDecimal("2000000.00"), updated.getBudget());
        assertEquals(new BigDecimal("15000.00"), updated.getMinimumGrantAmount());
        assertEquals(new BigDecimal("60000.00"), updated.getMaximumGrantAmount());
        assertTrue(updated.getRequiredDocuments().contains("Bank Passbook"));
        verify(schemeRepository).save(existing);
    }

    @Test
    void updateSchemeStatusUpdatesStatusCorrectly() {
        Scheme scheme = buildValidScheme();
        when(schemeRepository.findById(1L)).thenReturn(Optional.of(scheme));
        when(schemeRepository.save(any(Scheme.class))).thenAnswer(inv -> inv.getArgument(0));

        Scheme resultInactive = schemeService.updateSchemeStatus(1L, "INACTIVE");
        assertEquals("INACTIVE", resultInactive.getStatus());

        Scheme resultActive = schemeService.updateSchemeStatus(1L, "ACTIVE");
        assertEquals("ACTIVE", resultActive.getStatus());

        Scheme resultDraft = schemeService.updateSchemeStatus(1L, "DRAFT");
        assertEquals("DRAFT", resultDraft.getStatus());
    }

    @Test
    void updateSchemeStatusThrowsOnInvalidStatus() {
        Scheme scheme = buildValidScheme();
        when(schemeRepository.findById(1L)).thenReturn(Optional.of(scheme));

        ResponseStatusException ex1 = assertThrows(
                ResponseStatusException.class,
                () -> schemeService.updateSchemeStatus(1L, "UNKNOWN"));
        assertEquals(400, ex1.getStatusCode().value());

        ResponseStatusException ex2 = assertThrows(
                ResponseStatusException.class,
                () -> schemeService.updateSchemeStatus(1L, ""));
        assertEquals(400, ex2.getStatusCode().value());
    }

    @Test
    void validationRejectsNegativeBudget() {
        Scheme scheme = buildValidScheme();
        scheme.setBudget(new BigDecimal("-100.00"));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> schemeService.createScheme(scheme));
        assertTrue(ex.getReason().contains("budget"));
    }

    @Test
    void validationRejectsNegativeMinimumGrantAmount() {
        Scheme scheme = buildValidScheme();
        scheme.setMinimumGrantAmount(new BigDecimal("-50.00"));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> schemeService.createScheme(scheme));
        assertTrue(ex.getReason().contains("Minimum grant amount"));
    }

    @Test
    void validationRejectsMinGrantGreaterThanMaxGrant() {
        Scheme scheme = buildValidScheme();
        scheme.setMinimumGrantAmount(new BigDecimal("50000.00"));
        scheme.setMaximumGrantAmount(new BigDecimal("20000.00"));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> schemeService.createScheme(scheme));
        assertTrue(ex.getReason().contains("greater than or equal to minimum grant amount"));
    }

    @Test
    void validationRejectsStartDateAfterEndDate() {
        Scheme scheme = buildValidScheme();
        scheme.setApplicationStartDate(LocalDate.of(2026, 12, 31));
        scheme.setApplicationEndDate(LocalDate.of(2026, 1, 1));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> schemeService.createScheme(scheme));
        assertTrue(ex.getReason().contains("start date must not be after"));
    }

    @Test
    void validationNormalizesAndDeduplicatesRequiredDocuments() {
        Scheme scheme = buildValidScheme();
        Set<String> inputDocs = new java.util.LinkedHashSet<>();
        inputDocs.add("  Aadhaar Card  ");
        inputDocs.add("aadhaar card");
        inputDocs.add("PAN Card");
        inputDocs.add("");
        scheme.setRequiredDocuments(inputDocs);

        when(schemeRepository.save(any(Scheme.class))).thenAnswer(inv -> inv.getArgument(0));

        Scheme saved = schemeService.createScheme(scheme);
        assertEquals(2, saved.getRequiredDocuments().size());
        assertTrue(saved.getRequiredDocuments().stream().anyMatch(d -> d.equalsIgnoreCase("Aadhaar Card")));
        assertTrue(saved.getRequiredDocuments().stream().anyMatch(d -> d.equalsIgnoreCase("PAN Card")));
    }

    @Test
    void deleteSchemeDeletesOrThrows() {
        Scheme scheme = buildValidScheme();
        when(schemeRepository.findById(1L)).thenReturn(Optional.of(scheme));
        when(schemeRepository.findById(999L)).thenReturn(Optional.empty());

        schemeService.deleteScheme(1L);
        verify(schemeRepository).delete(scheme);

        assertThrows(RuntimeException.class, () -> schemeService.deleteScheme(999L));
    }

    @Test
    void supportsFlexibleQuestionCountOptionalMandatoryCriteriaAndCustomScores() {
        Scheme scheme = new Scheme();
        scheme.setSchemeName("Custom Flexible Scheme");
        scheme.setStatus("ACTIVE");
        scheme.setEligibleStates(Set.of("Maharashtra", "Karnataka"));
        scheme.setMandatoryRules(List.of(
                new MandatoryEligibilityRule(
                        null, "Registered Farmer", "Must hold farmer ID",
                        "BOOLEAN", "YES", null, null, List.of(),
                        "Farmer registration is mandatory", true)));
        scheme.setTotalScore(new BigDecimal("50"));
        scheme.setMinimumEligibilityScore(new BigDecimal("35"));

        List<SchemeEligibilityQuestion> questions = new ArrayList<>();
        int[] weights = {20, 30};
        for (int i = 0; i < 2; i++) {
            SchemeEligibilityQuestion q = new SchemeEligibilityQuestion();
            q.setQuestionText("Weighted Criterion " + (i + 1));
            q.setQuestionType("YES_NO");
            q.setWeight(BigDecimal.valueOf(weights[i]));
            q.setRequired(true);
            q.setAnswerOptions(List.of(
                    new SchemeEligibilityQuestion.AnswerOption("YES", "Yes", BigDecimal.valueOf(weights[i]), true),
                    new SchemeEligibilityQuestion.AnswerOption("NO", "No", BigDecimal.ZERO, false)));
            questions.add(q);
        }
        scheme.setEligibilityQuestions(questions);

        when(schemeRepository.save(any(Scheme.class))).thenAnswer(inv -> inv.getArgument(0));
        Scheme saved = schemeService.createScheme(scheme);

        assertEquals(2, saved.getEligibilityQuestions().size());
        assertEquals(new BigDecimal("50"), saved.getTotalScore());
        assertEquals(new BigDecimal("35"), saved.getMinimumEligibilityScore());
        assertEquals(new BigDecimal("70.00"), saved.getEligibilityThreshold());
        assertEquals(1, saved.getMandatoryRules().size());
        assertEquals("registered_farmer", saved.getMandatoryRules().get(0).ruleKey());
        assertEquals(2, saved.getEligibleStates().size());
    }

    @Test
    void rejectsTotalScoreMismatchWithQuestionWeights() {
        Scheme scheme = buildValidScheme();
        scheme.setTotalScore(new BigDecimal("150"));
        scheme.setMinimumEligibilityScore(new BigDecimal("100"));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> schemeService.createScheme(scheme));
        assertEquals(400, ex.getStatusCode().value());
        assertTrue(ex.getReason().contains("total score"));
    }
}
