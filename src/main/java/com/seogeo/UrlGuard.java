package com.seogeo;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;

public class UrlGuard {
    
    /**
     * Validates a URL and resolves its hostname to check for unsafe addresses.
     * @param url The URL to validate
     * @throws IllegalArgumentException if the URL is invalid or resolves to a blocked address
     */
    public static void validate(String url) {
        URI uri;
        try {
            uri = new URI(url);
        } catch (Exception e) {
            throw new IllegalArgumentException("Invalid URL format");
        }
        
        String scheme = uri.getScheme();
        if (scheme == null || (!scheme.equals("http") && !scheme.equals("https"))) {
            throw new IllegalArgumentException("Only HTTP and HTTPS protocols are allowed");
        }
        
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new IllegalArgumentException("URL must have a valid hostname");
        }
        
        // Resolve hostname to IP address
        InetAddress address;
        try {
            address = InetAddress.getByName(host);
        } catch (UnknownHostException e) {
            throw new IllegalArgumentException("Couldn't find that domain. Check the spelling.");
        }
        
        // Check for blocked address types
        if (address.isLoopbackAddress()) {
            throw new IllegalArgumentException("Access to loopback addresses is not allowed");
        }
        
        if (address.isAnyLocalAddress()) {
            throw new IllegalArgumentException("Access to any-local addresses is not allowed");
        }
        
        if (address.isLinkLocalAddress()) {
            throw new IllegalArgumentException("Access to link-local addresses is not allowed");
        }
        
        if (address.isSiteLocalAddress()) {
            throw new IllegalArgumentException("Access to site-local (private) addresses is not allowed");
        }
        
        if (address.isMulticastAddress()) {
            throw new IllegalArgumentException("Access to multicast addresses is not allowed");
        }
        
        // Check for IPv6 unique-local addresses (fc00::/7)
        byte[] bytes = address.getAddress();
        if (bytes.length == 16) { // IPv6
            int firstByte = bytes[0] & 0xFF;
            if ((firstByte & 0xFE) == 0xFC) { // fc00::/7
                throw new IllegalArgumentException("Access to unique-local IPv6 addresses is not allowed");
            }
        }
    }
}
