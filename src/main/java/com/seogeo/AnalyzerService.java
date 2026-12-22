package com.seogeo;

import com.seogeo.model.CheckResult;
import com.seogeo.model.Report;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class AnalyzerService {
    
    private final PageFetcher fetcher;
    
    private static final Pattern QUESTION_PATTERN = Pattern.compile(
        "^(what|how|why|when|where|who|which|can|is|are|do|does|should)\\b|\\?$",
        Pattern.CASE_INSENSITIVE
    );
    
    private static final Set<String> DESCRIPTIVE_SCHEMA_TYPES = Set.of(
        "article", "newsarticle", "blogposting", "faqpage", "howto",
        "product", "organization", "localbusiness", "person"
    );
    
    private static final List<String> AI_CRAWLERS = List.of(
        "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot",
        "PerplexityBot", "Google-Extended", "CCBot"
    );
    
    public AnalyzerService(PageFetcher fetcher) {
        this.fetcher = fetcher;
    }
    
    public Report analyze(String url) throws PageFetcher.FetchException, InterruptedException {
        // Fetch main page
        PageFetcher.FetchResult result = fetcher.fetch(url);
        Document doc = Jsoup.parse(result.body());
        doc.setBaseUri(result.finalUrl());
        
        // Parse origin for additional resources
        URI uri = URI.create(result.finalUrl());
        String origin = uri.getScheme() + "://" + uri.getHost() + 
                       (uri.getPort() != -1 ? ":" + uri.getPort() : "");
        
        // Fetch additional resources
        String robotsTxt = fetcher.fetchOptional(origin + "/robots.txt");
        String llmsTxt = fetcher.fetchOptional(origin + "/llms.txt");
        String sitemapXml = fetcher.fetchOptional(origin + "/sitemap.xml");
        
        RobotsRules robots = new RobotsRules(robotsTxt);
        
        // Calculate word count
        int wordCount = countWords(doc.body().text());
        
        // Run checks
        List<CheckResult> seoChecks = runSeoChecks(doc, robots, sitemapXml, wordCount);
        List<CheckResult> geoChecks = runGeoChecks(doc, robots, llmsTxt, wordCount);
        
        // Calculate scores
        int seoScore = seoChecks.stream().mapToInt(CheckResult::earned).sum();
        int geoScore = geoChecks.stream().mapToInt(CheckResult::earned).sum();
        
        return new Report(
            url,
            result.finalUrl(),
            result.fetchMillis(),
            wordCount,
            seoScore,
            geoScore,
            seoChecks,
            geoChecks
        );
    }
    
    private List<CheckResult> runSeoChecks(Document doc, RobotsRules robots, 
                                           String sitemapXml, int wordCount) {
        List<CheckResult> checks = new ArrayList<>();
        
        // 1. HTTPS (8 points)
        boolean isHttps = doc.baseUri().startsWith("https://");
        checks.add(new CheckResult(
            "seo-https",
            "HTTPS",
            8,
            isHttps ? 8 : 0,
            null,
            isHttps ? "Using HTTPS" : "Using HTTP",
            isHttps ? "" : "Switch to HTTPS to secure your site and improve trust"
        ));
        
        // 2. Title (12 points)
        Element titleEl = doc.selectFirst("title");
        String title = titleEl != null ? titleEl.text() : "";
        int titleLen = title.length();
        int titlePoints = 0;
        String titleDetail = "";
        String titleFix = "";
        
        if (title.isEmpty()) {
            titleDetail = "No title found";
            titleFix = "Add a <title> tag with 30-65 characters describing your page";
        } else if (titleLen >= 30 && titleLen <= 65) {
            titlePoints = 12;
            titleDetail = "Title: " + titleLen + " chars";
        } else {
            titlePoints = 6;
            titleDetail = "Title: " + titleLen + " chars (outside 30-65 range)";
            titleFix = titleLen < 30 
                ? "Expand your title to at least 30 characters" 
                : "Shorten your title to 65 characters or less";
        }
        
        checks.add(new CheckResult("seo-title", "Title (30-65 chars)", 12, titlePoints, 
                                   null, titleDetail, titleFix));
        
        // 3. Meta description (12 points)
        Element metaDesc = doc.selectFirst("meta[name=description]");
        String description = metaDesc != null ? metaDesc.attr("content") : "";
        int descLen = description.length();
        int descPoints = 0;
        String descDetail = "";
        String descFix = "";
        
        if (description.isEmpty()) {
            descDetail = "No meta description found";
            descFix = "Add a <meta name=\"description\"> tag with 70-160 characters";
        } else if (descLen >= 70 && descLen <= 160) {
            descPoints = 12;
            descDetail = "Meta description: " + descLen + " chars";
        } else {
            descPoints = 6;
            descDetail = "Meta description: " + descLen + " chars (outside 70-160 range)";
            descFix = descLen < 70 
                ? "Expand your meta description to at least 70 characters"
                : "Shorten your meta description to 160 characters or less";
        }
        
        checks.add(new CheckResult("seo-meta-desc", "Meta description (70-160 chars)", 
                                   12, descPoints, null, descDetail, descFix));
        
        // 4. H1 heading (8 points)
        Elements h1s = doc.select("h1");
        int h1Count = h1s.size();
        int h1Points = h1Count == 1 ? 8 : (h1Count > 1 ? 4 : 0);
        String h1Detail = h1Count == 0 ? "No H1 found" : 
                         (h1Count == 1 ? "One H1 found" : h1Count + " H1 tags found");
        String h1Fix = h1Count == 0 ? "Add exactly one <h1> tag as your main heading" :
                      (h1Count > 1 ? "Use only one <h1> per page" : "");
        
        checks.add(new CheckResult("seo-h1", "Exactly one H1", 8, h1Points, 
                                   null, h1Detail, h1Fix));
        
        // 5. H2 heading (5 points)
        Elements h2s = doc.select("h2");
        boolean hasH2 = !h2s.isEmpty();
        checks.add(new CheckResult(
            "seo-h2",
            "At least one H2",
            5,
            hasH2 ? 5 : 0,
            null,
            hasH2 ? h2s.size() + " H2 tags found" : "No H2 found",
            hasH2 ? "" : "Add <h2> subheadings to structure your content"
        ));
        
        // 6. Image alt text (8 points)
        Elements images = doc.select("img");
        int imageCount = images.size();
        long imagesWithAlt = images.stream().filter(img -> !img.attr("alt").isEmpty()).count();
        int altPoints = imageCount == 0 ? 8 : (int) Math.round(8.0 * imagesWithAlt / imageCount);
        String altDetail = imageCount == 0 ? "No images found" :
                          imagesWithAlt + " of " + imageCount + " images have alt text";
        String altFix = altPoints < 8 ? "Add descriptive alt text to all images" : "";
        
        checks.add(new CheckResult("seo-img-alt", "Image alt text coverage", 8, altPoints,
                                   null, altDetail, altFix));
        
        // 7. Canonical link (6 points)
        Element canonical = doc.selectFirst("link[rel=canonical]");
        boolean hasCanonical = canonical != null && !canonical.attr("href").isEmpty();
        checks.add(new CheckResult(
            "seo-canonical",
            "Canonical link",
            6,
            hasCanonical ? 6 : 0,
            null,
            hasCanonical ? "Canonical URL set" : "No canonical link found",
            hasCanonical ? "" : "Add a <link rel=\"canonical\"> tag to prevent duplicate content issues"
        ));
        
        // 8. Viewport meta (6 points)
        Element viewport = doc.selectFirst("meta[name=viewport]");
        boolean hasViewport = viewport != null;
        checks.add(new CheckResult(
            "seo-viewport",
            "Viewport meta",
            6,
            hasViewport ? 6 : 0,
            null,
            hasViewport ? "Viewport meta tag present" : "No viewport meta tag",
            hasViewport ? "" : "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
        ));
        
        // 9. HTML lang attribute (4 points)
        Element html = doc.selectFirst("html");
        String lang = html != null ? html.attr("lang") : "";
        boolean hasLang = !lang.isEmpty();
        checks.add(new CheckResult(
            "seo-lang",
            "HTML lang attribute",
            4,
            hasLang ? 4 : 0,
            null,
            hasLang ? "lang=\"" + lang + "\"" : "No lang attribute on <html>",
            hasLang ? "" : "Add a lang attribute to your <html> tag, e.g., lang=\"en\""
        ));
        
        // 10. Open Graph tags (6 points)
        Element ogTitle = doc.selectFirst("meta[property=og:title]");
        Element ogDesc = doc.selectFirst("meta[property=og:description]");
        Element ogImage = doc.selectFirst("meta[property=og:image]");
        int ogCount = (ogTitle != null ? 1 : 0) + (ogDesc != null ? 1 : 0) + (ogImage != null ? 1 : 0);
        int ogPoints = ogCount * 2;
        String ogDetail = ogCount == 0 ? "No Open Graph tags found" :
                         ogCount + " of 3 Open Graph tags present";
        String ogFix = ogPoints < 6 ? "Add missing Open Graph tags (og:title, og:description, og:image)" : "";
        
        checks.add(new CheckResult("seo-opengraph", "Open Graph tags", 6, ogPoints,
                                   null, ogDetail, ogFix));
        
        // 11. Word count (8 points)
        int wordPoints = Math.min(8, (int) Math.round(8.0 * wordCount / 300));
        String wordDetail = wordCount + " words";
        String wordFix = wordCount < 300 ? "Add more content; aim for at least 300 words" : "";
        
        checks.add(new CheckResult("seo-wordcount", "Word count (target 300)", 8, wordPoints,
                                   null, wordDetail, wordFix));
        
        // 12. Internal links (5 points)
        Elements links = doc.select("a[href]");
        String currentHost = normalizeHost(URI.create(doc.baseUri()).getHost());
        long internalLinks = links.stream()
            .map(a -> a.absUrl("href"))
            .filter(href -> !href.isEmpty())
            .filter(href -> {
                try {
                    String host = URI.create(href).getHost();
                    return host != null && normalizeHost(host).equals(currentHost);
                } catch (Exception e) {
                    return false;
                }
            })
            .count();
        
        int linkPoints = Math.min(5, (int) Math.round(5.0 * internalLinks / 3));
        String linkDetail = internalLinks + " internal link" + (internalLinks == 1 ? "" : "s");
        String linkFix = internalLinks < 3 ? "Add more internal links; aim for at least 3" : "";
        
        checks.add(new CheckResult("seo-internal-links", "Internal links (target 3)", 5, linkPoints,
                                   null, linkDetail, linkFix));
        
        // 13. Not noindex (8 points)
        Element robotsMeta = doc.selectFirst("meta[name=robots]");
        String robotsContent = robotsMeta != null ? robotsMeta.attr("content").toLowerCase() : "";
        boolean isNoindex = robotsContent.contains("noindex");
        checks.add(new CheckResult(
            "seo-noindex",
            "Not noindex",
            8,
            isNoindex ? 0 : 8,
            null,
            isNoindex ? "Page has noindex directive" : "Page is indexable",
            isNoindex ? "Remove noindex from your robots meta tag to allow search engines to index this page" : ""
        ));
        
        // 14. Sitemap (4 points)
        boolean hasSitemap = sitemapXml != null || robots.hasSitemap();
        String sitemapDetail = sitemapXml != null ? "sitemap.xml found" :
                              (robots.hasSitemap() ? "Sitemap directive in robots.txt" : "No sitemap found");
        checks.add(new CheckResult(
            "seo-sitemap",
            "Sitemap exists",
            4,
            hasSitemap ? 4 : 0,
            null,
            sitemapDetail,
            hasSitemap ? "" : "Add a sitemap.xml file or Sitemap: directive in robots.txt"
        ));
        
        return checks;
    }
    
    private List<CheckResult> runGeoChecks(Document doc, RobotsRules robots, 
                                           String llmsTxt, int wordCount) {
        List<CheckResult> checks = new ArrayList<>();
        
        // 1. AI crawlers not blocked (18 points)
        int blockedCount = 0;
        List<String> blockedBots = new ArrayList<>();
        
        for (String crawler : AI_CRAWLERS) {
            if (robots.isBlocked(crawler)) {
                blockedCount++;
                blockedBots.add(crawler);
            }
        }
        
        int aiCrawlerPoints = (int) Math.round(18.0 * (AI_CRAWLERS.size() - blockedCount) / AI_CRAWLERS.size());
        String crawlerDetail = blockedCount == 0 ? "All AI crawlers allowed" :
                              blockedCount + " AI crawler(s) blocked: " + String.join(", ", blockedBots);
        String crawlerFix = blockedCount > 0 ? "Update robots.txt to allow AI crawlers (GPTBot, ClaudeBot, etc.)" : "";
        
        checks.add(new CheckResult("geo-ai-crawlers", "AI crawlers not blocked", 18, aiCrawlerPoints,
                                   null, crawlerDetail, crawlerFix));
        
        // 2. llms.txt exists (10 points)
        boolean hasLlmsTxt = llmsTxt != null;
        checks.add(new CheckResult(
            "geo-llmstxt",
            "/llms.txt exists",
            10,
            hasLlmsTxt ? 10 : 0,
            null,
            hasLlmsTxt ? "llms.txt file found" : "No llms.txt file",
            hasLlmsTxt ? "" : "Create an /llms.txt file to help AI engines understand your site"
        ));
        
        // 3. JSON-LD structured data (12 points)
        Elements jsonLdScripts = doc.select("script[type=application/ld+json]");
        boolean hasJsonLd = !jsonLdScripts.isEmpty();
        
        List<String> schemaTypes = new ArrayList<>();
        for (Element script : jsonLdScripts) {
            String content = script.html();
            // Simple extraction of @type values
            Pattern typePattern = Pattern.compile("\"@type\"\\s*:\\s*\"([^\"]+)\"");
            java.util.regex.Matcher matcher = typePattern.matcher(content);
            while (matcher.find()) {
                schemaTypes.add(matcher.group(1));
            }
        }
        
        String jsonLdDetail = hasJsonLd ? 
            "JSON-LD found with types: " + String.join(", ", schemaTypes) :
            "No JSON-LD structured data";
        
        checks.add(new CheckResult(
            "geo-jsonld",
            "JSON-LD structured data",
            12,
            hasJsonLd ? 12 : 0,
            null,
            jsonLdDetail,
            hasJsonLd ? "" : "Add JSON-LD structured data to help AI understand your content"
        ));
        
        // 4. Descriptive schema type (6 points)
        boolean hasDescriptiveSchema = schemaTypes.stream()
            .anyMatch(type -> DESCRIPTIVE_SCHEMA_TYPES.contains(type.toLowerCase()));
        
        checks.add(new CheckResult(
            "geo-schema-type",
            "Descriptive schema type",
            6,
            hasDescriptiveSchema ? 6 : 0,
            null,
            hasDescriptiveSchema ? "Descriptive schema type found" : "No descriptive schema type",
            hasDescriptiveSchema ? "" : "Add a schema type like Article, Product, or Organization"
        ));
        
        // 5. Question-style headings (10 points)
        Elements h2h3 = doc.select("h2, h3");
        long questionHeadings = h2h3.stream()
            .map(Element::text)
            .filter(text -> QUESTION_PATTERN.matcher(text).find())
            .count();
        
        int questionPoints = Math.min(10, (int) Math.round(10.0 * questionHeadings / 3));
        String questionDetail = questionHeadings + " question-style heading(s)";
        String questionFix = questionHeadings < 3 ? 
            "Add more question-style headings (What is...? How to...?) to match search queries" : "";
        
        checks.add(new CheckResult("geo-question-headings", "Question-style headings (target 3)", 
                                   10, questionPoints, null, questionDetail, questionFix));
        
        // 6. Lists or tables (7 points)
        Elements lists = doc.select("ul, ol, table");
        int listCount = lists.size();
        int listPoints = Math.min(7, (int) Math.round(7.0 * listCount / 2));
        String listDetail = listCount + " list(s) or table(s)";
        String listFix = listCount < 2 ? "Add lists or tables to structure information clearly" : "";
        
        checks.add(new CheckResult("geo-lists-tables", "Lists or tables (target 2)", 7, listPoints,
                                   null, listDetail, listFix));
        
        // 7. Content readable without JS (10 points)
        String rawHtml = doc.html();
        int rawWordCount = countWords(Jsoup.parse(rawHtml).body().text());
        int noJsPoints = Math.min(10, (int) Math.round(10.0 * rawWordCount / 150));
        String noJsDetail = rawWordCount + " words in raw HTML";
        String noJsFix = rawWordCount < 150 ? 
            "Ensure at least 150 words are present in the initial HTML without JavaScript" : "";
        
        checks.add(new CheckResult("geo-no-js", "Content readable without JS (target 150 words)", 
                                   10, noJsPoints, null, noJsDetail, noJsFix));
        
        // 8. Author information (8 points)
        Element metaAuthor = doc.selectFirst("meta[name=author]");
        Element relAuthor = doc.selectFirst("[rel=author]");
        Element itempropAuthor = doc.selectFirst("[itemprop=author]");
        boolean hasJsonAuthor = jsonLdScripts.stream()
            .anyMatch(script -> script.html().contains("\"author\""));
        
        boolean hasAuthor = metaAuthor != null || relAuthor != null || 
                           itempropAuthor != null || hasJsonAuthor;
        
        checks.add(new CheckResult(
            "geo-author",
            "Author information",
            8,
            hasAuthor ? 8 : 0,
            null,
            hasAuthor ? "Author information found" : "No author information",
            hasAuthor ? "" : "Add author information using meta tags, rel=author, or JSON-LD"
        ));
        
        // 9. Publish or update date (7 points)
        Element articlePublished = doc.selectFirst("meta[property=article:published_time]");
        Element articleModified = doc.selectFirst("meta[property=article:modified_time]");
        Element itempropDate = doc.selectFirst("[itemprop=datePublished]");
        Element timeElement = doc.selectFirst("time[datetime]");
        boolean hasJsonDate = jsonLdScripts.stream()
            .anyMatch(script -> script.html().contains("\"datePublished\"") || 
                               script.html().contains("\"dateModified\""));
        
        boolean hasDate = articlePublished != null || articleModified != null || 
                         itempropDate != null || timeElement != null || hasJsonDate;
        
        checks.add(new CheckResult(
            "geo-date",
            "Publish or update date",
            7,
            hasDate ? 7 : 0,
            null,
            hasDate ? "Date information found" : "No date information",
            hasDate ? "" : "Add publish or update date using meta tags, time element, or JSON-LD"
        ));
        
        // 10. Outbound references (5 points)
        Elements allLinks = doc.select("a[href]");
        String currentHost = normalizeHost(URI.create(doc.baseUri()).getHost());
        
        Set<String> externalHosts = allLinks.stream()
            .map(a -> a.absUrl("href"))
            .filter(href -> !href.isEmpty())
            .map(href -> {
                try {
                    String host = URI.create(href).getHost();
                    if (host == null) return null;
                    String normalizedHost = normalizeHost(host);
                    return !normalizedHost.equals(currentHost) ? normalizedHost : null;
                } catch (Exception e) {
                    return null;
                }
            })
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());
        
        int externalCount = externalHosts.size();
        int externalPoints = Math.min(5, (int) Math.round(5.0 * externalCount / 2));
        String externalDetail = externalCount + " external domain(s) referenced";
        String externalFix = externalCount < 2 ? 
            "Add outbound links to at least 2 authoritative external sources" : "";
        
        checks.add(new CheckResult("geo-external-refs", "Outbound references (target 2)", 
                                   5, externalPoints, null, externalDetail, externalFix));
        
        // 11. Clear opening answer (7 points)
        Elements paragraphs = doc.select("p");
        boolean hasGoodOpening = false;
        String openingDetail = "No suitable opening paragraph";
        
        for (Element p : paragraphs) {
            String text = p.text();
            int words = countWords(text);
            
            if (words >= 10) {
                if (words >= 20 && words <= 90) {
                    hasGoodOpening = true;
                    openingDetail = "Clear opening paragraph (" + words + " words)";
                    break;
                } else if (openingDetail.startsWith("No suitable")) {
                    openingDetail = "Opening paragraph is " + 
                        (words < 20 ? "too short" : "too long") + " (" + words + " words)";
                }
            }
        }
        
        int openingPoints = hasGoodOpening ? 7 : 
                           (openingDetail.startsWith("Opening paragraph") ? 3 : 0);
        String openingFix = openingPoints < 7 ? 
            "Start with a clear 20-90 word paragraph that directly answers the main question" : "";
        
        checks.add(new CheckResult("geo-opening", "Clear opening answer", 7, openingPoints,
                                   null, openingDetail, openingFix));
        
        return checks;
    }
    
    private int countWords(String text) {
        if (text == null || text.isBlank()) {
            return 0;
        }
        return text.trim().split("\\s+").length;
    }
    
    /**
     * Normalize a hostname by stripping a leading "www." if present.
     */
    private String normalizeHost(String host) {
        if (host == null) return "";
        host = host.toLowerCase();
        if (host.startsWith("www.")) {
            return host.substring(4);
        }
        return host;
    }
}
