package com.grantora.controller;

import com.grantora.dto.GrantApplicationResponse;
import com.grantora.entity.Scheme;
import com.grantora.service.GrantApplicationService;
import com.grantora.service.SchemeService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SchemeControllerTest {

    private SchemeService schemeService;
    private GrantApplicationService grantApplicationService;
    private SchemeController controller;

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
        schemeService = mock(SchemeService.class);
        grantApplicationService = mock(GrantApplicationService.class);
        controller = new SchemeController(schemeService, grantApplicationService);
    }

    @Test
    void anyoneCanGetAllSchemesWithFilters() {
        Scheme s = new Scheme();
        s.setId(1L);
        s.setSchemeName("Solar Subsidy");
        when(schemeService.getAllSchemes("solar", "ACTIVE", "energy", "dept"))
                .thenReturn(List.of(s));

        List<Scheme> result = controller.getAllSchemes("solar", "ACTIVE", "energy", "dept");

        assertEquals(1, result.size());
        assertEquals("Solar Subsidy", result.get(0).getSchemeName());
        verify(schemeService).getAllSchemes("solar", "ACTIVE", "energy", "dept");
    }

    @Test
    void anyoneCanGetSchemeById() {
        Scheme s = new Scheme();
        s.setId(1L);
        when(schemeService.getSchemeById(1L)).thenReturn(s);

        Scheme result = controller.getSchemeById(1L);

        assertEquals(1L, result.getId());
        verify(schemeService).getSchemeById(1L);
    }

    @Test
    void adminCanCreateScheme() {
        Scheme s = new Scheme();
        s.setSchemeName("New Scheme");
        when(schemeService.createScheme(s)).thenReturn(s);

        Scheme created = controller.createScheme(s, adminAuth);

        assertEquals("New Scheme", created.getSchemeName());
        verify(schemeService).createScheme(s);
    }

    @Test
    void nonAdminCannotCreateScheme() {
        Scheme s = new Scheme();
        assertThrows(AccessDeniedException.class, () ->
                controller.createScheme(s, beneficiaryAuth));
        verifyNoInteractions(schemeService);
    }

    @Test
    void adminCanUpdateScheme() {
        Scheme s = new Scheme();
        s.setSchemeName("Updated Scheme");
        when(schemeService.updateScheme(1L, s)).thenReturn(s);

        Scheme updated = controller.updateScheme(1L, s, adminAuth);

        assertEquals("Updated Scheme", updated.getSchemeName());
        verify(schemeService).updateScheme(1L, s);
    }

    @Test
    void nonAdminCannotUpdateScheme() {
        Scheme s = new Scheme();
        assertThrows(AccessDeniedException.class, () ->
                controller.updateScheme(1L, s, beneficiaryAuth));
        verifyNoInteractions(schemeService);
    }

    @Test
    void adminCanUpdateSchemeStatus() {
        Scheme s = new Scheme();
        s.setStatus("INACTIVE");
        when(schemeService.updateSchemeStatus(1L, "INACTIVE")).thenReturn(s);

        Scheme updated = controller.updateSchemeStatus(
                1L, new SchemeController.SchemeStatusRequest("INACTIVE"), adminAuth);

        assertEquals("INACTIVE", updated.getStatus());
        verify(schemeService).updateSchemeStatus(1L, "INACTIVE");
    }

    @Test
    void nonAdminCannotUpdateSchemeStatus() {
        assertThrows(AccessDeniedException.class, () ->
                controller.updateSchemeStatus(
                        1L, new SchemeController.SchemeStatusRequest("INACTIVE"), beneficiaryAuth));
        verifyNoInteractions(schemeService);
    }

    @Test
    void adminCanViewSchemeApplications() {
        when(grantApplicationService.getApplicationsByScheme(1L))
                .thenReturn(List.of());

        List<GrantApplicationResponse> apps = controller.getSchemeApplications(1L, adminAuth);

        assertNotNull(apps);
        verify(schemeService).getSchemeById(1L);
        verify(grantApplicationService).getApplicationsByScheme(1L);
    }

    @Test
    void nonAdminCannotViewSchemeApplications() {
        assertThrows(AccessDeniedException.class, () ->
                controller.getSchemeApplications(1L, beneficiaryAuth));
        verifyNoInteractions(grantApplicationService);
    }

    @Test
    void adminCanDeleteScheme() {
        String msg = controller.deleteScheme(1L, adminAuth);
        assertEquals("Scheme deleted successfully", msg);
        verify(schemeService).deleteScheme(1L);
    }

    @Test
    void nonAdminCannotDeleteScheme() {
        assertThrows(AccessDeniedException.class, () ->
                controller.deleteScheme(1L, beneficiaryAuth));
        verifyNoInteractions(schemeService);
    }
}
