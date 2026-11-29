package com.grantora.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record EligibilityCheckRequest(
        @NotNull Long schemeId,
        @Size(max = 5) List<EligibilityAnswer> eligibilityAnswers
) {}
