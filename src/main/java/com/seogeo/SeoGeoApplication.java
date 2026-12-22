package com.seogeo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class SeoGeoApplication {
    public static void main(String[] args) {
        SpringApplication.run(SeoGeoApplication.class, args);
    }
    
    @Bean
    public PageFetcher pageFetcher() {
        return new PageFetcher();
    }
}
