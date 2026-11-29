package com.grantora.dto;

import jakarta.validation.constraints.NotNull;
import java.util.List;

public record EligibilityCheckRequest(
        @NotNull Long schemeId,
        List<EligibilityAnswer> eligibilityAnswers,
        List<MandatoryRuleResponse> mandatoryRuleResponses,
        List<String> uploadedDocumentTypes
) {
    public EligibilityCheckRequest(Long schemeId, List<EligibilityAnswer> eligibilityAnswers) {
        this(schemeId, eligibilityAnswers, null, null);
    }
}
