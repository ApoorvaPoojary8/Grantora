package com.grantora.service;

import com.grantora.dto.ApplicationDocumentResponse;
import com.grantora.dto.EligibilityEvaluationResult;
import com.grantora.entity.ApplicationDocument;
import com.grantora.entity.Beneficiary;
import com.grantora.entity.GrantApplication;
import com.grantora.entity.GrantApplicationStatus;
import com.grantora.entity.Scheme;
import com.grantora.entity.User;
import com.grantora.repository.ApplicationDocumentRepository;
import com.grantora.repository.ApplicationVerificationRepository;
import com.grantora.repository.BeneficiaryRepository;
import com.grantora.repository.GrantApplicationRepository;
import com.grantora.repository.GrantApplicationStatusHistoryRepository;
import com.grantora.repository.SchemeRepository;
import com.grantora.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class GrantApplicationSubmissionEligibilityTest {

    private GrantApplicationRepository applicationRepository;
    private EligibilityScoringService eligibilityScoringService;
    private VerificationWorkflowService verificationWorkflowService;
    private ApplicationDocumentRepository documentRepository;
    private UserRepository userRepository;
    private GrantApplication application;
    private Scheme scheme;
    private User beneficiaryUser;
    private GrantApplicationService applicationService;

    @BeforeEach
    void setUp() throws Exception {
        applicationRepository = mock(GrantApplicationRepository.class);
        GrantApplicationStatusHistoryRepository statusHistoryRepository =
                mock(GrantApplicationStatusHistoryRepository.class);
        BeneficiaryRepository beneficiaryRepository = mock(BeneficiaryRepository.class);
        SchemeRepository schemeRepository = mock(SchemeRepository.class);
        eligibilityScoringService = mock(EligibilityScoringService.class);
        verificationWorkflowService = mock(VerificationWorkflowService.class);
        ApplicationVerificationRepository verificationRepository =
                mock(ApplicationVerificationRepository.class);
        documentRepository = mock(ApplicationDocumentRepository.class);
        userRepository = mock(UserRepository.class);

        applicationService = new GrantApplicationService(
                applicationRepository,
                statusHistoryRepository,
                beneficiaryRepository,
                schemeRepository,
                eligibilityScoringService,
                verificationWorkflowService,
                verificationRepository,
                documentRepository,
                userRepository);

        beneficiaryUser = new User();
        setId(beneficiaryUser, 10L);
        beneficiaryUser.setEmail("beneficiary@test.local");
        beneficiaryUser.setFullName("Test Beneficiary");
        Beneficiary beneficiary = new Beneficiary();
        beneficiary.setUser(beneficiaryUser);

        scheme = new Scheme();
        scheme.setId(5L);
        scheme.setSchemeName("Test Scheme");
        scheme.setStatus("ACTIVE");
        scheme.setRequiredDocuments(Set.of("Income Certificate"));

        application = new GrantApplication();
        setId(application, 42L);
        application.setBeneficiary(beneficiary);
        application.setScheme(scheme);
        application.setApplicationDetails("Application details");
        application.setRequestedAmount(new BigDecimal("5000.00"));
        application.setStatus(GrantApplicationStatus.DRAFT);
        application.setEligibilityAnswers(List.of());

        when(applicationRepository.findByIdForUpdate(42L)).thenReturn(Optional.of(application));
        when(applicationRepository.saveAndFlush(any(GrantApplication.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(applicationRepository.save(any(GrantApplication.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findByEmail("beneficiary@test.local"))
                .thenReturn(Optional.of(beneficiaryUser));
    }

    @Test
    void ineligibleApplicationIsMarkedIneligibleAndBlockedFromVerification() {
        when(eligibilityScoringService.evaluate(any(), any(), any(), any(), anyList()))
                .thenReturn(evaluation("INELIGIBLE", List.of()));

        var response = applicationService.submitDraft(42L, "beneficiary@test.local");

        assertEquals(GrantApplicationStatus.INELIGIBLE, response.status());
        assertEquals(GrantApplicationStatus.INELIGIBLE, application.getStatus());
        verify(verificationWorkflowService, never()).submit(any(), any());
    }

    @Test
    void lowScoreApplicationIsMarkedNotEligibleScoreAndBlockedFromVerification() {
        when(eligibilityScoringService.evaluate(any(), any(), any(), any(), anyList()))
                .thenReturn(evaluation("NOT_ELIGIBLE_SCORE", List.of()));

        var response = applicationService.submitDraft(42L, "beneficiary@test.local");

        assertEquals(GrantApplicationStatus.NOT_ELIGIBLE_SCORE, response.status());
        assertEquals(GrantApplicationStatus.NOT_ELIGIBLE_SCORE, application.getStatus());
        verify(verificationWorkflowService, never()).submit(any(), any());
    }

    @Test
    void missingDocumentsMarksApplicationDocumentsPendingAndBlocksVerification() {
        EligibilityEvaluationResult pendingDocs = evaluation("DOCUMENTS_PENDING", List.of("Income Certificate"));
        when(eligibilityScoringService.evaluate(any(), any(), any(), any(), anyList()))
                .thenReturn(pendingDocs);

        var response = applicationService.submitDraft(42L, "beneficiary@test.local");

        assertEquals(GrantApplicationStatus.DOCUMENTS_PENDING, response.status());
        assertEquals(GrantApplicationStatus.DOCUMENTS_PENDING, application.getStatus());
        assertTrue(response.eligibilityEvaluation().missingDocuments().contains("Income Certificate"));
        verify(verificationWorkflowService, never()).submit(any(), any());
    }

    @Test
    void beneficiaryCanUploadMissingDocumentToDocumentsPendingAndBecomeReady() throws Exception {
        EligibilityEvaluationResult.SchemeSnapshot snapshot = new EligibilityEvaluationResult.SchemeSnapshot(
                "Test Scheme", "Dept", "Cat", BigDecimal.TEN, BigDecimal.ONE, BigDecimal.TEN,
                18, 60, BigDecimal.TEN, Set.of("GENERAL"), BigDecimal.valueOf(70), Set.of("Income Certificate"));
        EligibilityEvaluationResult pendingEval = new EligibilityEvaluationResult(
                42L, 5L, "DOCUMENTS_PENDING", BigDecimal.valueOf(90), BigDecimal.valueOf(90), BigDecimal.valueOf(100),
                List.of(), List.of(), List.of(), List.of(),
                "Missing docs", BigDecimal.valueOf(70), LocalDateTime.now(),
                List.of("Income Certificate"), snapshot, "PASS", "PASS", "INCOMPLETE",
                BigDecimal.valueOf(100), BigDecimal.valueOf(70), List.of(), "Upload Income Certificate");
        application.setStatus(GrantApplicationStatus.DOCUMENTS_PENDING);
        application.setEligibilityEvaluation(pendingEval);

        byte[] pdfBytes = "%PDF-1.4\ntest content".getBytes(StandardCharsets.US_ASCII);
        MockMultipartFile file = new MockMultipartFile("file", "income.pdf", "application/pdf", pdfBytes);

        when(documentRepository.countByApplication_Id(42L)).thenReturn(0L);
        when(documentRepository.save(any(ApplicationDocument.class))).thenAnswer(inv -> {
            ApplicationDocument doc = inv.getArgument(0);
            setId(doc, 77L);
            return doc;
        });
        List<ApplicationDocumentResponse> uploadedDocs = List.of(
                new ApplicationDocumentResponse(77L, "income.pdf", "application/pdf", (long) pdfBytes.length,
                        "Test Beneficiary", LocalDateTime.now(), "Income Certificate"));
        when(documentRepository.findMetadataByApplicationId(42L)).thenReturn(uploadedDocs);

        EligibilityEvaluationResult readyEval = new EligibilityEvaluationResult(
                42L, 5L, "READY_FOR_VERIFICATION", BigDecimal.valueOf(90), BigDecimal.valueOf(90), BigDecimal.valueOf(100),
                List.of(), List.of(), List.of(), List.of(),
                "All passed", BigDecimal.valueOf(70), LocalDateTime.now(),
                List.of(), snapshot, "PASS", "PASS", "COMPLETE",
                BigDecimal.valueOf(100), BigDecimal.valueOf(70), List.of(), "Ready");
        when(eligibilityScoringService.reEvaluateDocumentsFromSnapshot(pendingEval, uploadedDocs))
                .thenReturn(readyEval);

        ApplicationDocumentResponse docResp = applicationService.addDocument(
                42L, "beneficiary@test.local", file, "Income Certificate");

        assertEquals(77L, docResp.id());
        assertEquals(GrantApplicationStatus.READY_FOR_VERIFICATION, application.getStatus());
        assertEquals("READY_FOR_VERIFICATION", application.getEligibilityEvaluation().eligibilityStatus());
    }

    @Test
    void invalidDocumentTypeIsRejectedDuringUpload() {
        byte[] pdfBytes = "%PDF-1.4\ntest content".getBytes(StandardCharsets.US_ASCII);
        MockMultipartFile file = new MockMultipartFile("file", "random.pdf", "application/pdf", pdfBytes);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> applicationService.addDocument(42L, "beneficiary@test.local", file, "Unconfigured Type"));

        assertEquals(400, ex.getStatusCode().value());
        verify(documentRepository, never()).save(any());
    }

    @Test
    void readyForVerificationApplicationSuccessfullySubmitsToWorkflow() {
        EligibilityEvaluationResult ready = evaluation("READY_FOR_VERIFICATION", List.of());

        when(eligibilityScoringService.evaluate(any(), any(), any(), any(), anyList()))
                .thenReturn(ready);
        when(verificationWorkflowService.submit(any(), any())).thenAnswer(inv -> {
            GrantApplication app = inv.getArgument(0);
            app.setStatus(GrantApplicationStatus.SUBMITTED);
            return app;
        });

        var response = applicationService.submitDraft(42L, "beneficiary@test.local");

        assertEquals(GrantApplicationStatus.SUBMITTED, response.status());
        assertNotNull(response.referenceNumber());
        assertTrue(response.referenceNumber().startsWith("APP-"));
        verify(verificationWorkflowService).submit(any(), eq("beneficiary@test.local"));
    }

    @Test
    void editingSchemeAfterSubmissionDoesNotAlterPreviouslySubmittedApplicationEvaluation() {
        EligibilityEvaluationResult.SchemeSnapshot originalSnapshot =
                new EligibilityEvaluationResult.SchemeSnapshot(
                        "Test Scheme", "Dept", "Cat", BigDecimal.TEN, BigDecimal.ONE, BigDecimal.TEN,
                        18, 60, new BigDecimal("100000"), Set.of("GENERAL"), BigDecimal.valueOf(70),
                        Set.of("Income Certificate"));
        EligibilityEvaluationResult originalEvaluation = new EligibilityEvaluationResult(
                42L, 5L, "READY_FOR_VERIFICATION", BigDecimal.valueOf(85), BigDecimal.valueOf(85), BigDecimal.valueOf(100),
                List.of(), List.of(), List.of(), List.of(),
                "Passed under original rules", BigDecimal.valueOf(70), LocalDateTime.now(),
                List.of(), originalSnapshot, "PASS", "PASS", "COMPLETE",
                BigDecimal.valueOf(100), BigDecimal.valueOf(70), List.of(), "Ready");

        when(eligibilityScoringService.evaluate(any(), any(), any(), any(), anyList()))
                .thenReturn(originalEvaluation);
        when(verificationWorkflowService.submit(any(), any())).thenAnswer(inv -> {
            GrantApplication app = inv.getArgument(0);
            app.setStatus(GrantApplicationStatus.SUBMITTED);
            return app;
        });

        var submitted = applicationService.submitDraft(42L, "beneficiary@test.local");
        assertEquals(GrantApplicationStatus.SUBMITTED, submitted.status());

        // Simulate Admin editing scheme eligibility configuration afterward
        scheme.setMaximumAnnualIncome(new BigDecimal("10000"));
        scheme.setEligibilityThreshold(new BigDecimal("99"));
        scheme.setRequiredDocuments(Set.of("Income Certificate", "New Extra Document"));

        when(applicationRepository.findById(42L)).thenReturn(Optional.of(application));
        var fetched = applicationService.getMyApplication(42L, "beneficiary@test.local");

        assertEquals(GrantApplicationStatus.SUBMITTED, fetched.status());
        assertEquals("READY_FOR_VERIFICATION", fetched.eligibilityEvaluation().eligibilityStatus());
        assertEquals(new BigDecimal("100000"), fetched.eligibilityEvaluation().schemeSnapshot().maximumAnnualIncome());
        assertEquals(BigDecimal.valueOf(70), fetched.eligibilityEvaluation().schemeSnapshot().eligibilityThreshold());
        assertEquals(Set.of("Income Certificate"), fetched.eligibilityEvaluation().schemeSnapshot().requiredDocuments());
    }

    private EligibilityEvaluationResult evaluation(String status, List<String> missingDocs) {
        return new EligibilityEvaluationResult(
                42L, 5L, status, BigDecimal.valueOf(80), BigDecimal.valueOf(80), BigDecimal.valueOf(100),
                List.of(), List.of(), List.of(), List.of(),
                "Test eligibility result.", BigDecimal.valueOf(70), LocalDateTime.now(),
                missingDocs, null);
    }

    private void setId(Object entity, Long id) throws Exception {
        Field field = entity.getClass().getDeclaredField("id");
        field.setAccessible(true);
        field.set(entity, id);
    }
}
