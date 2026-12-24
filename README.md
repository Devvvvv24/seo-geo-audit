# SEO + GEO Audit

A web application that analyzes web pages for search engine optimization (SEO) and generative engine optimization (GEO). Get instant scores out of 100 with detailed, actionable feedback.

## What It Does

Paste a website URL and receive two comprehensive scores:

- **SEO Score**: Measures how well the page is optimized for traditional search engines (Google, Bing)
- **GEO Score**: Measures how easily AI answer engines (ChatGPT, Perplexity, Gemini, Claude) can read, trust, and cite the page

Each score comes with a detailed checklist showing what passed, what partially passed, what failed, and specific instructions on how to fix issues.

## How to Run

### Prerequisites

- Java 17 or higher
- Maven 3.6 or higher

### Running the Application

1. Navigate to the project directory:
   ```
   cd Scorer
   ```

2. Run the application using Maven:
   ```
   mvn spring-boot:run
   ```

3. Open your browser and visit:
   ```
   http://localhost:8080
   ```

4. Paste a URL into the search box and click "Run audit"

## API Format

### Endpoint

`POST /api/analyze`

### Request

```json
{
  "url": "https://example.com"
}
```

If the scheme is omitted, `https://` is automatically prepended.

### Response (200 OK)

```json
{
  "url": "https://example.com",
  "finalUrl": "https://example.com/",
  "fetchMillis": 523,
  "wordCount": 450,
  "seoScore": 78,
  "geoScore": 65,
  "seo": [
    {
      "id": "seo-https",
      "label": "HTTPS",
      "weight": 8,
      "earned": 8,
      "status": "pass",
      "detail": "Using HTTPS",
      "fix": ""
    }
  ],
  "geo": [
    {
      "id": "geo-ai-crawlers",
      "label": "AI crawlers not blocked",
      "weight": 18,
      "earned": 18,
      "status": "pass",
      "detail": "All AI crawlers allowed",
      "fix": ""
    }
  ]
}
```

### Error Responses

- **400 Bad Request**: Invalid or blocked URL
- **502 Bad Gateway**: Target site failed to load or returned HTTP 400+
- **503 Service Unavailable**: Request was interrupted

Error response format:
```json
{
  "error": "Couldn't find that domain. Check the spelling."
}
```

## Project Structure

```
Scorer/
├── pom.xml                                    # Maven configuration
├── src/main/java/com/seogeo/
│   ├── SeoGeoApplication.java                 # Spring Boot application entry point
│   ├── AnalyzeController.java                 # REST API controller
│   ├── AnalyzerService.java                   # Core analysis logic
│   ├── PageFetcher.java                       # HTTP client (Spring @Component)
│   ├── UrlGuard.java                          # SSRF protection
│   ├── RobotsRules.java                       # robots.txt parser
│   └── model/
│       ├── CheckResult.java                   # Individual check result record
│       └── Report.java                        # Complete audit report record
└── src/main/resources/
    └── static/
        ├── index.html                         # Single-page frontend with inline styles and JavaScript
        └── js/
            └── eclipse.js                     # 3D WebGL particle background animation
```

## SEO Checks (Total: 100 points)

1. **HTTPS** (8 pts): Page uses HTTPS protocol
2. **Title** (12 pts): Title tag present, 30-65 characters
3. **Meta Description** (12 pts): Meta description present, 70-160 characters
4. **H1 Heading** (8 pts): Exactly one H1 tag
5. **H2 Headings** (5 pts): At least one H2 tag
6. **Image Alt Text** (8 pts): Percentage of images with alt text
7. **Canonical Link** (6 pts): Canonical URL specified
8. **Viewport Meta** (6 pts): Viewport meta tag for mobile
9. **HTML Lang** (4 pts): Language attribute on HTML element
10. **Open Graph Tags** (6 pts): og:title, og:description, og:image
11. **Word Count** (8 pts): At least 300 words (proportional)
12. **Internal Links** (5 pts): At least 3 internal links (proportional)
13. **Not Noindex** (8 pts): Page allows indexing
14. **Sitemap** (4 pts): sitemap.xml exists or referenced in robots.txt

## GEO Checks (Total: 100 points)

