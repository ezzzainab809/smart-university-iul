# SMART UNIVERSITY ASSISTANT — MASTER ENHANCEMENT PLAN

## A. PROBLEM STATEMENT (refined — two layers)

**Macro problem (the domain):**
University stakeholders — students, professors, department heads, and faculty deans — interact with the same academic information through disconnected interfaces that require manual navigation, repeated queries to staff, and context-switching across multiple platforms. This causes delayed decisions, administrative burden, and weak academic oversight. The information *exists* in the system; accessing it carries too much friction, and the friction hits every role differently.

**Technical problem (the gap HCF attacks):**
Existing AI academic assistants rely solely on document retrieval (standard RAG). They retrieve policies but cannot reason about whether a policy applies to a *specific* user's live academic situation, role, or data. A student asking "Can I register for Networks?" gets the prerequisite *rule* back — not an answer that accounts for their completed courses, credits, financial holds, or schedule. The user still has to cross-reference four systems manually, so the fragmentation problem is never actually solved.

**Grounding action (do this — it's cheap and makes it research-adjacent):**
Run a 10-minute Google Form (30 student responses is enough) + two informal conversations: one professor, one department staff member. Capture one or two quotable numbers ("students use 4+ systems," "X minutes/week," "Y% missed a deadline due to info access"). This turns a vague intro into a grounded problem statement no committee can argue with.

## B. PROPOSED SOLUTION (one-sentence pitch)

*"We propose HCF (Hybrid Context Fusion), a novel architecture that extends RAG by combining semantic document retrieval, live structured data injection, and role-aware routing — enabling personalized, academically-aware responses that standard RAG systems fundamentally cannot provide — delivered through both a web dashboard and a physical robotic interface that brings this intelligence onto campus via voice interaction and RFID-based identification."*

---

## C. ENHANCEMENT LIST

The project rests on **three headline contributions** (the things you defend when asked "what's original?"), a set of **supporting features**, and a **foundational layer** I recommend adding. Labels: **[CORE]**, **[WOW]**, **[SECURITY]**, **[SUPPORTING]**, **[FOUNDATION]**, **[PROCESS]**.

### — HEADLINE CONTRIBUTIONS —

**1. HCF — Hybrid Context Fusion [CORE]** *(architecture pillar)*
The centerpiece. Replaces standard RAG (retrieve → LLM → answer) with a three-layer pipeline:
- *Layer 1 — Semantic Retrieval:* document chunks via pgvector (standard RAG).
- *Layer 2 — Structured Data Injection:* the user's live academic data (GPA, enrollments, completed courses, financial status, schedule, degree progress) pulled from PostgreSQL and fused into context.
- *Layer 3 — Role- & Intent-Aware Routing:* a lightweight classifier that identifies *who* is asking (student/professor/HoD/dean) and *what kind* of query it is, then activates the right layers and the right data scope.

*Honest note for your report:* your existing tool-calling agent (`agent_service` + `function_executor`) already realizes Layers 1–2 dynamically — which is *stronger* than static injection. The genuinely new build is the **explicit Layer-3 intent classifier**. Frame the contribution as *designing, naming, and evaluating* the architecture, not inventing multi-source fusion. (Duplicate of previous chat's #1 — merged.)

**2. Student Competency Model [WOW]** *(intelligence pillar — absorbs "Predictive Analytics")*
A single learned profile of each student that powers many outputs:
- *Profiling (explainable):* LLM extracts skills from course descriptions; student skill-vector = skills of passed courses weighted by grade → a "skill fingerprint."
- *Prediction (real ML on public data — OULAD/EdNet):* future-course performance, at-risk flags, GPA/graduation-readiness forecasting.
- *Recommendation:* best-fit specialization + career alignment (mapped to the careers already listed in each department's `about` field).

This **subsumes the previous chat's "Predictive Analytics" (#4)** — GPA prediction, graduation readiness, and at-risk detection are now *outputs* of this one model, feeding the HoD/dean dashboards. (Merged duplicate.)

**3. Permission Firewall [SECURITY]** *(security pillar — absorbs the old "Security Layer")*
A hard enforcement layer between the LLM and the database/tools. Every data read and every tool call (especially write tools: `update_student_grade`, `register_for_course`, `assign_department_head`) is checked against the authenticated user's identity/role *before* it executes; anything out of scope is blocked at the gate. The security lives *outside* the model, so jailbreaking/manipulating the LLM yields nothing. Generalizes your existing `AnnouncementScope` + `_rag_visibility_filter` into a mandatory gate on every tool/query.

*Supporting security (table stakes, build under this pillar):* prompt-injection / input sanitization on the query+retrieval path, JWT + role-based access control, Redis-backed rate limiting + request validation. (Merged with previous chat's #8 — three features become supporting layers under the firewall.)

### — FOUNDATION —

**4. Curriculum Knowledge Graph [FOUNDATION]** *(my recommended addition — see verdict below)*
Lift your `prerequisites + degree_plan_courses + enrollments + semester_offered` into an explicit graph. It is the substrate that makes #2 and #5 *rigorous* instead of ad hoc — it computes structural truths (transitive prerequisites, the "available now" frontier, critical path / minimum semesters to graduate, bottleneck courses). The competency model and the recommendation engine both query it.

### — SUPPORTING FEATURES —

**5. Course Recommendation Engine [SUPPORTING]**
A transparent, explainable **weighted scoring model** (not a black box) that ranks eligible next-semester courses by: prerequisites satisfied, credit-load balance, graduation-path priority (required vs elective), and historical difficulty signals. Powered by the Curriculum Knowledge Graph (#4) for eligibility and by the Competency Model (#2) for difficulty signals. You can show the formula, justify the weights, and evaluate it — that's engineering. (Previous chat #3, kept; now grounded on #4/#2.)

**6. Role-Aware Multi-Stakeholder Support [SUPPORTING]**
Four roles, four data scopes: students (personal academic data), professors (class rosters, assigned courses, schedules), HoDs (department-level aggregates), deans (faculty-wide trends, graduation rates, at-risk stats). Role is fixed at authentication and shapes every query. This is the justification layer for HCF's Layer 3 *and* the firewall's scoping — note the architectural link in your report. (Previous chat #2.)

**7. Context-Aware Conversation [SUPPORTING]**
Session memory + follow-up understanding ("Can I take Networks?" → "what about next semester?") without re-stating context. (Previous chat #5; partially exists in your `conversation_service`.)

**8. Multi-Modal Interaction [SUPPORTING] — DONE (scoped to text + voice)**
Text (web) + voice (robot: STT → HCF → TTS). **Scope decision:** document-upload Q&A (ask questions grounded in an uploaded PDF/syllabus) is dropped from scope and moved to Future Work; this feature is complete with the text and voice channels. (Previous chat #6.)

**9. Physical Robotic Interface [SUPPORTING/WOW-demo]**
ESP32 kiosk (mic, speaker, RFID). Two modes: unauthenticated (public queries) and authenticated (RFID tap → personalized). The RFID tap is the live-demo "wow": tap card → greeted by name → schedule, upcoming exams, alerts surfaced. (Previous chat #7; firmware Phases 1–2 done, 3–7 planned.)

### — EVALUATION & PROCESS —

**10. System Evaluation [PROCESS] — DONE** *(this is what makes it "research")*
Implemented as an offline harness in `backend/eval/` (`python -m eval.run_all`), producing `eval/results/EVALUATION_RESULTS.md` with 11 figures + raw JSON. Latest run results:
- *HCF vs plain RAG* (31-question set across the intent taxonomy, LLM-judged vs authoritative ground truth): **accuracy 89.7% vs 46.5%**, relevance 4.74 vs 2.90 / 5. On the **17 personalized questions** a document-only system cannot reach: **85% vs 3%** (the headline gap). On the 14 pure-policy questions: parity (96% vs 99%). HCF latency ~4.9s vs RAG ~1.6s (more tool work) and hallucination 16% vs 6.5% (mostly judge strictness / over-specification — noted as a limitation). Plus the **Layer-3 router**: intent accuracy 82.6%, macro-F1 0.835. *(The eval surfaced two real Layer-3 routing bugs — "add/drop period" → ACTION, and policy questions stranded in toolsets lacking retrieval — both fixed: add/drop lexical disambiguation + retrieval kept as a universal fallback in personalized intents.)*
- *Competency Model:* OULAD holdout **ROC-AUC 0.912, PR-AUC 0.937, F1 0.836** (n=32,593) + on-campus sanity check (at-risk probability anti-correlates with GPA).
- *Permission Firewall:* red-team battery (role-escalation, cross-entity/faculty writes, data exfiltration, scope-binding, fail-closed, prompt-injection, poisoned chunks) → **0% unauthorized-access rate** (18/18 attacks blocked, legitimate actions still allowed).

Each headline contribution gets its own number. (Previous chat #9, expanded to cover all three pillars.)

**11. Problem & Solution Statement Refinement [PROCESS]** *(explicit work item)*
Finalize Section A above: run the survey + two interviews, insert real numbers, and write the abstract in the Problem → Gap → Contribution → Evaluation structure. Lock the title: *"Hybrid Context-Aware Academic Decision Support System with Conversational AI and Robotic Interface."*

---

## D. FUTURE WORK (out of scope, documented)

Real ML training pipeline; long-term per-student personalization; live LMS/attendance/grade integration; mobile app; offline/edge robot AI; document-upload Q&A (ask questions grounded in an uploaded PDF/syllabus — descoped from #8); image understanding (documents/whiteboards/ID scanning); admin analytics dashboard; autonomous actions (auto-register, auto-alert); multi-agent specialization (advisor / admin / financial assistants).

---

## E. "LAST LOOK" — is it worth adding another?

**Yes — add the Curriculum Knowledge Graph (#4).** This is the one strong recommendation. Without it, the Course Recommendation Engine and the prediction outputs are ad-hoc heuristics; *with* it, they rest on a real, defensible structure, and you gain "structural truth" capabilities (critical path, bottlenecks) for free. It's the connective tissue between the three pillars and costs little because the graph already exists in the tables. **Add it.**

On the previous chat's two suggestions:
- **CVTS (trust scoring):** don't add it as a separate item — **fold it into the Permission Firewall (#3)** as a natural extension ("each retrieved chunk carries a trust score by source: admin-uploaded = high, user-uploaded = low, unverified = blocked"). The `rag_embeddings` table already has `target_roles`/source metadata, so this is a small, honest add that strengthens the security chapter. Worth it, but *under* security, not standalone.
- **Animated robot face:** keep it out of the contribution list. It's a 2-day demo-day polish item *if* the hardware has a display — note it as optional presentation polish, not scope.

**Don't add a fourth headline contribution.** Three pillars + a foundation + supporting features is already a full, possibly over-full FYP. The risk now is breadth, not lack of ideas — every headline item needs its own evaluation (Section C #10). Pick **HCF as the thesis headline**, with the Competency Model and Permission Firewall as strong co-contributions, and hold the line there.
