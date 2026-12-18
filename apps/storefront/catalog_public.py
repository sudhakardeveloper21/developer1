"""Homepage packages from the database, with the verified catalogue as fallback."""

from __future__ import annotations

from apps.core.models import Package
from apps.storefront import verified_catalog as vc


def _inr(amount) -> str:
    return f"₹{amount:,.0f}"


def published_packages(*, bundle: bool = False):
    return (
        Package.objects.filter(
            status="active",
            publication_status="published",
            homepage_visible=True,
            is_bundle=bundle,
            archived_at__isnull=True,
        )
        .select_related("service")
        .prefetch_related("deliverable_lines")
        .order_by("sort_order", "name")
    )


def package_card(package: Package) -> dict:
    lines = [row.text for row in package.deliverable_lines.all()]
    price = package.current_price
    return {
        "code": package.slug,
        "name": package.name,
        "badge": package.badge,
        "price_label": _inr(price),
        "summary": package.short_description or package.description,
        "highlights": lines or [package.description],
        "turnaround": f"{package.turnaround_days} working days · {package.revisions_included} revision rounds",
        "pricing_note": package.pricing_note,
        "gst_rate": package.gst_rate,
        "compare_label": _inr(package.compare_at_price) if package.compare_at_price else "",
        "description": package.description,
    }


def homepage_shoots():
    rows = list(published_packages(bundle=False).filter(service__slug="ai-brand-shoots"))
    if rows:
        return [package_card(row) for row in rows]
    return None


def homepage_bundles():
    rows = list(published_packages(bundle=True))
    if rows:
        return [package_card(row) for row in rows]
    return None
