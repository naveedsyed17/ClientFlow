from datetime import date
from app.utils.errors import ValidationError


def parse_optional_date(value: str | date | None, field_name: str = "date") -> date | None:
    """Parse an ISO date string (YYYY-MM-DD) or date object into a date."""
    if value is None or value == "":
        return None
    if isinstance(value, date):
        return value
    raw = str(value).strip()
    if "T" in raw:
        raw = raw.split("T", 1)[0]
    try:
        return date.fromisoformat(raw)
    except ValueError as exc:
        raise ValidationError(
            f"Invalid {field_name} '{value}'. Expected YYYY-MM-DD format."
        ) from exc
