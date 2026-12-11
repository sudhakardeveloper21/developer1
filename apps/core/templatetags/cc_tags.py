from django import template

register = template.Library()


@register.filter
def inr(value):
    try:
        amount = float(value)
    except (TypeError, ValueError):
        return value
    return f"₹{amount:,.0f}"


@register.filter
def get_item(mapping, key):
    if isinstance(mapping, dict):
        return mapping.get(key, "")
    return ""


@register.filter
def inr_paise(value):
    try:
        paise = int(value)
    except (TypeError, ValueError):
        return value
    return f"₹{paise / 100:,.0f}"


STATUS_STYLES = {
    "active": "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    "inactive": "bg-slate-100 text-slate-600 ring-slate-500/20",
    "completed": "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    "in_progress": "bg-blue-50 text-blue-700 ring-blue-600/20",
    "pending": "bg-amber-50 text-amber-800 ring-amber-600/20",
    "client_review": "bg-purple-50 text-purple-700 ring-purple-600/20",
    "quality_review": "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
    "overdue": "bg-red-50 text-red-700 ring-red-600/20",
    "paid": "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    "due": "bg-amber-50 text-amber-800 ring-amber-600/20",
    "draft": "bg-slate-100 text-slate-600 ring-slate-500/20",
    "new": "bg-sky-50 text-sky-700 ring-sky-600/20",
    "qualified": "bg-teal-50 text-teal-700 ring-teal-600/20",
    "high": "bg-red-50 text-red-700 ring-red-600/20",
    "medium": "bg-amber-50 text-amber-800 ring-amber-600/20",
    "low": "bg-slate-100 text-slate-600 ring-slate-500/20",
}


@register.filter
def status_badge(status: str) -> str:
    key = (status or "").lower().replace(" ", "_")
    return STATUS_STYLES.get(key, "bg-slate-100 text-slate-600 ring-slate-500/20")


@register.filter
def status_label(status: str) -> str:
    return (status or "").replace("_", " ").title()


@register.filter
def lookup(mapping, key):
    if isinstance(mapping, dict):
        return mapping.get(key, "")
    return ""