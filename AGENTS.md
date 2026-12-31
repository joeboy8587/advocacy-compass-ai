<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Hypothesis Deck & investigator memory

- Machine-derived leads are aggregated in `src/lib/intelligence.functions.ts` and rendered only through `src/components/HypothesisDeck.tsx` — why: one roll-up keeps millions of `learned_patterns` / `mission_hypotheses` rows presentable as a handful of reviewable leads.
- Investigator verdicts live in `investigator_reviews` (unique on `item_kind,item_key`); only CONFIRMED / NOT_USEFUL propagate into `josiah_memory` — why: "needs review" is a holding state and must not bias generated briefs.
- Every AI generation path (`askInvestigator`, case briefs, daily narrative) injects `fetchInvestigatorMemory()` as a binding prompt section — why: human verdicts must override model output everywhere, not just in chat.

## Research-derived detectors
- Orbit / impossible-movement / identity-swap checks live in `src/lib/detection-upgrades.server.ts`, computed live from `detections` (anchored to MAX(captured_at)) and surfaced via the Hypothesis Deck kinds `orbit`/`kinematic`/`idswap` — why: each lead cites its published method, and live queries run in ~2s so no cache table is needed.
- Signal-layer check (`signalFor`, deck kind `signal`) compares FIRST_PARTY_RTL_SDR positions to same-5-second `adsb_icao` feed positions plus `soda_phy_fingerprints` ghost flags — why: raw_hex holds only the address (no full frames/I-Q), so our own antenna is the only independent signal witness; antenna/feed gaps stay WEAK because they are currently systemic.
- Frame-level check (`framesFor`, deck kind `frames`) re-verifies CRC-24, embedded address, and emergency status from `raw_messages` in JS — why: those are our own antenna's full frames, the only tamper-proof first-hand evidence we hold.

## Intelligence Vault

- Screenshot vision failures use sanitized, actionable messages while retaining pending originals and EXIF fields — why: provider diagnostics must not leak credentials or erase evidence.

- Screenshot capture uses offset-bearing EXIF as an absolute instant; legacy timestamp repairs retain the previous value in provenance, and time-of-day-only candidates never confirm an exact match — why: ambiguous phone clocks and double timezone conversion must not create false evidence links.

- Both Josiah chat entry points use shared question-specific read-only connector retrieval before generation; visible chat passes bounded conversation history — why: every provider sees relevant cases, filed research and detections instead of only a top-owner snapshot.
- NVIDIA and Ollama investigative replies use a shared bounded tool loop that handles native calls and complete allowlisted JSON actions before returning prose — why: an internal database command is not an answer and must never be saved as one.
- Shared Josiah prompts separate internal co-investigator dialogue from external brief drafting and describe only implemented tools; detection retrieval supplies Pacific timestamps — why: chat tone must not override evidence integrity or depend on model timezone arithmetic.
- Josiah's dynamic SQL executes in a gateway read-only transaction and detections use a parameterized dedicated tool — why: investigative access must not mutate records or depend on a particular operator.
- All filed research/analysis/screenshots live in Neon `vault_items` (SHA-256 unique) with AI recall cards, a pgvector embedding, and an entity graph (`vault_entities` + `vault_mentions`); logic in `src/lib/vault.server.ts` — why: one indexed memory lets every page and Josiah (`search_knowledge_vault`) show what was already found, preventing repeat work.

## Investigation references

- Multi-factor case reviews use a versioned block in existing case reviewer notes and the existing case-save path; they never change scores, case status or public-release approval — why: structured internal inquiry must stay separate from proof and publication.

- The standalone Network Graph uses bounded read-only network reads plus FAA identity reconciliation; previous labels and raw relationships remain preserved, with no scoring or ownership verification implied — why: stale identities must be corrected without turning saved relationships into confirmed findings.
- Network JSON exports use `buildNetworkExport` for loaded or explicitly filtered records, preserving edges, endpoint labels, metadata and truncation context — why: display filters must not silently omit relationship evidence.
- New company/decree reads use `investigation-references.server.ts` through the linked Neon connector and `reference-neon.server.ts` — why: one bounded read-only source feeds case UI, operator references, and both Josiah paths without duplicating evidence.
- Reference rows stay separate from machine leads, violation totals, scores and investigator memory; company matches require exact FAA title-owner names, and decree allegations expose aircraft-mention provenance — why: historical ownership, monitoring activity and unsupported legal claims must not become confirmed findings automatically.

## Military board and set-aside records

- The Military & Tactical board reads `aircraft_profiles` only, and labels each row with its identification basis from `src/lib/military.ts` (address block, profile flag, tactical role) — why: military identity is a stored fact to display, never a score, lead or reason to clear or condemn an aircraft.
- Set-Aside Records reads the archived violation-label tables through a fixed allowlist in `src/lib/set-aside.server.ts` and never writes them back — why: set-aside labels must stay visible for human review without re-entering violation totals, scores or case files.

## Aircraft Dossier

- The Aircraft Dossier (`src/lib/aircraft-dossier.server.ts`, `AircraftDossier.tsx`, `/dossier`) reads stored summary tables by indexed aircraft address only, shows each block's stored date, and never scans `detections` or computes a score — why: one lookup must stay fast and stale summaries must be visible as stale, not presented as live findings.
- Vault indexing instructions (`ANALYZE_SYSTEM`) treat every file as part of the Kern County institutional record and forbid relevance or "does not prove" disclaimers while still limiting cards to what the file says — why: defensive hedging erased sworn admissions and exact figures from recall cards.

