/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  WEIGHTED DECISION MATRIX (WDM) — remedial recommendation engine
 *
 *  Triggered when a learner FAILS a phase quiz. Every curated content item in
 *  the phase is treated as a candidate "alternative" and scored against four
 *  criteria drawn from data the platform can observe at the point of failure
 *  (as described in Chapter 2.4.3 of the report):
 *
 *    C1  Topic match        (weight 0.35) — resource covers the topic areas
 *        the learner got wrong, ranked by how often each was missed.
 *    C2  Attempt-based depth (weight 0.25) — 1st failure → core review (depth
 *        2–3); more failures → deeper, heavier resources (depth 4–5).
 *    C3  Time-on-content     (weight 0.25) — spent little time on the phase →
 *        re-learn (video/article); spent a lot → practise (hands-on).
 *    C4  Phase-level fit     (weight 0.15) — early phases favour video;
 *        later phases favour practice.
 *
 *  Each candidate gets  composite = Σ (weight_i × score_i)
 *  and the top candidates are returned WITH the per-criterion breakdown so
 *  the UI can show the learner a transparent rationale.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const WDM_WEIGHTS = {
  topicMatch: 0.35,
  attemptDepth: 0.25,
  timeSpent: 0.25,
  phaseLevel: 0.15
};

const CRITERIA_LABELS = {
  topicMatch: 'Topic match',
  attemptDepth: 'Depth for your attempt count',
  timeSpent: 'Fit with time you spent on content',
  phaseLevel: 'Fit with this phase level'
};

/**
 * @param {object} ctx
 *  - phase: { id, phase_order, name }
 *  - items: content rows of the phase [{ id, title, resource_type, topic, depth, source, url }]
 *  - failedTopics: [{ topic, count }] sorted desc (which topics were missed, how often)
 *  - attemptNumber: 1-based count of failed attempts in this session chain
 *  - timeSpentSeconds: total time the learner spent on this phase's content
 *  - contentCount: how many content items the phase has (to estimate "expected" time)
 * @returns top-3 recommendations with transparent score breakdowns
 */
export function recommend(ctx) {
  const { phase, items, failedTopics, attemptNumber, timeSpentSeconds, contentCount } = ctx;

  // Expected study time ≈ 20 focused minutes per content item.
  const expectedSeconds = contentCount * 20 * 60;
  const exploredRatio = Math.min(timeSpentSeconds / Math.max(expectedSeconds, 1), 2);
  const explored = exploredRatio >= 0.6; // "watched/read a lot but still failed"
  const phaseLevel = phase.phase_order || 1;

  // Rank of a topic in the learner's weak list (0 = weakest).
  const weakRank = new Map(failedTopics.map((t, i) => [t.topic, i]));
  const worstRank = Math.max(failedTopics.length - 1, 0);

  const scored = items.map((item) => {
    // C1 — topic match (0..1)
    let sTopic;
    const rank = weakRank.get(item.topic);
    if (failedTopics.length === 0) {
      sTopic = 0.5; // no topic signal → neutral
    } else if (rank === undefined) {
      sTopic = 0.2; // doesn't cover a missed topic
    } else {
      sTopic = 1 - rank / (worstRank + 1); // 1 for the worst topic → 0 for the least-missed
    }

    // C2 — attempt-based depth (0..1)
    const targetDepth = attemptNumber >= 3 ? 4.5 : attemptNumber === 2 ? 3.5 : 2.5;
    const sDepth = Math.max(0, 1 - Math.abs(item.depth - targetDepth) / 4);

    // C3 — time-on-content fit (0..1)
    let sTime;
    if (explored) {
      // Learner engaged heavily but failed → hands-on practice first.
      sTime = item.resource_type === 'practice' ? 1 : item.resource_type === 'article' ? 0.55 : 0.35;
    } else {
      // Under-explored the material → re-learn with video/article first.
      sTime = item.resource_type === 'video' ? 1 : item.resource_type === 'article' ? 0.7 : 0.4;
    }

    // C4 — phase-level fit (0..1)
    let sLevel;
    if (phaseLevel === 1) {
      sLevel = item.resource_type === 'video' ? 1 : item.resource_type === 'article' ? 0.75 : 0.5;
    } else if (phaseLevel === 2) {
      sLevel = item.resource_type === 'article' ? 1 : item.resource_type === 'video' ? 0.7 : 0.6;
    } else {
      sLevel = item.resource_type === 'practice' ? 1 : item.resource_type === 'article' ? 0.7 : 0.55;
    }

    const composite =
      WDM_WEIGHTS.topicMatch * sTopic +
      WDM_WEIGHTS.attemptDepth * sDepth +
      WDM_WEIGHTS.timeSpent * sTime +
      WDM_WEIGHTS.phaseLevel * sLevel;

    return {
      content: {
        id: item.id,
        title: item.title,
        source: item.source,
        url: item.url,
        resource_type: item.resource_type,
        topic: item.topic
      },
      composite: Math.round(composite * 1000) / 1000,
      breakdown: {
        [CRITERIA_LABELS.topicMatch]: { score: sTopic, weight: WDM_WEIGHTS.topicMatch, weighted: round2(sTopic * WDM_WEIGHTS.topicMatch) },
        [CRITERIA_LABELS.attemptDepth]: { score: sDepth, weight: WDM_WEIGHTS.attemptDepth, weighted: round2(sDepth * WDM_WEIGHTS.attemptDepth) },
        [CRITERIA_LABELS.timeSpent]: { score: sTime, weight: WDM_WEIGHTS.timeSpent, weighted: round2(sTime * WDM_WEIGHTS.timeSpent) },
        [CRITERIA_LABELS.phaseLevel]: { score: sLevel, weight: WDM_WEIGHTS.phaseLevel, weighted: round2(sLevel * WDM_WEIGHTS.phaseLevel) }
      },
      matchedTopic: weakRank.has(item.topic),
      reason: reasonFor(item, explored, phaseLevel, weakRank.has(item.topic))
    };
  });

  scored.sort((a, b) => b.composite - a.composite);
  return {
    weights: WDM_WEIGHTS,
    criteria: Object.keys(CRITERIA_LABELS),
    context: {
      explored,
      exploredRatio: Math.round(exploredRatio * 100) / 100,
      attemptNumber,
      weakestTopics: failedTopics.slice(0, 3).map((t) => t.topic)
    },
    recommendations: scored.slice(0, 3)
  };
}

function reasonFor(item, explored, phaseLevel, matched) {
  const bits = [];
  if (matched) bits.push(`targets a topic you missed (${item.topic})`);
  if (explored) {
    bits.push(item.resource_type === 'practice' ? 'you already studied the material, so hands-on practice is the next step' : 'a lighter re-read before more practice');
  } else {
    bits.push(item.resource_type === 'video' ? 'you spent limited time on the material, so a visual walk-through first' : 'a focused re-read of the core material');
  }
  if (phaseLevel >= 3 && item.resource_type === 'practice') bits.push('applied-level phases benefit most from implementation practice');
  return bits.slice(0, 2).join('; ');
}

const round2 = (n) => Math.round(n * 100) / 100;
