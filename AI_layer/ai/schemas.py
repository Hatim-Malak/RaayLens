from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Sentiment = Literal["positive", "negative", "neutral", "mixed"]
FeatureName = Literal[
    "battery life",
    "call quality",
    "sound",
    "comfort",
    "connectivity",
    "other",
]

ALLOWED_FEATURES: tuple[str, ...] = (
    "battery life",
    "call quality",
    "sound",
    "comfort",
    "connectivity",
    "other",
)


class FeatureLabel(BaseModel):
    name: FeatureName
    sentiment: Sentiment
    excerpt: str = Field(description="Short verbatim phrase from the review text")


class ReviewAnalysisItem(BaseModel):
    review_id: str
    overall_sentiment: Sentiment
    features: list[FeatureLabel] = Field(default_factory=list)
    feature_requests: list[str] = Field(default_factory=list)


class BatchAnalysisResponse(BaseModel):
    results: list[ReviewAnalysisItem] = Field(default_factory=list)
