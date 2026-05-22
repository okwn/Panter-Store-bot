# 25 — Refund and Manual Settlement

## Overview

Para Panteri does **not** implement automatic refunds. All refunds and manual settlements require ADMIN or OWNER action. This document describes the process.

---

## Crypto Overpayment Settlement

### Scenario: Customer overpaid

When a crypto payment is received with amount exceeding the expected order total:

**Step 1: Verify on TronScan**
1. Go to tronscan.org
2. Search the transaction hash
3. Verify:
   - From address matches customer's claimed address
   - Amount received ≥ expected amount
   - Transaction confirmed (19+ confirmations for TRC20)

**Step 2: Decision Tree**

| Situation | Action |
|-----------|--------|
| Overpaid ≤ $1 | Settle order, keep difference as goodwill |
| Overpaid > $1, < $10 | Settle order, contact customer about remainder |
| Overpaid ≥ $10 | Contact customer, confirm refund preference |
| Wrong address sent | Reject, attempt to return funds if economically viable |

**Step 3: Record Settlement**

1. Go to **Olahlar** → Create Incident: Type=`PAYMENT_AMBIGUOUS`
2. In the payment record, add **Manual Settlement Note** explaining the decision
3. If keeping overpayment: mark order PAID, note rationale
4. If refunding: proceed to manual refund process

**Step 4: Execute Refund (if applicable)**

Manual crypto refund:
```
Send USDT via Tron network to customer's refund address
Amount = overpaid amount - order total
Network fee is customer's responsibility if refund is due to their error
```

**Important:** Always record the refund transaction hash in the incident notes.

---

## Stripe Refund Process

### Scenario: Customer disputes Stripe payment

1. Go to **Stripe Dashboard** → Payments
2. Locate the payment
3. Select "Refund" and choose reason
4. Record refund in order notes in admin panel

Note: Stripe refunds can take 5-10 business days to appear on customer's statement.

---

## Crypto Partial Payment Settlement

### Scenario: Customer underpaid

| Situation | Action |
|-----------|--------|
| Underpaid ≤ 1% | Accept, settle order |
| Underpaid 1-5% | Contact customer for remainder |
| Underpaid > 5% | Do not fulfill. Request remainder or refund |

---

## Refund Address Collection

When a crypto refund may be needed, customers can provide a TRC20 refund address:

1. Admin asks customer for their USDT TRC20 address
2. Admin records it in the Payment record's `refundAddress` field
3. If refund is due, send to that address

**Warning:** Always verify the refund address is a valid TRC20 address before sending. USDT sent to wrong address is **irrecoverable**.

---

## Manual Settlement Process

When an unusual payment situation requires human judgment:

1. **Document** the situation in an Incident
2. **Verify** all facts (amounts, addresses, timestamps)
3. **Decide** the appropriate action using the decision trees above
4. **Record** the decision rationale in the `manualSettlementNote` field on the Payment
5. **Execute** the action (mark order, send funds, etc.)
6. **Close** the incident with resolution notes

---

## Settlement Decision Matrix

| Payment Type | Issue | Settlement |
|---|---|---|
| Stripe | Customer claims not received | Verify webhook → mark PAID if confirmed |
| Stripe | Customer disputes | Process via Stripe dashboard |
| Crypto | Overpaid | Settle order, refund difference if > $1 |
| Crypto | Underpaid | Request remainder or refund |
| Crypto | Wrong address | Attempt return if economically feasible |
| Crypto | Never arrived (waited > 1 hour) | Check TronScan, mark accordingly |

---

## Never Do

- **Never** automatically send funds without verification
- **Never** delete payment records
- **Never** process refunds without documentation in the system
- **Never** send USDT to an unverified address
- **Never** skip incident logging for manual interventions

---

## Audit Trail

All manual settlements must be recorded:
1. In the **Incident** (linked to order/payment)
2. In the **Payment** `manualSettlementNote` field
3. In **Audit Logs** (automatically created on admin actions)

This three-layer audit trail ensures all manual interventions are traceable.