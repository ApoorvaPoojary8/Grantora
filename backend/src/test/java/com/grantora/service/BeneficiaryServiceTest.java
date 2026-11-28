package com.grantora.service;

import com.grantora.dto.BeneficiaryRequest;
import com.grantora.dto.BeneficiaryResponse;
import com.grantora.entity.Beneficiary;
import com.grantora.entity.Role;
import com.grantora.entity.User;
import com.grantora.repository.BeneficiaryRepository;
import com.grantora.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.lang.reflect.Field;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class BeneficiaryServiceTest {

    private BeneficiaryRepository beneficiaryRepository;
    private UserRepository userRepository;
    private BeneficiaryService service;
    private User user;

    @BeforeEach
    void setUp() throws Exception {
        beneficiaryRepository = mock(BeneficiaryRepository.class);
        userRepository = mock(UserRepository.class);
        service = new BeneficiaryService(beneficiaryRepository, userRepository);

        user = new User();
        user.setFullName("New Beneficiary");
        user.setEmail("beneficiary@example.test");
        user.setPhone("9876543210");
        user.setRole(Role.BENEFICIARY);
        Field id = User.class.getDeclaredField("id");
        id.setAccessible(true);
        id.set(user, 42L);
        when(userRepository.findByEmail(user.getEmail())).thenReturn(Optional.of(user));
        when(userRepository.findByEmailForUpdate(user.getEmail()))
                .thenReturn(Optional.of(user));
        when(beneficiaryRepository.save(any(Beneficiary.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void uninitializedProfileReturnsRegistrationDetailsWithoutAnError() {
        when(beneficiaryRepository.findByUser_Id(user.getId())).thenReturn(Optional.empty());

        BeneficiaryResponse profile = service.getMyProfile(user.getEmail());

        assertNull(profile.id());
        assertEquals(user.getFullName(), profile.fullName());
        assertEquals(user.getEmail(), profile.email());
        assertEquals(user.getPhone(), profile.phone());
        assertNull(profile.dateOfBirth());
    }

    @Test
    void existingProfileLoadsSavedDetails() {
        Beneficiary saved = new Beneficiary();
        saved.setUser(user);
        saved.setDateOfBirth(LocalDate.of(1995, 4, 12));
        saved.setAnnualIncome(new BigDecimal("45000.00"));
        saved.setAddress("12 Main Street");
        saved.setState("Karnataka");
        saved.setDistrict("Udupi");
        saved.setCategory("OBC");
        when(beneficiaryRepository.findByUser_Id(user.getId()))
                .thenReturn(Optional.of(saved));

        BeneficiaryResponse profile = service.getMyProfile(user.getEmail());

        assertEquals(saved.getDateOfBirth(), profile.dateOfBirth());
        assertEquals(saved.getAnnualIncome(), profile.annualIncome());
        assertEquals(saved.getAddress(), profile.address());
        assertEquals(saved.getState(), profile.state());
        assertEquals(saved.getDistrict(), profile.district());
        assertEquals(saved.getCategory(), profile.category());
    }

    @Test
    void createEndpointUpdatesAnExistingProfileInsteadOfDuplicatingIt() {
        Beneficiary existing = new Beneficiary();
        existing.setUser(user);
        existing.setAddress("Old address");
        when(beneficiaryRepository.findByUser_Id(user.getId()))
                .thenReturn(Optional.of(existing));

        BeneficiaryResponse saved = service.createMyProfile(
                user.getEmail(), profileRequest("New address", "9988776655"));

        assertEquals("New address", saved.address());
        assertEquals("9988776655", saved.phone());
        verify(beneficiaryRepository).save(existing);
    }

    @Test
    void updateEndpointSavesExistingProfileAndContactInformation() {
        Beneficiary existing = new Beneficiary();
        existing.setUser(user);
        when(beneficiaryRepository.findByUser_Id(user.getId()))
                .thenReturn(Optional.of(existing));

        BeneficiaryResponse saved = service.updateMyProfile(
                user.getEmail(), profileRequest("Updated address", "9988776655"));

        assertEquals("Updated address", saved.address());
        assertEquals("9988776655", saved.phone());
        verify(beneficiaryRepository).save(existing);
    }

    @Test
    void createEndpointInitializesMissingProfile() {
        when(beneficiaryRepository.findByUser_Id(user.getId())).thenReturn(Optional.empty());

        BeneficiaryResponse saved = service.createMyProfile(
                user.getEmail(), profileRequest("New address", "9988776655"));

        assertEquals(user.getId(), saved.userId());
        assertEquals("New address", saved.address());
        assertEquals("9988776655", saved.phone());
        verify(beneficiaryRepository).save(any(Beneficiary.class));
    }

    @Test
    void missingAuthenticatedAccountIsReportedAsNotFound() {
        when(userRepository.findByEmail(user.getEmail())).thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.getMyProfile(user.getEmail()));

        assertEquals(404, exception.getStatusCode().value());
    }

    @Test
    void getAllBeneficiariesFiltersByStatusCategoryStateDistrictAndSearch() {
        User u1 = new User();
        u1.setFullName("John Doe");
        u1.setEmail("john@example.test");
        u1.setPhone("9876543210");
        u1.setActive(true);
        Beneficiary b1 = new Beneficiary();
        b1.setUser(u1);
        b1.setCategory("OBC");
        b1.setState("Karnataka");
        b1.setDistrict("Udupi");

        User u2 = new User();
        u2.setFullName("Jane Smith");
        u2.setEmail("jane@example.test");
        u2.setPhone("9123456780");
        u2.setActive(false);
        Beneficiary b2 = new Beneficiary();
        b2.setUser(u2);
        b2.setCategory("SC");
        b2.setState("Kerala");
        b2.setDistrict("Kochi");

        when(beneficiaryRepository.findAll()).thenReturn(List.of(b1, b2));

        // Test status ACTIVE
        List<BeneficiaryResponse> activeList = service.getAllBeneficiaries(null, "ACTIVE", null, null, null);
        assertEquals(1, activeList.size());
        assertEquals("John Doe", activeList.get(0).fullName());

        // Test status INACTIVE
        List<BeneficiaryResponse> inactiveList = service.getAllBeneficiaries(null, "INACTIVE", null, null, null);
        assertEquals(1, inactiveList.size());
        assertEquals("Jane Smith", inactiveList.get(0).fullName());

        // Test category filter
        List<BeneficiaryResponse> catList = service.getAllBeneficiaries(null, null, "SC", null, null);
        assertEquals(1, catList.size());
        assertEquals("Jane Smith", catList.get(0).fullName());

        // Test state & district filter
        List<BeneficiaryResponse> locationList = service.getAllBeneficiaries(null, null, null, "Karnataka", "Udupi");
        assertEquals(1, locationList.size());
        assertEquals("John Doe", locationList.get(0).fullName());

        // Test search filter
        List<BeneficiaryResponse> searchList = service.getAllBeneficiaries("Jane", null, null, null, null);
        assertEquals(1, searchList.size());
        assertEquals("Jane Smith", searchList.get(0).fullName());
    }

    @Test
    void updateBeneficiaryStatusTogglesUserAccountState() {
        Beneficiary b = new Beneficiary();
        b.setUser(user);
        when(beneficiaryRepository.findById(10L)).thenReturn(Optional.of(b));

        BeneficiaryResponse res = service.updateBeneficiaryStatus(10L, false);

        assertEquals(false, user.getActive());
        assertEquals(false, res.active());
        verify(userRepository).save(user);

        BeneficiaryResponse resActive = service.updateBeneficiaryStatus(10L, true);
        assertEquals(true, user.getActive());
        assertEquals(true, resActive.active());
    }

    @Test
    void updateBeneficiaryStatusThrowsWhenNotFound() {
        when(beneficiaryRepository.findById(999L)).thenReturn(Optional.empty());

        assertThrows(RuntimeException.class, () -> service.updateBeneficiaryStatus(999L, true));
    }

    @Test
    void getBeneficiaryByIdReturnsDetailsOrThrows() {
        Beneficiary b = new Beneficiary();
        b.setUser(user);
        b.setDistrict("Udupi");
        when(beneficiaryRepository.findById(10L)).thenReturn(Optional.of(b));
        when(beneficiaryRepository.findById(999L)).thenReturn(Optional.empty());

        BeneficiaryResponse found = service.getBeneficiaryById(10L);
        assertEquals("Udupi", found.district());

        assertThrows(RuntimeException.class, () -> service.getBeneficiaryById(999L));
    }

    @Test
    void deleteBeneficiaryDeletesRecordOrThrows() {
        Beneficiary b = new Beneficiary();
        when(beneficiaryRepository.findById(10L)).thenReturn(Optional.of(b));
        when(beneficiaryRepository.findById(999L)).thenReturn(Optional.empty());

        service.deleteBeneficiary(10L);
        verify(beneficiaryRepository).delete(b);

        assertThrows(RuntimeException.class, () -> service.deleteBeneficiary(999L));
    }

    private BeneficiaryRequest profileRequest(String address, String phone) {
        return new BeneficiaryRequest(
                LocalDate.of(1995, 4, 12),
                new BigDecimal("45000.00"),
                address,
                "Karnataka",
                "Udupi",
                "OBC",
                phone);
    }
}
