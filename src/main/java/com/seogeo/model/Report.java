package com.seogeo.model;

import java.util.List;

public record Report(
    String url,
    String finalUrl,
    long fetchMillis,
    int wordCount,
    int seoScore,
    int geoScore,
    List<CheckResult> seo,
    List<CheckResult> geo
) {}
