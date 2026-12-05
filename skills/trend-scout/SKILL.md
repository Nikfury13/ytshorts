---
name: trend-scout
description: Finds broad global and India-relevant trending topics across all categories, then ranks them for animated YouTube Shorts. Use when the user asks what is trending, what to make next, viral topic ideas, or a daily Shorts topic shortlist.
---

# /trend-scout — global Shorts trend radar

Find topics that are gaining attention across the internet, not just within one channel niche. The output is research, not a guarantee of views.

## Research scope

Scan a balanced mix of:
- Breaking news and unusual events
- Entertainment, films, celebrities and music
- Sports and major events
- Gaming and internet culture
- AI, technology and consumer products
- Science, space, nature and discoveries
- History, mysteries and explainers
- Memes and emerging social-media formats

Use dated, public sources. Prefer primary sources for factual claims and multiple independent sources for a trend signal. Check both worldwide interest and India relevance where useful. Do not assume the user's audience geography unless specified.

## Method

1. Search broad cross-category trend sources and current public discussions.
2. Verify that each candidate is genuinely current; record the date and source links.
3. Separate a topic's popularity signal from whether it is suitable for animation.
4. When public YouTube video data is available, compare candidate videos with at least four recent uploads from the same channel. Use `../shorts/research/swipe.py` if Python is available. Do not compare raw views across unrelated channels.
5. Score candidates out of 100:
   - Trend momentum (0–25): dated, observed evidence only.
   - Outlier strength (0–20): only when channel-level comparison data exists.
   - Broad audience relevance (0–15).
   - Animation/story potential (0–20).
   - Hook potential (0–10).
   - Shelf life (0–10).
   Missing metrics stay unmeasured; do not invent scores.
6. Remove topics that depend on copyrighted footage, unverifiable rumours, unsafe instructions, graphic detail or misleading claims. A trend can be explained with original animation, diagrams, maps or fictionalized illustrative scenes without copying footage.
7. Rank the strongest candidates for 20–40 second Shorts. State why each is visually producible and which existing animation style might fit. Do not force a Minecraft or Zach-style engine if its template cannot support the story.

## Output

Give 15–30 topics unless the user asks for a different number. For each:
- Topic and category
- Why it is trending, with date and source links
- What is confirmed vs unverified
- Animation-friendly angle
- One opening hook
- Best-fit visual style/engine
- Evidence confidence: high / medium / low

Finish with the five best production opportunities. Explain the ranking briefly. Do not promise virality, invent view counts, or present stale evergreen topics as today's trends.

If current web research is unavailable, say so and do not fabricate a "today" list. Offer evergreen animation-friendly topics separately, clearly labelled.
