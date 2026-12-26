from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Sentiment = Literal["positive", "negative", "neutral", "mixed"]
FeatureName = str

ALLOWED_FEATURES: tuple[str, ...] = (
    "battery life",
    "call quality",
    "sound",
    "comfort",
    "connectivity",
    "build quality",
    "delivery",
    "returns",
    "pricing",
    "charging",
)


class FeatureLabel(BaseModel):
    name: str = Field(
        description="Short 1-3 word lowercase topic name (never generic 'other'; name the specific issue)"
    )
    sentiment: Sentiment
    excerpt: str = Field(description="Short verbatim phrase from the review text")


class ReviewAnalysisItem(BaseModel):
    review_id: str
    overall_sentiment: Sentiment
    features: list[FeatureLabel] = Field(default_factory=list)
    feature_requests: list[str] = Field(default_factory=list)


class BatchAnalysisResponse(BaseModel):
    results: list[ReviewAnalysisItem] = Field(default_factory=list)
