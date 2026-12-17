from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any


@dataclass(frozen=True)
class LifeEvent:
    id: str
    ownerId: str
    source: str
    category: str
    type: str
    title: str
    timestamp: str
    metadata: dict[str, Any] = field(default_factory=dict)
    description: str | None = None

    def __post_init__(self):
        parsed = datetime.fromisoformat(self.timestamp.replace("Z", "+00:00"))
        if parsed.tzinfo is None or parsed.utcoffset() != timezone.utc.utcoffset(parsed):
            raise ValueError("timestamp must be UTC")
        if not self.id or not self.ownerId:
            raise ValueError("id and ownerId are required")

    def to_dict(self) -> dict[str, Any]:
        return {key: value for key, value in asdict(self).items() if value is not None}
