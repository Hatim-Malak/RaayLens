from __future__ import annotations

from ai import BatchAnalysisResponse, FeatureLabel, ReviewAnalysisItem, analyze_batch_with_retry


class FakePartialFailureClient:
    model_name = "fake-groq-model"

    def __init__(self):
        self.calls: list[list[str]] = []

    def analyze_batch(self, batch_items: list[dict[str, str]]) -> BatchAnalysisResponse:
        ids = [item["id"] for item in batch_items]
        self.calls.append(ids)

        # First call: R01 succeeds, R02 missing, R03 has bad excerpt
        if len(self.calls) == 1:
            return BatchAnalysisResponse(
                results=[
                    ReviewAnalysisItem(
                        review_id="R01",
                        overall_sentiment="positive",
                        features=[
                            FeatureLabel(name="sound", sentiment="positive", excerpt="Great sound"),
                        ],
                    ),
                    ReviewAnalysisItem(
                        review_id="R03",
                        overall_sentiment="negative",
                        features=[
                            FeatureLabel(name="battery life", sentiment="negative", excerpt="fake quote"),
                        ],
                    ),
                ]
            )

        # Retry call: R02 recovers, R03 still hallucinates excerpt -> flagged
        return BatchAnalysisResponse(
            results=[
                ReviewAnalysisItem(
                    review_id="R02",
                    overall_sentiment="negative",
                    features=[
                        FeatureLabel(name="battery life", sentiment="negative", excerpt="Weak battery"),
                    ],
                ),
                ReviewAnalysisItem(
                    review_id="R03",
                    overall_sentiment="negative",
                    features=[
                        FeatureLabel(name="battery life", sentiment="negative", excerpt="still fake"),
                    ],
                ),
            ]
        )


def test_batch_analyzer_retries_only_failed_ids_and_flags_unresolved():
    client = FakePartialFailureClient()
    batch = [
        {"id": "R01", "text": "Great sound quality."},
        {"id": "R02", "text": "Weak battery backup."},
        {"id": "R03", "text": "Battery drains quickly."},
    ]

    outcome = analyze_batch_with_retry(client, batch)

    # First call sent 3 items; retry sent ONLY the 2 failed items (saved R01 tokens)
    assert client.calls == [["R01", "R02", "R03"], ["R02", "R03"]]
    assert set(outcome.succeeded.keys()) == {"R01", "R02"}
    assert set(outcome.flagged_ids.keys()) == {"R03"}
    assert outcome.retried_ids == ["R02", "R03"]
