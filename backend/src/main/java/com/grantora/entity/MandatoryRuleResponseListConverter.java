package com.grantora.entity;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.grantora.dto.MandatoryRuleResponse;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

import java.util.List;

@Converter
public class MandatoryRuleResponseListConverter
        implements AttributeConverter<List<MandatoryRuleResponse>, String> {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private static final TypeReference<List<MandatoryRuleResponse>> TYPE =
            new TypeReference<>() {};

    @Override
    public String convertToDatabaseColumn(List<MandatoryRuleResponse> responses) {
        if (responses == null) {
            return "[]";
        }
        try {
            return OBJECT_MAPPER.writeValueAsString(responses);
        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException(
                    "Unable to serialize mandatory rule responses", exception);
        }
    }

    @Override
    public List<MandatoryRuleResponse> convertToEntityAttribute(String value) {
        if (value == null || value.isBlank()) {
            return List.of();
        }
        try {
            return OBJECT_MAPPER.readValue(value, TYPE);
        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException(
                    "Unable to read mandatory rule responses", exception);
        }
    }
}
