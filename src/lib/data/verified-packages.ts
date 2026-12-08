export const VERIFIED_BRAND_SHOOT_PACKAGES = [
  {
    code: "spark",
    name: "Spark",
    badge: "Most popular",
    pricePaise: 1299900,
    summary:
      "15 AI product and lifestyle images, 1 product video (15s, 1080p)",
    turnaround: "5 working days · 1 revision round",
    highlights: [
      "15 AI product and lifestyle images",
      "One 15-second product video (1080p)",
      "5 working days",
      "1 revision round",
    ],
  },
  {
    code: "signature",
    name: "Signature",
    badge: "Best value",
    pricePaise: 3499900,
    summary: "30 images across 3 scenes, 2 videos (15s), 1 brand film (30s)",
    turnaround: "7 working days · 2 revision rounds",
    highlights: [
      "30 images across 3 scenes",
      "Two 15-second videos",
      "One 30-second brand film",
      "7 working days",
      "2 revision rounds",
    ],
  },
  {
    code: "campaign",
    name: "Campaign",
    badge: "For launches",
    pricePaise: 7499900,
    summary: "80 images, 4 ads with 3 hooks each, 2 brand films, scripts and ad copy",
    turnaround: "10 working days · 2 revision rounds",
    highlights: [
      "80 images",
      "4 ads × 3 hooks each",
      "2 brand films",
      "Scripts & ad copy",
      "10 working days",
      "2 revision rounds",
    ],
  },
] as const;

export const EXTRA_VIDEO_ADDON_PAISE = 499900;

export const VERIFIED_BUNDLES = [
  {
    code: "startup_launch",
    name: "Startup Launch",
    description: "Spark shoot + Creative Lite for 3 months + AI Marketing Assistant",
    pricePaise: 5999900,
    compareAtPaise: 7299500,
  },
  {
    code: "d2c_growth",
    name: "D2C Growth",
    description:
      "Signature shoot + Creative Growth for 3 months + AI Marketing Assistant",
    pricePaise: 11499900,
    compareAtPaise: 13999500,
  },
  {
    code: "manufacturer_lead_starter",
    name: "Manufacturer Lead Starter",
    description:
      "Signature shoot of your products and plant + AI Lead & Sales Agent",
    pricePaise: 11499900,
    compareAtPaise: 13499800,
  },
] as const;

export const HOW_IT_WORKS = [
  {
    step: 1,
    title: "Pick and pay",
    body: "Fixed price, UPI or card via Razorpay.",
  },
  {
    step: 2,
    title: "Fill one brief",
    body: "Upload product photos and your logo.",
  },
  {
    step: 3,
    title: "Track every step",
    body: "See your order move from brief to delivery.",
  },
  {
    step: 4,
    title: "Download and approve",
    body: "Revisions counted, files ready to post.",
  },
] as const;