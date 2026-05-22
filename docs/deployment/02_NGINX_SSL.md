# Nginx SSL/TLS Setup Guide

> How to obtain and configure SSL certificates for the Para Panteri Store Bot reverse proxy.

---

## Overview

The Nginx configuration at `infra/nginx/parapanteri-store-bot.conf` is pre-configured with TLS placeholders. This guide covers:

1. **Option A:** Let's Encrypt (recommended - free, automatic)
2. **Option B:** Manual certificate purchase/import

---

## Option A: Let's Encrypt with Certbot

### Prerequisites

- [x] Nginx installed and configured
- [x] Domain DNS pointing to your server
- [x] Port 80 and 443 open in firewall
- [x] Nginx sites-enabled configuration created

### Step 1: Install Certbot

```bash
sudo apt update
sudo apt install -y certbot python3-certbot-nginx
```

### Step 2: Stop Nginx (required for standalone mode)

```bash
sudo systemctl stop nginx
```

### Step 3: Obtain Certificates

```bash
# Replace with your actual domains
sudo certbot certonly --standalone \
  -d api.yourdomain.com \
  -d admin.yourdomain.com
```

You'll see:

```
Successfully received certificate.
Certificate is saved at: /etc/letsencrypt/live/yourdomain.com/fullchain.pem
Private key is saved at: /etc/letsencrypt/live/yourdomain.com/privkey.pem
```

### Step 4: Update Nginx Configuration

Edit `/etc/nginx/sites-available/parapanteri-store-bot.conf`:

1. Uncomment the SSL server block `listen 443 ssl http2;`
2. Uncomment these lines in both server blocks:

```nginx
ssl_certificate     /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
ssl_trusted_certificate /etc/letsencrypt/live/yourdomain.com/chain.pem;
ssl_protocols       TLSv1.2 TLSv1.3;
ssl_ciphers         ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384;
ssl_prefer_server_ciphers off;
ssl_session_cache   shared:SSL:10m;
ssl_session_timeout 1d;
add_header Strict-Transport-Security "max-age=63072000" always;
```

3. Uncomment the HTTP→HTTPS redirect in the first server block:

```nginx
return 301 https://$host$request_uri;
```

### Step 5: Test and Reload

```bash
sudo nginx -t
sudo systemctl reload nginx
```

### Step 6: Auto-Renewal

Let's Encrypt certificates expire after 90 days. Certbot sets up auto-renewal via systemd timer:

```bash
# Check timer status
sudo systemctl status certbot.timer

# Test renewal (dry run)
sudo certbot renew --dry-run

# If all good, force renewal
sudo certbot renew
```

---

## Option B: Commercial / Existing Certificate

If you have a certificate from another provider (DigiCert, Comodo, etc.):

### Step 1: Copy Certificates to Server

```bash
# Create certificates directory
sudo mkdir -p /etc/letsencrypt/live/yourdomain.com

# Copy your certificate files
sudo cp your cert.crt /etc/letsencrypt/live/yourdomain.com/fullchain.pem
sudo cp your cert.key /etc/letsencrypt/live/yourdomain.com/privkey.pem
sudo cp your ca-bundle.crt /etc/letsencrypt/live/yourdomain.com/chain.pem

# Set permissions
sudo chmod 600 /etc/letsencrypt/live/yourdomain.com/privkey.pem
```

### Step 2: Update Nginx Configuration

Uncomment the SSL sections as shown in Option A, Step 4.

### Step 3: Test and Reload

```bash
sudo nginx -t
sudo systemctl reload nginx
```

---

## SSL Configuration Details

### Security Headers

The Nginx config includes these security headers (enabled always):

```nginx
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "no-referrer" always;
add_header Strict-Transport-Security "max-age=63072000" always;
```

### SSL Rating

With the default configuration, you should achieve an **A+** rating on [SSLLabs](https://www.ssllabs.com/ssltest/).

### TLS 1.3 Support

TLS 1.3 is enabled by default. To verify:

```bash
openssl s_client -connect api.yourdomain.com:443 -tls1_3
```

---

## Stripe Webhook Considerations

Stripe webhooks require the **raw request body** for signature verification. The Nginx config disables `proxy_request_buffering` for `/api/v1/webhooks/stripe`:

```nginx
location /api/v1/webhooks/stripe {
    proxy_request_buffering off;
    # ...
}
```

This ensures the raw body is forwarded to the API without modification.

---

## Testing

### Test SSL Certificate

```bash
# Check certificate details
openssl s_client -connect api.yourdomain.com:443 -showcerts

# Check expiration
echo | openssl s_client -connect api.yourdomain.com:443 2>/dev/null | openssl x509 -noout -dates
```

### Test SSL Rating

Visit: https://www.ssllabs.com/ssltest/analyze.html?d=api.yourdomain.com

### Test Stripe Webhook

After SSL is configured, test your Stripe webhook:

```bash
# Forward webhook to local
stripe listen --forward-to localhost:8100/api/v1/webhooks/stripe

# In another terminal, trigger a test event
stripe trigger payment_intent.succeeded
```

---

## Troubleshooting

### Certificate not loading

```bash
# Check nginx error logs
sudo tail -f /var/log/nginx/error.log

# Verify certificate paths in nginx config
grep "ssl_certificate" /etc/nginx/sites-available/parapanteri-store-bot.conf
```

### Mixed content warnings

Ensure all resources (images, fonts, etc.) are served over HTTPS. Check browser console for details.

### HSTS warning

Once Strict-Transport-Security is enabled, it's difficult to undo. Test thoroughly on staging first.