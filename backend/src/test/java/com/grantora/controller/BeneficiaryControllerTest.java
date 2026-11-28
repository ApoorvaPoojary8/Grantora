package com.grantora.controller;

import com.grantora.dto.BeneficiaryResponse;
import com.grantora.dto.GrantApplicationResponse;
import com.grantora.service.BeneficiaryService;
import com.grantora.service.GrantApplicationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class BeneficiaryControllerTest {

    private BeneficiaryService beneficiaryService;
    private GrantApplicationService grantApplicationService;
    private BeneficiaryController controller;

    private final UsernamePasswordAuthenticationToken adminAuth =
            new UsernamePasswordAuthenticationToken(
                    "admin@example.test",
                    null,
                    List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));

    private final UsernamePasswordAuthenticationToken beneficiaryAuth =
            new UsernamePasswordAuthenticationToken(
                    "beneficiary@example.test",
                    null,
                    List.of(new SimpleGrantedAuthority("ROLE_BENEFICIARY")));

    @BeforeEach
    void setUp() {
        beneficiaryService = mock(BeneficiaryService.class);
        grantApplicationService = mock(GrantApplicationService.class);
        controller = new BeneficiaryController(beneficiaryService, grantApplicationService);
    }

    @Test
    void adminCanGetAllBeneficiariesWithFilters() {
        when(beneficiaryService.getAllBeneficiaries("John", "ACTIVE", "OBC", "Karnataka", "Udupi"))
                .thenReturn(List.of());

        ResponseEntity<List<BeneficiaryResponse>> response = controller.getAllBeneficiaries(
                adminAuth, "John", "ACTIVE", "OBC", "Karnataka", "Udupi");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        verify(beneficiaryService).getAllBeneficiaries("John", "ACTIVE", "OBC", "Karnataka", "Udupi");
    }

    @Test
    void nonAdminCannotGetAllBeneficiaries() {
        assertThrows(AccessDeniedException.class, () ->
                controller.getAllBeneficiaries(beneficiaryAuth, null, null, null, null, null));
        verifyNoInteractions(beneficiaryService);
    }

    @Test
    void adminCanUpdateBeneficiaryStatus() {
        BeneficiaryResponse res = new BeneficiaryResponse(
                1L, 10L, "John", "john@example.com", "9876543210",
                null, null, null, null, null, null, false, null);
        when(beneficiaryService.updateBeneficiaryStatus(1L, false)).thenReturn(res);

        ResponseEntity<BeneficiaryResponse> response = controller.updateBeneficiaryStatus(
                1L, new BeneficiaryController.BeneficiaryStatusUpdateRequest(false), adminAuth);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(false, response.getBody().active());
        verify(beneficiaryService).updateBeneficiaryStatus(1L, false);
    }

    @Test
    void nonAdminCannotUpdateBeneficiaryStatus() {
        assertThrows(AccessDeniedException.class, () ->
                controller.updateBeneficiaryStatus(
                        1L, new BeneficiaryController.BeneficiaryStatusUpdateRequest(false), beneficiaryAuth));
        verifyNoInteractions(beneficiaryService);
    }

    @Test
    void updateBeneficiaryStatusRejectsNullPayload() {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                controller.updateBeneficiaryStatus(1L, null, adminAuth));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void adminCanViewBeneficiaryApplications() {
        when(grantApplicationService.getApplicationsByBeneficiary(1L))
                .thenReturn(List.of());

        ResponseEntity<List<GrantApplicationResponse>> response =
                controller.getBeneficiaryApplications(1L, adminAuth);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        verify(beneficiaryService).getBeneficiaryById(1L);
        verify(grantApplicationService).getApplicationsByBeneficiary(1L);
    }

    @Test
    void nonAdminCannotViewBeneficiaryApplications() {
        assertThrows(AccessDeniedException.class, () ->
                controller.getBeneficiaryApplications(1L, beneficiaryAuth));
        verifyNoInteractions(grantApplicationService);
    }

    @Test
    void adminCanGetBeneficiaryById() {
        BeneficiaryResponse res = new BeneficiaryResponse(
                1L, 10L, "John", "john@example.com", "9876543210",
                null, null, null, null, null, null, true, null);
        when(beneficiaryService.getBeneficiaryById(1L)).thenReturn(res);

        ResponseEntity<BeneficiaryResponse> response = controller.getBeneficiaryById(1L, adminAuth);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("John", response.getBody().fullName());
        verify(beneficiaryService).getBeneficiaryById(1L);
    }

    @Test
    void nonAdminCannotGetBeneficiaryById() {
        assertThrows(AccessDeniedException.class, () ->
                controller.getBeneficiaryById(1L, beneficiaryAuth));
        verifyNoInteractions(beneficiaryService);
    }

    @Test
    void adminCanDeleteBeneficiary() {
        ResponseEntity<Void> response = controller.deleteBeneficiary(1L, adminAuth);
        assertEquals(HttpStatus.NO_CONTENT, response.getStatusCode());
        verify(beneficiaryService).deleteBeneficiary(1L);
    }

    @Test
    void nonAdminCannotDeleteBeneficiary() {
        assertThrows(AccessDeniedException.class, () ->
                controller.deleteBeneficiary(1L, beneficiaryAuth));
        verifyNoInteractions(beneficiaryService);
    }
}
