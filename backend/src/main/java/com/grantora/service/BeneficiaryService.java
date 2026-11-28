
package com.grantora.service;

import com.grantora.dto.BeneficiaryRequest;
import com.grantora.dto.BeneficiaryResponse;
import com.grantora.entity.Beneficiary;
import com.grantora.entity.Role;
import com.grantora.entity.User;
import com.grantora.repository.BeneficiaryRepository;
import com.grantora.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional
public class BeneficiaryService {

    private final BeneficiaryRepository beneficiaryRepository;
    private final UserRepository userRepository;

    public BeneficiaryService(
            BeneficiaryRepository beneficiaryRepository,
            UserRepository userRepository) {
        this.beneficiaryRepository = beneficiaryRepository;
        this.userRepository = userRepository;
    }

    private User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Authenticated user account not found."));
    }

    private User getBeneficiaryUser(String email) {
        User user = getUserByEmail(email);
        if (user.getRole() != Role.BENEFICIARY) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Only beneficiary accounts can manage beneficiary profiles.");
        }
        return user;
    }

    private BeneficiaryResponse toResponse(Beneficiary beneficiary) {
        User user = beneficiary.getUser();

        return new BeneficiaryResponse(
                beneficiary.getId(),
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                beneficiary.getDateOfBirth(),
                beneficiary.getAnnualIncome(),
                beneficiary.getAddress(),
                beneficiary.getState(),
                beneficiary.getDistrict(),
                beneficiary.getCategory(),
                user.getActive(),
                user.getCreatedAt()
        );
    }

    public List<BeneficiaryResponse> getAllBeneficiaries() {
        return getAllBeneficiaries(null, null, null, null, null);
    }

    public List<BeneficiaryResponse> getAllBeneficiaries(
            String search, String status, String category, String state, String district) {
        List<Beneficiary> all = beneficiaryRepository.findAll();
        return all.stream()
                .filter(b -> {
                    User u = b.getUser();
                    if (status != null && !status.isBlank()) {
                        boolean wantActive = "ACTIVE".equalsIgnoreCase(status.trim()) || "TRUE".equalsIgnoreCase(status.trim());
                        boolean wantInactive = "INACTIVE".equalsIgnoreCase(status.trim()) || "FALSE".equalsIgnoreCase(status.trim());
                        boolean isActive = Boolean.TRUE.equals(u.getActive());
                        if (wantActive && !isActive) return false;
                        if (wantInactive && isActive) return false;
                    }
                    if (category != null && !category.isBlank()) {
                        if (b.getCategory() == null || !b.getCategory().trim().equalsIgnoreCase(category.trim())) {
                            return false;
                        }
                    }
                    if (state != null && !state.isBlank()) {
                        if (b.getState() == null || !b.getState().trim().equalsIgnoreCase(state.trim())) {
                            return false;
                        }
                    }
                    if (district != null && !district.isBlank()) {
                        if (b.getDistrict() == null || !b.getDistrict().trim().equalsIgnoreCase(district.trim())) {
                            return false;
                        }
                    }
                    if (search != null && !search.isBlank()) {
                        String query = search.trim().toLowerCase(java.util.Locale.ROOT);
                        boolean matchName = u.getFullName() != null && u.getFullName().toLowerCase(java.util.Locale.ROOT).contains(query);
                        boolean matchEmail = u.getEmail() != null && u.getEmail().toLowerCase(java.util.Locale.ROOT).contains(query);
                        boolean matchPhone = u.getPhone() != null && u.getPhone().toLowerCase(java.util.Locale.ROOT).contains(query);
                        boolean matchDist = b.getDistrict() != null && b.getDistrict().toLowerCase(java.util.Locale.ROOT).contains(query);
                        boolean matchState = b.getState() != null && b.getState().toLowerCase(java.util.Locale.ROOT).contains(query);
                        boolean matchCat = b.getCategory() != null && b.getCategory().toLowerCase(java.util.Locale.ROOT).contains(query);
                        if (!matchName && !matchEmail && !matchPhone && !matchDist && !matchState && !matchCat) {
                            return false;
                        }
                    }
                    return true;
                })
                .map(this::toResponse)
                .toList();
    }

    public BeneficiaryResponse getMyProfile(String email) {
        User user = getBeneficiaryUser(email);
        return beneficiaryRepository.findByUser_Id(user.getId())
                .map(this::toResponse)
                .orElseGet(() -> new BeneficiaryResponse(
                        null,
                        user.getId(),
                        user.getFullName(),
                        user.getEmail(),
                        user.getPhone(),
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        user.getActive(),
                        user.getCreatedAt()));
    }

    public BeneficiaryResponse createMyProfile(
            String email,
            BeneficiaryRequest request) {

        User user = userRepository.findByEmailForUpdate(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Authenticated user account not found."));
        if (user.getRole() != Role.BENEFICIARY) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Only beneficiary accounts can manage beneficiary profiles.");
        }

        Beneficiary existing = beneficiaryRepository.findByUser_Id(user.getId()).orElse(null);
        if (existing != null) {
            applyRequest(existing, request);
            return toResponse(beneficiaryRepository.save(existing));
        }

        Beneficiary beneficiary = new Beneficiary();
        beneficiary.setUser(user);
        applyRequest(beneficiary, request);

        return toResponse(beneficiaryRepository.save(beneficiary));
    }

    public BeneficiaryResponse updateMyProfile(
            String email,
            BeneficiaryRequest request) {

        User user = getBeneficiaryUser(email);

        Beneficiary beneficiary = beneficiaryRepository
                .findByUser_Id(user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Beneficiary profile is not initialized."));

        applyRequest(beneficiary, request);

        return toResponse(beneficiaryRepository.save(beneficiary));
    }

    private void applyRequest(
            Beneficiary beneficiary,
            BeneficiaryRequest request) {

        beneficiary.setDateOfBirth(request.dateOfBirth());
        beneficiary.setAnnualIncome(request.annualIncome());
        beneficiary.setAddress(request.address());
        beneficiary.setState(request.state());
        beneficiary.setDistrict(request.district());
        beneficiary.setCategory(request.category());
        if (request.phone() != null) {
            beneficiary.getUser().setPhone(request.phone().trim());
        }
    }

    public BeneficiaryResponse getBeneficiaryById(Long id) {
        Beneficiary beneficiary = beneficiaryRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Beneficiary not found: " + id));

        return toResponse(beneficiary);
    }

    public BeneficiaryResponse updateBeneficiaryStatus(Long id, boolean active) {
        Beneficiary beneficiary = beneficiaryRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Beneficiary not found: " + id));

        User user = beneficiary.getUser();
        user.setActive(active);
        userRepository.save(user);

        return toResponse(beneficiary);
    }

    public void deleteBeneficiary(Long id) {
        Beneficiary beneficiary = beneficiaryRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Beneficiary not found: " + id));

        beneficiaryRepository.delete(beneficiary);
    }
}
