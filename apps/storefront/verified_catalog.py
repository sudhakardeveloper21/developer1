"""
Approved Content Club offer data for the advertising landing page.

Sources: verified storefront data (Spark / Signature / Campaign / bundles) and PRD
package copy. Subscription and agent standalone SKUs are enquiry-only until priced
in the admin catalog.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal

BRAND_SHOOT_PACKAGES = [
    {
        "code": "spark",
        "name": "Spark",
        "badge": "",
        "price_paise": 1_299_900,
        "price_ex_gst_inr": Decimal("12999"),
        "summary": "15 AI product and lifestyle images, 1 product video (15s, 1080p)",
        "turnaround": "5 working days · 1 revision round",
        "highlights": [
            "15 AI product and lifestyle images",
            "One 15-second product video (1080p)",
            "5 working days",
            "1 revision round",
        ],
        "comparison": {
            "images": "15",
            "videos_15s": "1",
            "brand_films": "—",
            "ad_hooks": "—",
            "revision_rounds": "1",
            "working_days": "5",
        },
    },
    {
        "code": "signature",
        "name": "Signature",
        "badge": "Most Popular",
        "price_paise": 3_499_900,
        "price_ex_gst_inr": Decimal("34999"),
        "summary": "30 images across 3 scenes, 2 videos (15s), 1 brand film (30s)",
        "turnaround": "7 working days · 2 revision rounds",
        "highlights": [
            "30 images across 3 scenes",
            "Two 15-second videos",
            "One 30-second brand film",
            "7 working days",
            "2 revision rounds",
        ],
        "comparison": {
            "images": "30",
            "videos_15s": "2",
            "brand_films": "1 × 30s",
            "ad_hooks": "—",
            "revision_rounds": "2",
            "working_days": "7",
        },
    },
    {
        "code": "campaign",
        "name": "Campaign",
        "badge": "For launches",
        "price_paise": 7_499_900,
        "price_ex_gst_inr": Decimal("74999"),
        "summary": "80 images, 4 ads with 3 hooks each, 2 brand films, scripts and ad copy",
        "turnaround": "10 working days · 2 revision rounds",
        "highlights": [
            "80 images",
            "4 ads × 3 hooks each",
            "2 brand films",
            "Scripts & ad copy",
            "10 working days",
            "2 revision rounds",
        ],
        "comparison": {
            "images": "80",
            "videos_15s": "—",
            "brand_films": "2",
            "ad_hooks": "4 ads × 3 hooks",
            "revision_rounds": "2",
            "working_days": "10",
        },
    },
]

EXTRA_VIDEO_ADDON_PAISE = 499_900
EXTRA_VIDEO_ADDON_INR = Decimal("4999")

BUNDLES = [
    {
        "code": "startup_launch",
        "name": "Startup Launch",
        "description": "Spark shoot + Creative Lite for 3 months + AI Marketing Assistant",
        "price_paise": 5_999_900,
        "compare_at_paise": 7_299_500,
        "price_ex_gst_inr": Decimal("59999"),
        "compare_at_inr": Decimal("72995"),
    },
    {
        "code": "d2c_growth",
        "name": "D2C Growth",
        "description": "Signature shoot + Creative Growth for 3 months + AI Marketing Assistant",
        "price_paise": 11_499_900,
        "compare_at_paise": 13_999_500,
        "price_ex_gst_inr": Decimal("114999"),
        "compare_at_inr": Decimal("139995"),
    },
    {
        "code": "manufacturer_lead_starter",
        "name": "Manufacturer Lead Starter",
        "description": "Signature shoot of your products and plant + AI Lead & Sales Agent",
        "price_paise": 11_499_900,
        "compare_at_paise": 13_499_800,
        "price_ex_gst_inr": Decimal("114999"),
        "compare_at_inr": Decimal("134998"),
    },
]

# Referenced in bundles; standalone pricing is confirmed on enquiry (not in verified shoot table).
CREATIVE_SUBSCRIPTION_PACKAGES = [
    {
        "code": "creative_lite",
        "name": "Creative Lite",
        "context": "Included as 3 months in the Startup Launch bundle.",
        "enquiry_only": True,
    },
    {
        "code": "creative_growth",
        "name": "Creative Growth",
        "context": "Included as 3 months in the D2C Growth bundle.",
        "enquiry_only": True,
    },
]

AI_AGENT_PACKAGES = [
    {
        "code": "ai_marketing_assistant",
        "name": "AI Marketing Assistant",
        "context": "Included in Startup Launch and D2C Growth bundles.",
        "enquiry_only": True,
    },
    {
        "code": "ai_lead_sales_agent",
        "name": "AI Lead & Sales Agent",
        "context": "Included in the Manufacturer Lead Starter bundle.",
        "enquiry_only": True,
    },
]

SERVICE_LINES = [
    {
        "id": "shoots",
        "label": "AI Brand Shoots",
        "eyebrow": "Fixed-price production",
        "intro": "Spark, Signature and Campaign shoots with verified deliverables and turnaround.",
    },
    {
        "id": "subs",
        "label": "Creative Subscriptions",
        "eyebrow": "Monthly creative packs",
        "intro": "Ongoing social and campaign creatives — confirm your plan on enquiry.",
    },
    {
        "id": "agents",
        "label": "AI Agent Setups",
        "eyebrow": "Always-on assistants",
        "intro": "Marketing and lead agents configured for your stack — scoped on enquiry.",
    },
]

HOW_IT_WORKS = [
    {
        "step": 1,
        "title": "Choose your package",
        "body": "Pick a shoot, subscription, agent setup or bundle and send an enquiry. Our team confirms scope and billing (online payment coming soon).",
    },
    {
        "step": 2,
        "title": "Fill one brief",
        "body": "Upload product photos, logo and usage platforms in the client workspace.",
    },
    {
        "step": 3,
        "title": "Track every step",
        "body": "Follow production across eight workflow stages in your Content Club portal.",
    },
    {
        "step": 4,
        "title": "Download and approve",
        "body": "Review deliverables, use included revision rounds, then download approved files.",
    },
]

SAMPLE_ARTWORK = [
    {"title": "Sample AI product shot", "kind": "Photography", "palette": "from-[#163C6D] to-[#6E95D1]"},
    {"title": "Sample 15s reel frame", "kind": "Video", "palette": "from-[#0f2d52] to-brand-secondary"},
    {"title": "Sample carousel layout", "kind": "Social", "palette": "from-brand-accent to-white"},
    {"title": "Sample brand film still", "kind": "Film", "palette": "from-slate-200 to-[#163C6D]"},
    {"title": "Sample lifestyle scene", "kind": "Photography", "palette": "from-[#6E95D1]/40 to-brand-accent"},
    {"title": "Sample ad hook tile", "kind": "Campaign", "palette": "from-white to-brand-secondary/30"},
]

BEFORE_AFTER = [
    {
        "label": "Product hero",
        "before": "Raw packshot on white",
        "after": "AI lifestyle hero with brand palette",
    },
    {
        "label": "Reel cover",
        "before": "Phone snapshot",
        "after": "15s reel key frame with typography",
    },
    {
        "label": "Carousel",
        "before": "Single flat asset",
        "after": "Three-slide editorial story",
    },
]

DEMO_PORTAL = {
    "client_name": "Northline Retail",
    "active_package": "Signature · Order ORD-24018",
    "stats": [
        {"label": "Active orders", "value": "2"},
        {"label": "In production", "value": "3 tasks"},
        {"label": "Awaiting approval", "value": "1"},
        {"label": "Next delivery", "value": "18 Dec"},
    ],
    "tasks": [
        {
            "title": "January social pack — set B",
            "order": "ORD-24018",
            "progress": 62,
            "stage_key": "in_production",
            "stage_label": "In Production",
        },
        {
            "title": "Spark reshoot — variant hooks",
            "order": "ORD-23902",
            "progress": 88,
            "stage_key": "client_review",
            "stage_label": "Client Review",
        },
    ],
}

FAQS = [
    {
        "q": "Are shoot prices fixed?",
        "a": "Yes. Spark (₹12,999), Signature (₹34,999) and Campaign (₹74,999) are fixed prices excluding GST, with deliverables and turnaround listed on this page.",
    },
    {
        "q": "Can I pay online today?",
        "a": "Not yet in Content Club V2. Select a package and send an enquiry; our team confirms scope and shares payment instructions offline until Razorpay goes live.",
    },
    {
        "q": "What happens after I enquire?",
        "a": "We create a lead, match you to the right package or bundle, then onboard you into the client workspace for brief, production tracking and approvals.",
    },
    {
        "q": "How do revisions work?",
        "a": "Spark includes one revision round; Signature and Campaign include two. Revision limits are shown on each package card.",
    },
    {
        "q": "What is the optional video add-on?",
        "a": "Add an extra 15-second product video for ₹4,999 (excluding GST) when ordering a brand shoot package.",
    },
    {
        "q": "Do subscriptions and agents have public pricing?",
        "a": "Creative Lite, Creative Growth and the AI agent setups are confirmed on enquiry unless they are priced in your admin catalog. Bundle prices that include them are listed above.",
    },
]

COMPARISON_ROWS = [
    ("AI images", "images"),
    ("15s videos", "videos_15s"),
    ("Brand films", "brand_films"),
    ("Ad hooks", "ad_hooks"),
    ("Revision rounds", "revision_rounds"),
    ("Working days", "working_days"),
]


@dataclass
class EnquirySelection:
    category: str
    code: str
    name: str
    price_label: str

    def as_note_line(self) -> str:
        return f"{self.category}:{self.code}:{self.name}:{self.price_label}"