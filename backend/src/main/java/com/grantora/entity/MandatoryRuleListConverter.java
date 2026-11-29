package com.grantora.entity;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.grantora.dto.MandatoryEligibilityRule;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

import java.util.List;

@Converter
public class MandatoryRuleListConverter
        implements AttributeConverter<List<MandatoryEligibilityRule>, String> {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private static final TypeReference<List<MandatoryEligibilityRule>> TYPE =
            new TypeReference<>() {};

    @Override
    public String convertToDatabaseColumn(List<MandatoryEligibilityRule> rules) {
        if (rules == null) {
            return "[]";
        }
        try {
            return OBJECT_MAPPER.writeValueAsString(rules);
        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException(
                    "Unable to serialize mandatory eligibility rules", exception);
        }
    }

    @Override
    public List<MandatoryEligibilityRule> convertToEntityAttribute(String value) {
        if (value == null || value.isBlank()) {
            return List.of();
        }
        try {
            return OBJECT_MAPPER.readValue(value, TYPE);
        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException(
                    "Unable to read mandatory eligibility rules", exception);
        }
    }
}
