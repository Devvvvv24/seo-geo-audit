package com.seogeo;

import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Optional;

@Component
public class PageFetcher {
    
    private static final int MAX_REDIRECTS = 5;
    private static final int MAX_BODY_SIZE = 2 * 1024 * 1024; // 2 MB
    private static final String USER_AGENT = "SeoGeoAuditBot/1.0";
    
    private final HttpClient client;
    
    public PageFetcher() {
        this.client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
    }
    
    public FetchResult fetch(String url) throws FetchException, InterruptedException {
        long start = System.currentTimeMillis();
        
        // Validate initial URL
        UrlGuard.validate(url);
        
        String currentUrl = url;
        
        // Follow redirects manually
        for (int i = 0; i <= MAX_REDIRECTS; i++) {
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(currentUrl))
                .timeout(Duration.ofSeconds(8))
                .header("User-Agent", USER_AGENT)
                .GET()
                .build();
            
            HttpResponse<String> response;
            try {
                response = client.send(request, HttpResponse.BodyHandlers.ofString());
            } catch (Exception e) {
                throw new FetchException("Failed to connect: " + e.getMessage());
            }
            
            int status = response.statusCode();
            
            // Handle errors
            if (status >= 400) {
                throw new FetchException("Server returned error status: " + status);
            }
            
            // Handle redirects
            if (status >= 300 && status < 400) {
                Optional<String> location = response.headers().firstValue("Location");
                if (location.isEmpty()) {
                    throw new FetchException("Redirect without Location header");
                }
                
                String nextUrl = location.get();
                
                // Resolve relative URLs
                if (!nextUrl.startsWith("http")) {
                    URI base = URI.create(currentUrl);
                    nextUrl = base.resolve(nextUrl).toString();
                }
                
                // Validate redirect target
                UrlGuard.validate(nextUrl);
                
                currentUrl = nextUrl;
                
                if (i == MAX_REDIRECTS) {
                    throw new FetchException("Too many redirects");
                }
                
                continue;
            }
            
            // Success
            String body = response.body();
            if (body.length() > MAX_BODY_SIZE) {
                body = body.substring(0, MAX_BODY_SIZE);
            }
            
            long elapsed = System.currentTimeMillis() - start;
            
            return new FetchResult(currentUrl, body, elapsed);
        }
        
        throw new FetchException("Redirect loop detected");
    }
    
    /**
     * Fetch a resource, returning null if it fails or is not found.
     */
    public String fetchOptional(String url) {
        try {
            UrlGuard.validate(url);
            
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(8))
                .header("User-Agent", USER_AGENT)
                .GET()
                .build();
            
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            
            if (response.statusCode() != 200) {
                return null;
            }
            
            String body = response.body();
            
            // Check for soft 404 (HTML returned for a resource that should not be HTML)
            String trimmed = body.trim().toLowerCase();
            if (trimmed.startsWith("<!doctype html") || trimmed.startsWith("<html")) {
                return null;
            }
            
            return body.length() > MAX_BODY_SIZE ? body.substring(0, MAX_BODY_SIZE) : body;
        } catch (Exception e) {
            return null;
        }
    }
    
    public record FetchResult(String finalUrl, String body, long fetchMillis) {}
    
    public static class FetchException extends Exception {
        public FetchException(String message) {
            super(message);
        }
    }
}
