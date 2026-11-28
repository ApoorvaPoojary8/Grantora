
package com.grantora.controller;

import com.grantora.dto.BeneficiaryRequest;
import com.grantora.dto.BeneficiaryResponse;
import com.grantora.dto.GrantApplicationResponse;
import com.grantora.service.BeneficiaryService;
import com.grantora.service.GrantApplicationService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/beneficiaries")
public class BeneficiaryController {

    private final BeneficiaryService beneficiaryService;
    private final GrantApplicationService grantApplicationService;

    public BeneficiaryController(
            BeneficiaryService beneficiaryService,
            GrantApplicationService grantApplicationService) {
        this.beneficiaryService = beneficiaryService;
        this.grantApplicationService = grantApplicationService;
    }

    private boolean isAdmin(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch("ROLE_ADMIN"::equals);
    }

    private void requireAdmin(Authentication authentication) {
        if (!isAdmin(authentication)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Admin access required");
        }
    }

    // Admin: view all beneficiaries with search and filters
    @GetMapping
    public ResponseEntity<List<BeneficiaryResponse>> getAllBeneficiaries(
            Authentication authentication,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String district) {

        requireAdmin(authentication);

        return ResponseEntity.ok(
                beneficiaryService.getAllBeneficiaries(search, status, category, state, district));
    }

    // Beneficiary: view own profile
    @GetMapping("/me")
    public ResponseEntity<BeneficiaryResponse> getMyProfile(
            Authentication authentication) {

        return ResponseEntity.ok(
                beneficiaryService.getMyProfile(authentication.getName()));
    }

    // Beneficiary: create own profile
    @PostMapping
    public ResponseEntity<BeneficiaryResponse> createMyProfile(
            Authentication authentication,
            @RequestBody BeneficiaryRequest request) {

        BeneficiaryResponse created =
                beneficiaryService.createMyProfile(
                        authentication.getName(), request);

        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    // Beneficiary: update own profile
    @PutMapping("/me")
    public ResponseEntity<BeneficiaryResponse> updateMyProfile(
            Authentication authentication,
            @RequestBody BeneficiaryRequest request) {

        return ResponseEntity.ok(
                beneficiaryService.updateMyProfile(
                        authentication.getName(), request));
    }

    // Admin: view beneficiary by ID
    @GetMapping("/{id}")
    public ResponseEntity<BeneficiaryResponse> getBeneficiaryById(
            @PathVariable Long id,
            Authentication authentication) {

        requireAdmin(authentication);

        return ResponseEntity.ok(
                beneficiaryService.getBeneficiaryById(id));
    }

    public record BeneficiaryStatusUpdateRequest(Boolean active) {}

    // Admin: update beneficiary active/inactive status
    @PatchMapping("/{id}/status")
    public ResponseEntity<BeneficiaryResponse> updateBeneficiaryStatus(
            @PathVariable Long id,
            @RequestBody BeneficiaryStatusUpdateRequest request,
            Authentication authentication) {

        requireAdmin(authentication);

        if (request == null || request.active() == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "active status must be specified");
        }

        return ResponseEntity.ok(
                beneficiaryService.updateBeneficiaryStatus(id, request.active()));
    }

    // Admin: view all applications submitted by a beneficiary
    @GetMapping("/{id}/applications")
    public ResponseEntity<List<GrantApplicationResponse>> getBeneficiaryApplications(
            @PathVariable Long id,
            Authentication authentication) {

        requireAdmin(authentication);

        // Verify beneficiary exists
        beneficiaryService.getBeneficiaryById(id);

        return ResponseEntity.ok(
                grantApplicationService.getApplicationsByBeneficiary(id));
    }

    // Admin: delete beneficiary by ID
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBeneficiary(
            @PathVariable Long id,
            Authentication authentication) {

        requireAdmin(authentication);

        beneficiaryService.deleteBeneficiary(id);

        return ResponseEntity.noContent().build();
    }
}
