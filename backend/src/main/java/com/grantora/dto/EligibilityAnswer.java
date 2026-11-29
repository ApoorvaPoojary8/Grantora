package com.grantora.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record EligibilityAnswer(
        Long questionId,
        String answer,
        List<String> selectedValues
) {
    public EligibilityAnswer(Long questionId, String answer) {
        this(questionId, answer, null);
    }
}
