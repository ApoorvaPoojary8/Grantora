package com.grantora.entity;

import com.grantora.dto.MandatoryEligibilityRule;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Entity
@Table(name = "schemes")
public class Scheme {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "scheme_name", nullable = false, length = 200)
    private String schemeName;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 150)
    private String department;

    @Column(name = "scheme_category", length = 100)
    private String schemeCategory;

    @Column(name = "budget", precision = 14, scale = 2)
    private BigDecimal budget;

    @Column(name = "minimum_grant_amount", precision = 12, scale = 2)
    private BigDecimal minimumGrantAmount;

    @Column(name = "minimum_age")
    private Integer minimumAge;

    @Column(name = "maximum_age")
    private Integer maximumAge;

    @Column(name = "maximum_annual_income", precision = 12, scale = 2)
    private BigDecimal maximumAnnualIncome;

    @Column(name = "maximum_grant_amount", precision = 12, scale = 2)
    private BigDecimal maximumGrantAmount;

    @Column(name = "eligibility_threshold", precision = 5, scale = 2)
    private BigDecimal eligibilityThreshold = BigDecimal.valueOf(70);

    @Column(name = "total_score", precision = 7, scale = 2)
    private BigDecimal totalScore;

    @Column(name = "minimum_eligibility_score", precision = 7, scale = 2)
    private BigDecimal minimumEligibilityScore;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "scheme_eligible_categories",
            joinColumns = @JoinColumn(name = "scheme_id"))
    @Column(name = "category", nullable = false, length = 50)
    private Set<String> eligibleCategories = new LinkedHashSet<>();

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "scheme_eligible_states",
            joinColumns = @JoinColumn(name = "scheme_id"))
    @Column(name = "state_name", nullable = false, length = 100)
    private Set<String> eligibleStates = new LinkedHashSet<>();

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "scheme_eligible_districts",
            joinColumns = @JoinColumn(name = "scheme_id"))
    @Column(name = "district_name", nullable = false, length = 100)
    private Set<String> eligibleDistricts = new LinkedHashSet<>();

    @Convert(converter = MandatoryRuleListConverter.class)
    @Column(name = "mandatory_rules", columnDefinition = "TEXT")
    private List<MandatoryEligibilityRule> mandatoryRules = new ArrayList<>();

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "scheme_required_documents",
            joinColumns = @JoinColumn(name = "scheme_id"))
    @Column(name = "document_name", nullable = false, length = 100)
    private Set<String> requiredDocuments = new LinkedHashSet<>();

    @OneToMany(mappedBy = "scheme", cascade = CascadeType.ALL,
            orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("displayOrder ASC")
    private List<SchemeEligibilityQuestion> eligibilityQuestions = new ArrayList<>();

    @Column(name = "application_start_date")
    private LocalDate applicationStartDate;

    @Column(name = "application_end_date")
    private LocalDate applicationEndDate;

    @Column(length = 20)
    private String status = "DRAFT";

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    public Scheme() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getSchemeName() {
        return schemeName;
    }

    public void setSchemeName(String schemeName) {
        this.schemeName = schemeName;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getDepartment() {
        return department;
    }

    public void setDepartment(String department) {
        this.department = department;
    }

    public String getSchemeCategory() {
        return schemeCategory;
    }

    public void setSchemeCategory(String schemeCategory) {
        this.schemeCategory = schemeCategory;
    }

    public BigDecimal getBudget() {
        return budget;
    }

    public void setBudget(BigDecimal budget) {
        this.budget = budget;
    }

    public BigDecimal getMinimumGrantAmount() {
        return minimumGrantAmount;
    }

    public void setMinimumGrantAmount(BigDecimal minimumGrantAmount) {
        this.minimumGrantAmount = minimumGrantAmount;
    }

    public Integer getMinimumAge() {
        return minimumAge;
    }

    public void setMinimumAge(Integer minimumAge) {
        this.minimumAge = minimumAge;
    }

    public Integer getMaximumAge() {
        return maximumAge;
    }

    public void setMaximumAge(Integer maximumAge) {
        this.maximumAge = maximumAge;
    }

    public BigDecimal getMaximumAnnualIncome() {
        return maximumAnnualIncome;
    }

    public void setMaximumAnnualIncome(BigDecimal maximumAnnualIncome) {
        this.maximumAnnualIncome = maximumAnnualIncome;
    }

    public BigDecimal getMaximumGrantAmount() {
        return maximumGrantAmount;
    }

    public void setMaximumGrantAmount(BigDecimal maximumGrantAmount) {
        this.maximumGrantAmount = maximumGrantAmount;
    }

    public BigDecimal getEligibilityThreshold() {
        return eligibilityThreshold;
    }

    public void setEligibilityThreshold(BigDecimal eligibilityThreshold) {
        this.eligibilityThreshold = eligibilityThreshold;
    }

    public BigDecimal getTotalScore() {
        return totalScore;
    }

    public void setTotalScore(BigDecimal totalScore) {
        this.totalScore = totalScore;
    }

    public BigDecimal getMinimumEligibilityScore() {
        return minimumEligibilityScore;
    }

    public void setMinimumEligibilityScore(BigDecimal minimumEligibilityScore) {
        this.minimumEligibilityScore = minimumEligibilityScore;
    }

    public Set<String> getEligibleCategories() {
        return eligibleCategories;
    }

    public void setEligibleCategories(Set<String> eligibleCategories) {
        if (this.eligibleCategories == null) {
            this.eligibleCategories = new LinkedHashSet<>();
        } else {
            this.eligibleCategories.clear();
        }
        if (eligibleCategories != null) {
            this.eligibleCategories.addAll(eligibleCategories);
        }
    }

    public Set<String> getEligibleStates() {
        return eligibleStates;
    }

    public void setEligibleStates(Set<String> eligibleStates) {
        if (this.eligibleStates == null) {
            this.eligibleStates = new LinkedHashSet<>();
        } else {
            this.eligibleStates.clear();
        }
        if (eligibleStates != null) {
            this.eligibleStates.addAll(eligibleStates);
        }
    }

    public Set<String> getEligibleDistricts() {
        return eligibleDistricts;
    }

    public void setEligibleDistricts(Set<String> eligibleDistricts) {
        if (this.eligibleDistricts == null) {
            this.eligibleDistricts = new LinkedHashSet<>();
        } else {
            this.eligibleDistricts.clear();
        }
        if (eligibleDistricts != null) {
            this.eligibleDistricts.addAll(eligibleDistricts);
        }
    }

    public List<MandatoryEligibilityRule> getMandatoryRules() {
        return mandatoryRules;
    }

    public void setMandatoryRules(List<MandatoryEligibilityRule> mandatoryRules) {
        if (this.mandatoryRules == null) {
            this.mandatoryRules = new ArrayList<>();
        } else {
            this.mandatoryRules.clear();
        }
        if (mandatoryRules != null) {
            this.mandatoryRules.addAll(mandatoryRules);
        }
    }

    public Set<String> getRequiredDocuments() {
        return requiredDocuments;
    }

    public void setRequiredDocuments(Set<String> requiredDocuments) {
        if (this.requiredDocuments == null) {
            this.requiredDocuments = new LinkedHashSet<>();
        } else {
            this.requiredDocuments.clear();
        }
        if (requiredDocuments != null) {
            this.requiredDocuments.addAll(requiredDocuments);
        }
    }

    public List<SchemeEligibilityQuestion> getEligibilityQuestions() {
        return eligibilityQuestions;
    }

    public void setEligibilityQuestions(
            List<SchemeEligibilityQuestion> eligibilityQuestions) {
        if (this.eligibilityQuestions == null) {
            this.eligibilityQuestions = new ArrayList<>();
        } else {
            this.eligibilityQuestions.clear();
        }
        if (eligibilityQuestions != null) {
            this.eligibilityQuestions.addAll(eligibilityQuestions);
        }
    }

    public LocalDate getApplicationStartDate() {
        return applicationStartDate;
    }

    public void setApplicationStartDate(LocalDate applicationStartDate) {
        this.applicationStartDate = applicationStartDate;
    }

    public LocalDate getApplicationEndDate() {
        return applicationEndDate;
    }

    public void setApplicationEndDate(LocalDate applicationEndDate) {
        this.applicationEndDate = applicationEndDate;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}