package com.grantora.controller;

import com.grantora.dto.GrantApplicationResponse;
import com.grantora.entity.Scheme;
import com.grantora.service.GrantApplicationService;
import com.grantora.service.SchemeService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/schemes")
@CrossOrigin(origins = "http://localhost:5173")
public class SchemeController {

    private final SchemeService schemeService;
    private final GrantApplicationService grantApplicationService;

    public SchemeController(
            SchemeService schemeService,
            GrantApplicationService grantApplicationService) {
        this.schemeService = schemeService;
        this.grantApplicationService = grantApplicationService;
    }

    private boolean isAdmin(Authentication authentication) {
        if (authentication == null) return false;
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch("ROLE_ADMIN"::equals);
    }

    private void requireAdmin(Authentication authentication) {
        if (!isAdmin(authentication)) {
            throw new AccessDeniedException("Admin access required");
        }
    }

    public record SchemeStatusRequest(String status) {}

    @GetMapping
    public List<Scheme> getAllSchemes(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String department) {
        return schemeService.getAllSchemes(search, status, category, department);
    }

    @GetMapping("/{id}")
    public Scheme getSchemeById(@PathVariable Long id) {
        return schemeService.getSchemeById(id);
    }

    @PostMapping
    public Scheme createScheme(@RequestBody Scheme scheme, Authentication authentication) {
        requireAdmin(authentication);
        return schemeService.createScheme(scheme);
    }

    @PutMapping("/{id}")
    public Scheme updateScheme(
            @PathVariable Long id,
            @RequestBody Scheme scheme,
            Authentication authentication) {
        requireAdmin(authentication);
        return schemeService.updateScheme(id, scheme);
    }

    @PatchMapping("/{id}/status")
    public Scheme updateSchemeStatus(
            @PathVariable Long id,
            @RequestBody SchemeStatusRequest request,
            Authentication authentication) {
        requireAdmin(authentication);
        return schemeService.updateSchemeStatus(id, request != null ? request.status() : null);
    }

    @GetMapping("/{id}/applications")
    public List<GrantApplicationResponse> getSchemeApplications(
            @PathVariable Long id,
            Authentication authentication) {
        requireAdmin(authentication);
        // Verify scheme exists
        schemeService.getSchemeById(id);
        return grantApplicationService.getApplicationsByScheme(id);
    }

    @DeleteMapping("/{id}")
    public String deleteScheme(@PathVariable Long id, Authentication authentication) {
        requireAdmin(authentication);
        schemeService.deleteScheme(id);
        return "Scheme deleted successfully";
    }
}