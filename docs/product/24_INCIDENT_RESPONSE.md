# 24 — Incident Response

## Overview

This document defines the incident response process for Para Panteri. All incidents must be logged in the system via the **Olaylar (Incidents)** page in the admin panel.

---

## Incident Types

| Type | Description |
|------|-------------|
| `FAILED_DELIVERY` | Telegram delivery failed after payment |
| `PAYMENT_AMBIGUOUS` | Crypto payment amount unclear |
| `PAYMENT_DISPUTE` | Customer disputes payment |
| `REFUND_REQUEST` | Customer requests refund |
| `ABUSE_REPORT` | Fraud, bot abuse, or exploitation |
| `SYSTEM_ERROR` | Bug or unexpected system behavior |
| `OTHER` | Catch-all for unusual cases |

## Severity Levels

| Level | Meaning | Response Time |
|-------|---------|---------------|
| `LOW` | Minor issue, no immediate impact | 24 hours |
| `MEDIUM` | Affected customer(s), work-around exists | 4 hours |
| `HIGH` | Payment loss risk or multiple customers affected | 1 hour |
| `CRITICAL` | System down or active exploitation | 15 minutes |

---

## Response Playbooks

### FAILED_DELIVERY

**Detection:** Order status = FAILED or customer reports missing item.

**Steps:**
1. Open **Olaylar** page → Create Incident → Type: `FAILED_DELIVERY`
2. Link the order ID
3. Check delivery logs in order detail
4. Identify root cause:
   - Telegram blocked → retry with different message
   - Bot token invalid → fix token, retry
   - Stock exhausted → mark `NEEDS_MANUAL_REVIEW`, manually fulfill
5. Resolve: either retry delivery or manually fulfill + mark incident RESOLVED

**Prevention:** Keep DISABLE_DELIVERY_AUTO_RETRY off during stable operation.

---

### PAYMENT_AMBIGUOUS (Crypto)

**Detection:** Payment status = NEEDS_REVIEW, amount differs from expected.

**Steps:**
1. Open **Ödeme İnceleme** page
2. Check transaction on TronScan (tronscan.org)
3. Determine:
   - Amount overpaid → manual settlement, mark order PAID
   - Amount underpaid → contact customer for remainder or issue partial refund
   - Wrong address → reject, note refund address if provided
4. Add manual settlement note via **Olaylar** → add note with reasoning
5. Mark order PAID if settling
6. Mark incident RESOLVED

**Prevention:** Set MAX_CRYPTO_PENDING_AMOUNT to limit exposure.

---

### PAYMENT_DISPUTE

**Detection:** Customer claims payment not received, Stripe shows paid.

**Steps:**
1. Check Stripe dashboard for payment status
2. Verify webhook was received: check paymentWebhookEvent table
3. If webhook missed → manually mark order PAID via admin
4. If genuine issue → escalate to OWNER
5. Log as incident with full context

---

### REFUND_REQUEST

**Steps:**
1. Verify payment was received (Stripe or crypto)
2. If Stripe: process via Stripe dashboard (not automated in-app)
3. If crypto: send USDT manually to customer's refundAddress (if provided)
4. Record refund in Order notes
5. Mark incident RESOLVED

**Note:** No automatic refunds are implemented. All refunds require manual processing by ADMIN or OWNER.

---

### ABUSE_REPORT

**Detection:** Suspicious activity patterns, exploitation attempts.

**Steps:**
1. Identify affected orders/customers
2. Freeze delivery for suspicious orders
3. Block customer Telegram ID if necessary
4. Document evidence in incident
5. Escalate to OWNER if criminal activity suspected

---

### SYSTEM_ERROR

**Detection:** API errors, unexpected behavior, crashes.

**Steps:**
1. Check application logs: `docker compose logs api --tail=100`
2. Identify error pattern
3. If critical (payment processing affected):
   - Enable kill switch: DISABLE_BUYING=true
   - Restart affected service
4. Document in incident with error logs
5. After fix: disable kill switch

---

## Incident Workflow

```
[OPEN] → Investigate → [IN_PROGRESS]
                              ↓
              Fixed? → Yes → [RESOLVED]
                         No → [ESCALATED] → OWNER review
```

---

## Creating an Incident

1. Go to **Olaylar** in admin panel
2. Click **+ Yeni Olay**
3. Select type and severity
4. Link related order/payment if applicable
5. Add notes describing the issue
6. Submit

---

## Resolving an Incident

1. Open incident detail
2. Document final resolution in notes
3. Click **Çöz** (Resolve)
4. resolvedAt timestamp is recorded automatically

---

## Escalation

Incidents marked `ESCALATED` require OWNER involvement. The OWNER Telegram ID receives alerts for critical issues.

Escalate when:
- Refund amount > $100
- Potential criminal activity
- System-wide impact
- Repeat offense by same customer

---

## Post-Incident Review

For HIGH/CRITICAL incidents:
1. Document root cause
2. Document fix applied
3. Identify preventive measures
4. Update runbook if procedure needs change
5. Close incident after review