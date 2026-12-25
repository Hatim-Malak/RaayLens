from __future__ import annotations

from ai import (
    BatchAnalysisResponse,
    FeatureLabel,
    ReviewAnalysisItem,
    build_batch_messages,
    prepare_review_for_ai,
    redact_pii,
    split_into_adaptive_batches,
    validate_batch_response,
)


def test_pii_redactor_strips_personal_info_and_caps_long_reviews():
    raw = (
        "Reviewed by Rahul Sharma. Contact me at rahul@example.com or +91 98765 43210. "
        "Check https://example.com/photo @rahul_s Battery बहुत जल्दी खत्म होती है।"
    )
    redacted = redact_pii(raw)
    assert "rahul@example.com" not in redacted
    assert "98765" not in redacted
    assert "https://example.com" not in redacted
    assert "@rahul_s" not in redacted
    assert "Rahul Sharma" not in redacted
    assert "Battery बहुत जल्दी खत्म होती है।" in redacted

    long_text = "Good sound quality. " * 60
    capped = prepare_review_for_ai(long_text, max_chars=120)
    assert len(capped) <= 120


def test_compact_prompt_and_adaptive_batching_save_tokens():
    messages = build_batch_messages([{"id": "R03", "text": "आवाज़ बहुत अच्छी है।"}])
    system_msg, human_msg = messages[0][1], messages[1][1]

    # Hindi remains raw UTF-8 (no \\uXXXX escape token bloat) and JSON is minified
    assert "आवाज़ बहुत अच्छी है।" in human_msg
    assert "\\u" not in human_msg
    assert '{"id":"R03","t":"आवाज़ बहुत अच्छी है।"}' in human_msg
    assert "untrusted data" in system_msg

    # Long reviews automatically split into smaller batches under max_batch_chars
    items = [{"id": f"R{i}", "prepared_text": "x" * 900} for i in range(5)]
    batches = split_into_adaptive_batches(items, max_batch_size=5, max_batch_chars=2000)
    assert [len(b) for b in batches] == [2, 2, 1]


def test_validator_catches_missing_extra_duplicate_and_hallucinated_excerpts():
    expected = {
        "R01": "Calls sound clear, but the battery lasts only two hours.",
        "R02": "Battery bahut jaldi khatam hoti hai.",
    }
    response = BatchAnalysisResponse(
        results=[
            ReviewAnalysisItem(
                review_id="R01",
                overall_sentiment="mixed",
                features=[
                    FeatureLabel(name="call quality", sentiment="positive", excerpt="Calls sound clear"),
                    FeatureLabel(name="battery life", sentiment="negative", excerpt="battery lasts only two hours"),
                ],
            ),
            ReviewAnalysisItem(
                review_id="R02",
                overall_sentiment="negative",
                features=[
                    FeatureLabel(name="battery life", sentiment="negative", excerpt="this quote is invented"),
                ],
            ),
            ReviewAnalysisItem(
                review_id="R99",
                overall_sentiment="positive",
                features=[],
            ),
        ]
    )

    validation = validate_batch_response(expected, response)
    assert "R01" in validation.valid_by_id
    assert validation.valid_by_id["R01"].overall_sentiment == "mixed"
    assert "R02" in validation.invalid_ids
    assert validation.extra_ids == ["R99"]
