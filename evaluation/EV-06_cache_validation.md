# EV-06 — Cache Reuse and Stale-Result Prevention

## 1. Objective

Verify that Practice Desk reuses previously generated answers for identical queries while preventing outdated answers from being returned after the underlying document set changes.

## 2. Test Environment

| Component | Configuration |
|---|---|
| Backend | FastAPI |
| Database | PostgreSQL |
| Cache storage | assistant_query_cache |
| Cache key | Firm ID, client ID, question hash and document fingerprint |
| AI provider | Groq |
| Test framework | pytest |

## 3. Cache Design

The assistant query cache stores previously generated answers and their citation metadata.

A cache entry is scoped using:

- Firm ID.
- Client workspace ID.
- Normalized question hash.
- Document fingerprint.

This prevents cached answers from being reused across unrelated firms or client workspaces.

## 4. Test Case 1: Initial Query

**Input:** Ask:

"What is the grand total of the invoice?"

**Expected:**
- No matching cache entry exists.
- The system retrieves relevant document evidence.
- The assistant generates an answer.
- The answer and citations are saved in the cache.
- The response indicates `cache_hit: false`.

**Observed:** Record the actual API response.

## 5. Test Case 2: Repeated Query

**Input:** Ask the exact same question again without changing the document set.

**Expected:**
- The system finds the matching cache entry.
- The previously generated answer is returned.
- The original citations are preserved.
- No new LLM generation is required.
- The response indicates `cache_hit: true`.

**Observed:** A repeated identical question returned `cache_hit: true` in the local demonstration.

## 6. Test Case 3: Document Set Changes

**Input:** Modify or replace a document in the same client workspace, then ask the same question again.

**Expected:**
- The document fingerprint changes.
- The previous cache entry no longer matches.
- The assistant performs fresh retrieval.
- A new answer is generated from the updated evidence.
- The response indicates `cache_hit: false`.

**Observed:** Pending execution.

## 7. Test Case 4: Cross-Tenant Cache Isolation

**Input:** Two different firms ask the same question about their respective documents.

**Expected:**
- Each firm receives an answer based only on its own evidence.
- Cache entries are scoped by firm and client.
- One firm's cached answer must not be returned to another firm.

**Observed:** Pending dedicated execution.

## 8. Expected vs Observed Summary

| Validation | Expected | Observed |
|---|---|---|
| First query | Cache miss | Pending documentation |
| Repeated identical query | Cache hit | Verified in local demonstration |
| Changed document set | Cache miss | Pending execution |
| Different firm/client | Separate cache scope | Pending dedicated execution |

## 9. Evidence to Attach

- First-query API response showing `cache_hit: false`.
- Repeated-query API response showing `cache_hit: true`.
- Updated document record or fingerprint.
- API response after document modification.
- Cache table entries before and after the change.
- Relevant automated test output.

## 10. Evaluation Status

**Repeated-query reuse:** Verified in the local demonstration.

**Stale-result prevention:** Implementation uses a document fingerprint in the cache key, but the document-change scenario still requires execution evidence.

**Cross-tenant cache isolation:** Implemented through tenant-scoped cache keys and database access controls; dedicated test evidence is pending.

## 11. Limitations

- Cache correctness depends on the document fingerprint accurately representing the eligible document set.
- Changes to relevant document content must result in a changed fingerprint.
- Cache invalidation and concurrent updates should receive additional testing under production workloads.
- Cache hits should preserve the original citation metadata and its relationship to the evidence used to generate the answer.

---
**Project:** Practice Desk
**Evaluation ID:** EV-06
**Area:** Cache Reuse and Stale-Result Prevention