1. **AI Crawlers Not Blocked** (18 pts): GPTBot, ClaudeBot, etc. allowed in robots.txt
2. **llms.txt** (10 pts): /llms.txt file exists
3. **JSON-LD Structured Data** (12 pts): Structured data present
4. **Descriptive Schema Type** (6 pts): Article, Product, Organization, etc.
5. **Question-Style Headings** (10 pts): H2/H3 tags that match search queries
6. **Lists or Tables** (7 pts): At least 2 lists or tables (proportional)
7. **No-JS Readability** (10 pts): At least 150 words in raw HTML
8. **Author Information** (8 pts): Author metadata present
9. **Publish/Update Date** (7 pts): Date information present
10. **Outbound References** (5 pts): Links to 2+ external domains (proportional)
11. **Clear Opening Answer** (7 pts): First paragraph is 20-90 words

## Security Features

### SSRF Protection (UrlGuard)

The application validates all URLs to prevent Server-Side Request Forgery attacks:

- Only HTTP and HTTPS protocols allowed
- Hostnames are resolved to IP addresses before connecting
- Blocked address types:
  - Loopback addresses (localhost, 127.0.0.1)
  - Any-local addresses
  - Link-local addresses
  - Site-local (private) addresses
  - Multicast addresses
  - IPv6 unique-local addresses (fc00::/7)

### Safe Fetching

- Manual redirect following (up to 5 redirects)
- Each redirect target is validated with UrlGuard
- Connect timeout: 5 seconds
- Request timeout: 8 seconds
- Response size cap: 2 MB
- User-Agent: "SeoGeoAuditBot/1.0"

### Robots.txt Parsing

The RobotsRules parser:
- Groups consecutive User-agent lines correctly
- Falls back to "*" wildcard when specific agent not found
- Checks if "/" is disallowed without explicit Allow
- Detects Sitemap directives

## Before Going Online

This application is designed for local or controlled use. Before deploying to production:

### 1. Add Rate Limiting

Implement rate limiting to prevent abuse. Consider using [Bucket4j](https://github.com/bucket4j/bucket4j):

```xml
<dependency>
    <groupId>com.bucket4j</groupId>
    <artifactId>bucket4j-core</artifactId>
    <version>8.x.x</version>
</dependency>
```

Apply per-IP rate limits (e.g., 10 requests per minute) to the `/api/analyze` endpoint.

### 2. Close DNS Rebinding Gaps

The current implementation validates the hostname at the DNS resolution stage, but DNS-rebinding attacks could change the IP between resolution and connection time.

Consider:
- Re-resolving and re-validating the IP address at connection time
- Using a custom HTTP client with stricter connection controls
- Implementing IP allowlisting for critical infrastructure

### 3. Add Caching

Cache results for recently analyzed URLs to reduce load:
- Use Spring Cache with Redis or Caffeine
- Set appropriate TTLs (e.g., 1 hour)
- Include cache headers in responses

### 4. Enhanced Monitoring

Add logging and metrics:
- Track request volumes and response times
- Log blocked URLs and security violations
- Monitor error rates by error type

### 5. Optional: Google PageSpeed Insights Integration

For performance scoring, integrate with the [PageSpeed Insights API](https://developers.google.com/speed/docs/insights/v5/get-started):

- Obtain an API key from Google Cloud Console
- Add performance scoring as a third metric
- Combine with SEO and GEO scores for a complete picture

### 6. Content Security

The frontend uses `textContent` and `createElement` exclusively to prevent XSS attacks when displaying user-fetched content. Never switch to `innerHTML` with untrusted data.

## Technology Stack

- **Backend**: Java 17, Spring Boot 3.3.6, Maven
- **HTML Parsing**: jsoup 1.18.1
- **HTTP Client**: JDK HttpClient (java.net.http)
- **Frontend**: Single-page HTML with inline styles and JavaScript
  - Heading: "How visible are you, really?"
  - 3D particle background using WebGL (Three.js r128 from CDN)
  - EclipseBackground class creates 20,000 particles with morphing animation
  - Fallback for users with prefers-reduced-motion enabled
  - Music player with volume control
  - Loading animation reuses the same particle system

## License

This project is provided as-is for educational and internal use.
