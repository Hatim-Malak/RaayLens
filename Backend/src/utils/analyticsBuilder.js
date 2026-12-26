const { toIdString } = require('./objectId');

/**
 * Normalize a feature request label for grouping while preserving readable casing.
 * @param {string} raw
 * @returns {string}
 */
function normalizeRequestKey(raw) {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Build deterministic, plain-English dashboard analytics from stored MongoDB reviews.
 * Computes summary takeaways, rating histogram, topic praise vs complaint matrix,
 * chronological timeline, feature requests, and per-store comparison with 0 LLM cost.
 *
 * @param {object} product
 * @param {Array<object>} reviews
 * @returns {object}
 */
function buildProductAnalytics(product, reviews) {
  const analyzed = reviews.filter((r) => r.analysisStatus === 'completed');
  const pendingCount = reviews.filter((r) => r.analysisStatus === 'pending').length;
  const flaggedCount = reviews.filter((r) => r.analysisStatus === 'flagged').length;

  // 1. Star rating metrics & 5 -> 1 distribution
  const starBuckets = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let unratedCount = 0;
  const validRatings = [];

  for (const rev of reviews) {
    const val = rev.rating;
    if (typeof val === 'number' && Number.isFinite(val)) {
      validRatings.push(val);
      const rounded = Math.min(5, Math.max(1, Math.round(val)));
      starBuckets[rounded] += 1;
    } else {
      unratedCount += 1;
    }
  }

  const ratingCount = validRatings.length;
  const averageRating =
    ratingCount > 0
      ? Number((validRatings.reduce((sum, v) => sum + v, 0) / ratingCount).toFixed(2))
      : null;

  const criticalCount = starBuckets[1] + starBuckets[2];
  const promoterCount = starBuckets[4] + starBuckets[5];
  const criticalSharePct =
    ratingCount > 0 ? Number(((criticalCount / ratingCount) * 100).toFixed(1)) : null;
  const promoterSharePct =
    ratingCount > 0 ? Number(((promoterCount / ratingCount) * 100).toFixed(1)) : null;

  const ratingDistribution = {
    5: starBuckets[5],
    4: starBuckets[4],
    3: starBuckets[3],
    2: starBuckets[2],
    1: starBuckets[1],
    unrated: unratedCount,
    counts: [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: starBuckets[stars],
      sharePct: ratingCount > 0 ? Number(((starBuckets[stars] / ratingCount) * 100).toFixed(1)) : 0,
    })),
  };

  // 2. Sentiment share, feature praise/complaint matrix, timeline, and feature requests
  const sentimentCounts = { positive: 0, negative: 0, neutral: 0, mixed: 0 };
  const featureMap = new Map();
  const requestMap = new Map();
  const timelineMap = new Map();

  for (const rev of reviews) {
    if (rev.reviewDate) {
      const dt = new Date(rev.reviewDate);
      if (!Number.isNaN(dt.getTime())) {
        const dayKey = dt.toISOString().slice(0, 10);
        if (!timelineMap.has(dayKey)) {
          timelineMap.set(dayKey, {
            date: dayKey,
            count: 0,
            ratingSum: 0,
            ratingCount: 0,
            positive: 0,
            negative: 0,
            mixed: 0,
            neutral: 0,
          });
        }
        const day = timelineMap.get(dayKey);
        day.count += 1;
        if (typeof rev.rating === 'number' && Number.isFinite(rev.rating)) {
          day.ratingSum += rev.rating;
          day.ratingCount += 1;
        }
        if (rev.analysisStatus === 'completed' && rev.labels && rev.labels.overallSentiment) {
          const s = rev.labels.overallSentiment;
          if (Object.prototype.hasOwnProperty.call(day, s)) {
            day[s] += 1;
          }
        }
      }
    }
  }

  for (const rev of analyzed) {
    const overall = rev.labels && rev.labels.overallSentiment;
    if (overall && Object.prototype.hasOwnProperty.call(sentimentCounts, overall)) {
      sentimentCounts[overall] += 1;
    }

    const revId = toIdString(rev._id);
    const seenPairs = new Set();
    const seenFeatureInReview = new Set();
    const features = (rev.labels && rev.labels.features) || [];

    for (const feat of features) {
      const fname = String(feat.name || 'general').trim() || 'general';
      const sentiment = feat.sentiment || 'neutral';
      const pairKey = `${fname}:${sentiment}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      if (!featureMap.has(fname)) {
        featureMap.set(fname, {
          feature: fname,
          totalMentions: 0,
          complaintCount: 0,
          praiseCount: 0,
          neutralCount: 0,
          supportingReviewIds: [],
          sampleReasons: [],
          samplePraises: [],
          _seenIds: new Set(),
          _seenNegQuotes: new Set(),
          _seenPosQuotes: new Set(),
        });
      }

      const bucket = featureMap.get(fname);
      if (!seenFeatureInReview.has(fname)) {
        seenFeatureInReview.add(fname);
        bucket.totalMentions += 1;
      }

      if (!bucket._seenIds.has(revId)) {
        bucket._seenIds.add(revId);
        bucket.supportingReviewIds.push(revId);
      }

      const cleanExcerpt = feat.excerpt ? String(feat.excerpt).trim() : '';
      if (sentiment === 'negative') {
        bucket.complaintCount += 1;
        if (
          cleanExcerpt &&
          !bucket._seenNegQuotes.has(cleanExcerpt) &&
          bucket.sampleReasons.length < 4
        ) {
          bucket._seenNegQuotes.add(cleanExcerpt);
          bucket.sampleReasons.push(cleanExcerpt);
        }
      } else if (sentiment === 'positive') {
        bucket.praiseCount += 1;
        if (
          cleanExcerpt &&
          !bucket._seenPosQuotes.has(cleanExcerpt) &&
          bucket.samplePraises.length < 4
        ) {
          bucket._seenPosQuotes.add(cleanExcerpt);
          bucket.samplePraises.push(cleanExcerpt);
        }
      } else {
        bucket.neutralCount += 1;
      }
    }

    const requests = (rev.labels && rev.labels.featureRequests) || [];
    for (const rawReq of requests) {
      const cleanReq = String(rawReq || '').trim();
      const key = normalizeRequestKey(cleanReq);
      if (!key) continue;
      if (!requestMap.has(key)) {
        requestMap.set(key, {
          request: cleanReq,
          count: 0,
          supportingReviewIds: [],
          _seen: new Set(),
        });
      }
      const reqEntry = requestMap.get(key);
      if (!reqEntry._seen.has(revId)) {
        reqEntry._seen.add(revId);
        reqEntry.count += 1;
        reqEntry.supportingReviewIds.push(revId);
      }
    }
  }

  const totalAnalyzed = analyzed.length;
  const featureList = Array.from(featureMap.values())
    .map((b) => ({
      feature: b.feature,
      totalMentions: b.totalMentions,
      complaintCount: b.complaintCount,
      complaintSharePct:
        totalAnalyzed > 0 ? Number(((b.complaintCount / totalAnalyzed) * 100).toFixed(1)) : null,
      praiseCount: b.praiseCount,
      praiseSharePct:
        totalAnalyzed > 0 ? Number(((b.praiseCount / totalAnalyzed) * 100).toFixed(1)) : null,
      neutralCount: b.neutralCount,
      netScore: b.praiseCount - b.complaintCount,
      supportingReviewIds: b.supportingReviewIds,
      sampleReasons: b.sampleReasons,
      samplePraises: b.samplePraises,
    }))
    .sort(
      (a, b) =>
        b.complaintCount - a.complaintCount ||
        b.totalMentions - a.totalMentions ||
        a.feature.localeCompare(b.feature)
    );

  const timeline = Array.from(timelineMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: d.date,
      count: d.count,
      averageRating:
        d.ratingCount > 0 ? Number((d.ratingSum / d.ratingCount).toFixed(2)) : null,
      positive: d.positive,
      negative: d.negative,
      mixed: d.mixed,
      neutral: d.neutral,
    }));

  const featureRequests = Array.from(requestMap.values())
    .map((r) => ({
      request: r.request,
      count: r.count,
      supportingReviewIds: r.supportingReviewIds,
    }))
    .sort((a, b) => b.count - a.count || a.request.localeCompare(b.request));

  // 3. Per-store breakdown across listings
  const reviewsByListingId = new Map();
  for (const rev of reviews) {
    const lid = toIdString(rev.listingId);
    if (!reviewsByListingId.has(lid)) reviewsByListingId.set(lid, []);
    reviewsByListingId.get(lid).push(rev);
  }

  const storeBreakdown = (product.listings || []).map((lst) => {
    const lid = toIdString(lst._id);
    const lstReviews = reviewsByListingId.get(lid) || [];
    const lstAnalyzed = lstReviews.filter((r) => r.analysisStatus === 'completed');
    const lstRatings = lstReviews
      .map((r) => r.rating)
      .filter((v) => typeof v === 'number' && Number.isFinite(v));

    const lstAvgRating =
      lstRatings.length > 0
        ? Number((lstRatings.reduce((s, v) => s + v, 0) / lstRatings.length).toFixed(2))
        : null;

    const lstNegCount = lstAnalyzed.filter(
      (r) => r.labels && r.labels.overallSentiment === 'negative'
    ).length;
    const negativeSharePct =
      lstAnalyzed.length > 0
        ? Number(((lstNegCount / lstAnalyzed.length) * 100).toFixed(1))
        : null;

    const lstComplaints = new Map();
    for (const rev of lstAnalyzed) {
      const seen = new Set();
      for (const feat of (rev.labels && rev.labels.features) || []) {
        if (feat.sentiment === 'negative' && !seen.has(feat.name)) {
          seen.add(feat.name);
          lstComplaints.set(feat.name, (lstComplaints.get(feat.name) || 0) + 1);
        }
      }
    }
    let topComplaint = null;
    let topComplaintCount = 0;
    for (const [fname, cnt] of lstComplaints.entries()) {
      if (cnt > topComplaintCount) {
        topComplaint = fname;
        topComplaintCount = cnt;
      }
    }

    return {
      listingId: lid,
      store: lst.store,
      accessStatus: lst.accessStatus,
      savedCount: lstReviews.length,
      analyzedCount: lstAnalyzed.length,
      averageRating: lstAvgRating,
      negativeSharePct,
      topComplaint,
      lastCollectedAt: lst.lastCollectedAt || null,
    };
  });

  // 4. Deterministic Executive Summary
  const sampleConfidence =
    totalAnalyzed < 5 ? 'early' : totalAnalyzed < 25 ? 'growing' : 'solid';

  const topComplaintFeat = featureList.find((f) => f.complaintCount > 0) || null;
  const topStrengthFeat =
    [...featureList]
      .filter((f) => f.praiseCount > 0)
      .sort((a, b) => b.praiseCount - a.praiseCount || a.complaintCount - b.complaintCount)[0] ||
    null;

  const topIssue = topComplaintFeat
    ? {
        feature: topComplaintFeat.feature,
        complaintCount: topComplaintFeat.complaintCount,
        sharePct: topComplaintFeat.complaintSharePct,
        topQuote: topComplaintFeat.sampleReasons[0] || null,
      }
    : null;

  const topStrength = topStrengthFeat
    ? {
        feature: topStrengthFeat.feature,
        praiseCount: topStrengthFeat.praiseCount,
        sharePct: topStrengthFeat.praiseSharePct,
        topQuote: topStrengthFeat.samplePraises[0] || null,
      }
    : null;

  let headline;
  if (totalAnalyzed === 0) {
    headline =
      reviews.length > 0
        ? `${reviews.length} review(s) saved, waiting for AI analysis.`
        : 'No analyzed reviews yet. Run Scrape & Analyze to uncover customer complaints and strengths.';
  } else {
    const posPct = Math.round((sentimentCounts.positive / totalAnalyzed) * 100);
    const negPct = Math.round((sentimentCounts.negative / totalAnalyzed) * 100);
    const prefix =
      sampleConfidence === 'early'
        ? `Early signal from ${totalAnalyzed} analyzed review${totalAnalyzed === 1 ? '' : 's'}`
        : `Across ${totalAnalyzed} analyzed reviews`;
    const ratingPart = averageRating !== null ? ` (${averageRating}★ avg)` : '';
    const moodPart = `${posPct}% positive, ${negPct}% negative`;

    const parts = [`${prefix}${ratingPart}: ${moodPart}.`];
    if (topIssue) {
      parts.push(
        `Main friction is ${topIssue.feature} (${topIssue.complaintCount} of ${totalAnalyzed}, ${Math.round(topIssue.sharePct || 0)}%).`
      );
    }
    if (topStrength) {
      parts.push(
        `Top strength is ${topStrength.feature} (${topStrength.praiseCount} positive mention${topStrength.praiseCount === 1 ? '' : 's'}).`
      );
    }
    headline = parts.join(' ');
  }

  return {
    productId: toIdString(product._id),
    name: product.name,
    model: product.model,
    variant: product.variant,
    coverage: {
      totalSaved: reviews.length,
      totalAnalyzed,
      pendingCount,
      flaggedCount,
    },
    sampleRating: {
      average: averageRating,
      ratingCount,
      criticalSharePct,
      promoterSharePct,
    },
    ratingDistribution,
    sentimentDistribution: sentimentCounts,
    features: featureList,
    timeline,
    featureRequests,
    storeBreakdown,
    executiveSummary: {
      headline,
      sampleConfidence,
      topIssue,
      topStrength,
    },
  };
}

module.exports = {
  buildProductAnalytics,
};
