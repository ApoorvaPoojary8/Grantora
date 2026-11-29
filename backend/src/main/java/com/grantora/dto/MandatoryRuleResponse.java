package com.grantora.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record MandatoryRuleResponse(
        String ruleKey,
        String value
) {}
