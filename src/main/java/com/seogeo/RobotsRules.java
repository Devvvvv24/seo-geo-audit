package com.seogeo;

import java.util.*;

public class RobotsRules {
    
    private final Map<String, UserAgentGroup> groups = new HashMap<>();
    
    public RobotsRules(String robotsTxt) {
        parse(robotsTxt);
    }
    
    /**
     * Check if a crawler is blocked from accessing "/".
     * @param userAgent The user agent to check
     * @return true if the crawler is explicitly blocked from "/"
     */
    public boolean isBlocked(String userAgent) {
        UserAgentGroup group = groups.get(userAgent.toLowerCase());
        if (group == null) {
            group = groups.get("*");
        }
        
        if (group == null) {
            return false;
        }
        
        return group.isBlocked();
    }
    
    /**
     * Check if there's a Sitemap directive.
     */
    public boolean hasSitemap() {
        return groups.values().stream().anyMatch(g -> g.hasSitemap);
    }
    
    private void parse(String robotsTxt) {
        if (robotsTxt == null || robotsTxt.isBlank()) {
            return;
        }
        
        List<String> currentAgents = new ArrayList<>();
        List<String> disallows = new ArrayList<>();
        List<String> allows = new ArrayList<>();
        boolean foundSitemap = false;
        
        String[] lines = robotsTxt.split("\n");
        
        for (String line : lines) {
            line = line.trim();
            
            // Skip comments and empty lines
            if (line.isEmpty() || line.startsWith("#")) {
                continue;
            }
            
            int colonIndex = line.indexOf(':');
            if (colonIndex == -1) {
                continue;
            }
            
            String directive = line.substring(0, colonIndex).trim().toLowerCase();
            String value = line.substring(colonIndex + 1).trim();
            
            if (directive.equals("user-agent")) {
                // If we have pending agents, save them first
                if (!currentAgents.isEmpty()) {
                    saveGroup(currentAgents, disallows, allows, foundSitemap);
                    disallows.clear();
                    allows.clear();
                }
                currentAgents.add(value.toLowerCase());
            } else if (directive.equals("disallow")) {
                disallows.add(value);
            } else if (directive.equals("allow")) {
                allows.add(value);
            } else if (directive.equals("sitemap")) {
                foundSitemap = true;
            } else {
                // Unknown directive, might signal end of group
                if (!currentAgents.isEmpty()) {
                    saveGroup(currentAgents, disallows, allows, foundSitemap);
                    currentAgents.clear();
                    disallows.clear();
                    allows.clear();
                }
            }
        }
        
        // Save final group
        if (!currentAgents.isEmpty()) {
            saveGroup(currentAgents, disallows, allows, foundSitemap);
        }
    }
    
    private void saveGroup(List<String> agents, List<String> disallows, List<String> allows, boolean hasSitemap) {
        UserAgentGroup group = new UserAgentGroup(
            new ArrayList<>(disallows),
            new ArrayList<>(allows),
            hasSitemap
        );
        
        for (String agent : agents) {
            groups.put(agent, group);
        }
    }
    
    private static class UserAgentGroup {
        final List<String> disallows;
        final List<String> allows;
        final boolean hasSitemap;
        
        UserAgentGroup(List<String> disallows, List<String> allows, boolean hasSitemap) {
            this.disallows = disallows;
            this.allows = allows;
            this.hasSitemap = hasSitemap;
        }
        
        boolean isBlocked() {
            // Check if "/" is disallowed
            boolean rootDisallowed = disallows.stream()
                .anyMatch(path -> path.equals("/") || path.isEmpty());
            
            if (!rootDisallowed) {
                return false;
            }
            
            // Check if there's an explicit Allow: /
            boolean rootAllowed = allows.stream()
                .anyMatch(path -> path.equals("/"));
            
            return !rootAllowed;
        }
    }
}
