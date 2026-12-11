from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True, slots=True)
class EmailDeliveryResult:
    """Outcome of a single outbound email attempt (no credential fields)."""

    success: bool
    subject: str
    recipients: tuple[str, ...]
    backend: str
    message_id: str | None = None
    error_type: str | None = None
    error_message: str | None = None
    metadata: dict[str, str] = field(default_factory=dict)