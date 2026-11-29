package com.grantora.controller;

import com.grantora.dto.ApplicationDocumentResponse;
import com.grantora.dto.EligibilityCheckRequest;
import com.grantora.dto.EligibilityEvaluationResult;
import com.grantora.dto.GrantApplicationResponse;
import com.grantora.service.GrantApplicationService;
import com.grantora.entity.GrantApplicationStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class GrantApplicationControllerTest {

    private GrantApplicationService applicationService;
    private GrantApplicationController controller;

    @BeforeEach
    void setUp() {
        applicationService = mock(GrantApplicationService.class);
        controller = new GrantApplicationController(applicationService);
    }

    @Test
    void adminCanListAllApplicationsWithPaginationAndStatusFilter() {
        var authentication = new UsernamePasswordAuthenticationToken(
                "admin@example.test",
                null,
                List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
        var pageable = PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "id"));
        when(applicationService.getAdminApplications(
                null, pageable)).thenReturn(new PageImpl<>(List.of(), pageable, 0));

        controller.getAdminApplications(authentication, null, pageable);

        verify(applicationService).getAdminApplications(null, pageable);
    }

    @Test
    void adminStatusFilterIsPassedToThePersistedApplicationQuery() {
        var authentication = new UsernamePasswordAuthenticationToken(
                "admin@example.test",
                null,
                List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
        var pageable = PageRequest.of(1, 10, Sort.by(Sort.Direction.DESC, "id"));
        when(applicationService.getAdminApplications(
                GrantApplicationStatus.SUBMITTED, pageable))
                .thenReturn(new PageImpl<>(List.of(), pageable, 0));

        controller.getAdminApplications(
                authentication, GrantApplicationStatus.SUBMITTED, pageable);

        verify(applicationService).getAdminApplications(
                GrantApplicationStatus.SUBMITTED, pageable);
    }

    @Test
    void nonAdminCannotAccessAdminApplicationListing() {
        var authentication = new UsernamePasswordAuthenticationToken(
                "beneficiary@example.test",
                null,
                List.of(new SimpleGrantedAuthority("ROLE_BENEFICIARY")));

        assertThrows(
                AccessDeniedException.class,
                () -> controller.getAdminApplications(
                        authentication, null, PageRequest.of(0, 20)));

        verifyNoInteractions(applicationService);
    }

    @Test
    void checkEligibilityDelegatesToService() {
        var authentication = new UsernamePasswordAuthenticationToken(
                "beneficiary@example.test",
                null,
                List.of(new SimpleGrantedAuthority("ROLE_BENEFICIARY")));
        var request = new EligibilityCheckRequest(10L, List.of());
        var mockResult = new EligibilityEvaluationResult(
                null, 10L, "ELIGIBLE", BigDecimal.valueOf(80), BigDecimal.valueOf(80), BigDecimal.valueOf(100),
                List.of(), List.of(), List.of(), List.of(), "Eligible", BigDecimal.valueOf(70), LocalDateTime.now());

        when(applicationService.checkEligibility("beneficiary@example.test", request))
                .thenReturn(mockResult);

        var response = controller.checkEligibility(authentication, request);

        assertEquals("ELIGIBLE", response.eligibilityStatus());
        verify(applicationService).checkEligibility("beneficiary@example.test", request);
    }

    @Test
    void getApplicationByReferenceDelegatesToService() {
        var authentication = new UsernamePasswordAuthenticationToken(
                "beneficiary@example.test",
                null,
                List.of(new SimpleGrantedAuthority("ROLE_BENEFICIARY")));

        controller.getApplicationByReference("APP-2026-000042", authentication);

        verify(applicationService).getApplicationByReference("APP-2026-000042", "beneficiary@example.test", false);
    }

    @Test
    void addDocumentSupportsDocumentType() {
        var authentication = new UsernamePasswordAuthenticationToken(
                "beneficiary@example.test",
                null,
                List.of(new SimpleGrantedAuthority("ROLE_BENEFICIARY")));
        var file = new MockMultipartFile("file", "test.pdf", "application/pdf", new byte[]{1, 2, 3});

        controller.addDocument(42L, authentication, file, "Income Certificate");

        verify(applicationService).addDocument(42L, "beneficiary@example.test", file, "Income Certificate");
    }

    @Test
    void deleteDocumentDelegatesToService() {
        var authentication = new UsernamePasswordAuthenticationToken(
                "beneficiary@example.test",
                null,
                List.of(new SimpleGrantedAuthority("ROLE_BENEFICIARY")));

        controller.deleteDocument(42L, 7L, authentication);

        verify(applicationService).deleteDocument(42L, 7L, "beneficiary@example.test");
    }
}
