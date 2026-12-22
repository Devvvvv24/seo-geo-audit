package com.seogeo.model;

public record CheckResult(
    String id,
    String label,
    int weight,
    int earned,
    String status,
    String detail,
    String fix
) {
    public CheckResult {
        // Determine status based on earned vs weight
        if (status == null) {
            if (earned == weight) {
                status = "pass";
            } else if (earned > 0) {
                status = "warn";
            } else {
                status = "fail";
            }
        }
        
        // Clear fix when passed
        if ("pass".equals(status) && fix != null) {
            fix = "";
        }
    }
}
