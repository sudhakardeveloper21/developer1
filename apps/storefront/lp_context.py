"""Build template context for the Content Club advertising landing page."""

from __future__ import annotations

from apps.core.workflow import WORKFLOW_STAGES
from apps.storefront import catalog_public, verified_catalog as vc


def _format_inr(amount) -> str:
    return f"₹{amount:,.0f}"


def _format_inr_ex_gst(amount) -> str:
    return f"₹{amount:,.0f} excl. GST"


def shooting_packages_for_template():
    dynamic = catalog_public.homepage_shoots()
    if dynamic is not None:
        return dynamic
    rows = []
    for pkg in vc.BRAND_SHOOT_PACKAGES:
        rows.append(
            {
                **pkg,
                "price_label": _format_inr(pkg["price_ex_gst_inr"]),
            }
        )
    return rows


def bundles_for_template():
    dynamic = catalog_public.homepage_bundles()
    if dynamic is not None:
        return dynamic
    out = []
    for b in vc.BUNDLES:
        out.append(
            {
                **b,
                "price_label": _format_inr(b["price_ex_gst_inr"]),
                "compare_label": _format_inr(b["compare_at_inr"]),
            }
        )
    return out


def subscription_packages_for_template():
    return list(vc.CREATIVE_SUBSCRIPTION_PACKAGES)


def agent_packages_for_template():
    return list(vc.AI_AGENT_PACKAGES)


def build_lp_context():
    return {
        "hero_headline": "Brand shoots, creatives and AI agents at a fixed price.",
        "brand_shoots": shooting_packages_for_template(),
        "bundles": bundles_for_template(),
        "subscriptions": subscription_packages_for_template(),
        "agents": agent_packages_for_template(),
        "service_lines": vc.SERVICE_LINES,
        "how_it_works": vc.HOW_IT_WORKS,
        "samples": vc.SAMPLE_ARTWORK,
        "before_after": vc.BEFORE_AFTER,
        "demo_portal": vc.DEMO_PORTAL,
        "faqs": vc.FAQS,
        "workflow_stages": WORKFLOW_STAGES,
        "comparison_rows": vc.COMPARISON_ROWS,
        "extra_video_addon_label": _format_inr_ex_gst(vc.EXTRA_VIDEO_ADDON_INR),
        "enquiry_packages": enquiry_package_choices(),
    }


def enquiry_package_choices():
    """Flat list for the enquiry form select."""
    choices = []
    for pkg in vc.BRAND_SHOOT_PACKAGES:
        choices.append(
            {
                "category": "brand_shoot",
                "code": pkg["code"],
                "name": pkg["name"],
                "price_label": _format_inr_ex_gst(pkg["price_ex_gst_inr"]),
            }
        )
    for pkg in vc.CREATIVE_SUBSCRIPTION_PACKAGES:
        choices.append(
            {
                "category": "subscription",
                "code": pkg["code"],
                "name": pkg["name"],
                "price_label": "Enquiry — confirm monthly pricing",
            }
        )
    for pkg in vc.AI_AGENT_PACKAGES:
        choices.append(
            {
                "category": "agent",
                "code": pkg["code"],
                "name": pkg["name"],
                "price_label": "Enquiry — scoped setup",
            }
        )
    for b in vc.BUNDLES:
        choices.append(
            {
                "category": "bundle",
                "code": b["code"],
                "name": b["name"],
                "price_label": _format_inr_ex_gst(b["price_ex_gst_inr"]),
            }
        )
    choices.append(
        {
            "category": "addon",
            "code": "extra_video",
            "name": "Extra 15s product video add-on",
            "price_label": _format_inr_ex_gst(vc.EXTRA_VIDEO_ADDON_INR),
        }
    )
    return choices