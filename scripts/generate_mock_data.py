"""Generate interconnected mock JSON files for Content Club V1."""
import json
import random
from datetime import date, timedelta
from pathlib import Path

random.seed(42)
BASE = Path(__file__).resolve().parent.parent / "mock_data"
BASE.mkdir(parents=True, exist_ok=True)

FIRST = [
    "Aarav", "Isha", "Kabir", "Meera", "Rohan", "Sneha", "Vikram", "Ananya",
    "Dev", "Kavya", "Nikhil", "Priya", "Arjun", "Ritu", "Sameer", "Tanya",
]
LAST = [
    "Sharma", "Patel", "Iyer", "Reddy", "Kapoor", "Malhotra", "Menon", "Das",
    "Nair", "Gupta", "Sinha", "Joshi", "Chopra", "Banerjee", "Kulkarni", "Verma",
]
COMPANIES = [
    "Northline Retail", "Blue Orbit Tech", "Urban Harvest Foods", "Zenith Wellness",
    "Pixel Hive Studios", "Cedar & Stone Interiors", "Monsoon Motors", "Lumen Legal",
    "Driftwood Hospitality", "Nova EdTech", "Brightline Logistics", "Silver Oak Finance",
    "Mosaic Media House", "Greenfield Organics", "Aurora Fashion", "Summit Realty",
]
SERVICES = [
    {"id": "SRV-001", "slug": "video-production", "name": "Video Production", "price_from": 45000},
    {"id": "SRV-002", "slug": "photography", "name": "Photography", "price_from": 18000},
    {"id": "SRV-003", "slug": "social-media", "name": "Social Media Content", "price_from": 12000},
    {"id": "SRV-004", "slug": "graphic-design", "name": "Graphic Design", "price_from": 9000},
    {"id": "SRV-005", "slug": "video-editing", "name": "Video Editing", "price_from": 15000},
    {"id": "SRV-006", "slug": "reels", "name": "Reels & Short-form", "price_from": 8000},
    {"id": "SRV-007", "slug": "brand-content", "name": "Brand Content", "price_from": 22000},
    {"id": "SRV-008", "slug": "ai-creative", "name": "AI-powered Creative", "price_from": 11000},
]
PACKAGES = [
    {"id": "PKG-001", "name": "Starter Spark", "price": 14999, "turnaround_days": 7},
    {"id": "PKG-002", "name": "Growth Engine", "price": 34999, "turnaround_days": 14},
    {"id": "PKG-003", "name": "Brand Velocity", "price": 59999, "turnaround_days": 21},
    {"id": "PKG-004", "name": "Enterprise Motion", "price": 89999, "turnaround_days": 30},
    {"id": "PKG-005", "name": "Social Sprint", "price": 9999, "turnaround_days": 5},
    {"id": "PKG-006", "name": "Campaign Pro", "price": 74999, "turnaround_days": 28},
]
WORKFLOW = [
    "task_submitted",
    "requirements_review",
    "task_assigned",
    "in_production",
    "quality_review",
    "client_review",
    "final_delivery",
    "completed",
]
STATUSES = WORKFLOW + ["cancelled"]
PRIORITIES = ["high", "medium", "low"]

today = date(2026, 12, 10)


def d(offset: int) -> str:
    return (today + timedelta(days=offset)).isoformat()


admins = []
for i in range(1, 4):
    admins.append({
        "id": f"ADM-{i:03d}",
        "name": f"{FIRST[i]} {LAST[i]}",
        "email": f"admin{i}@demo.contentclub.local",
        "phone": f"+91 98{random.randint(10000000, 99999999)}",
        "role": ["super_admin", "studio_manager", "sales_executive"][i - 1],
        "department": ["Administration", "Operations", "Sales"][i - 1],
        "status": "active",
    })

employees = []
roles = ["producer", "quality_analyst", "account_manager", "producer", "producer"]
for i in range(1, 13):
    employees.append({
        "id": f"EMP-{i:03d}",
        "employee_id": f"UNX-EMP-{1000 + i}",
        "first_name": FIRST[i + 3],
        "last_name": LAST[i + 3],
        "email": f"employee{i}@demo.contentclub.local",
        "phone": f"+91 97{random.randint(10000000, 99999999)}",
        "designation": ["Senior Producer", "Video Editor", "Graphic Designer", "Account Manager", "QA Specialist"][i % 5],
        "department": ["Production", "Post-Production", "Design", "Client Success", "Quality"][i % 5],
        "role": roles[i % len(roles)],
        "status": "active" if i != 11 else "inactive",
        "manager_id": "EMP-004" if i != 4 else "ADM-002",
        "workload_percent": random.choice([45, 55, 62, 70, 78, 85, 92]),
    })

clients = []
for i in range(1, 16):
    company = COMPANIES[i - 1]
    clients.append({
        "id": f"CLT-{i:03d}",
        "first_name": FIRST[i % len(FIRST)],
        "last_name": LAST[i % len(LAST)],
        "email": f"client{i}@demo.example.com",
        "phone": f"+91 99{random.randint(10000000, 99999999)}",
        "company": company,
        "industry": random.choice(["Retail", "Technology", "Hospitality", "Education", "Healthcare"]),
        "account_manager_id": random.choice(["EMP-004", "EMP-008", "EMP-012"]),
        "package_id": random.choice([p["id"] for p in PACKAGES]),
        "status": "active",
        "city": random.choice(["Mumbai", "Bengaluru", "Delhi", "Hyderabad", "Pune"]),
        "joined_date": d(-120 - i * 3),
    })

services_out = []
for s in SERVICES:
    services_out.append({
        **s,
        "description": f"Professional {s['name'].lower()} for campaigns, launches, and ongoing brand storytelling.",
        "icon": "clapperboard" if "video" in s["slug"] else "camera",
        "featured": s["id"] in {"SRV-001", "SRV-003", "SRV-006"},
    })

packages_out = []
for p in PACKAGES:
    packages_out.append({
        **p,
        "currency": "INR",
        "deliverables": random.randint(4, 12),
        "features": ["Dedicated account manager", "Revision rounds included", "Workflow tracking", "Client portal access"],
        "popular": p["id"] == "PKG-002",
    })

orders = []
for i in range(1, 21):
    client = clients[(i - 1) % len(clients)]
    service = services_out[(i - 1) % len(services_out)]
    package = packages_out[(i - 1) % len(packages_out)]
    status = random.choice(["in_progress", "in_progress", "completed", "pending", "review"])
    orders.append({
        "id": f"ORD-{2026}{i:04d}",
        "client_id": client["id"],
        "client_name": client["company"],
        "service_id": service["id"],
        "service_name": service["name"],
        "package_id": package["id"],
        "package_name": package["name"],
        "amount": package["price"] + random.choice([0, 2500, 5000]),
        "status": status,
        "priority": random.choice(PRIORITIES),
        "account_manager_id": client["account_manager_id"],
        "production_team": [f"EMP-{((i + j) % 12) + 1:03d}" for j in range(3)],
        "start_date": d(-40 + i),
        "delivery_date": d(10 + i * 2),
        "created_at": d(-45 + i),
    })

tasks = []
for i in range(1, 31):
    order = orders[(i - 1) % len(orders)]
    stage_index = (i - 1) % len(WORKFLOW)
    status = WORKFLOW[stage_index]
    due = today + timedelta(days=(i % 14) - 5)
    tasks.append({
        "id": f"TSK-{2026}{i:04d}",
        "title": f"{order['service_name']} — {order['client_name']} Phase {(i % 3) + 1}",
        "client_id": order["client_id"],
        "client_name": order["client_name"],
        "order_id": order["id"],
        "service_id": order["service_id"],
        "service_name": order["service_name"],
        "assigned_employee_id": f"EMP-{(i % 12) + 1:03d}",
        "priority": random.choice(PRIORITIES),
        "status": status,
        "workflow_stage": status,
        "progress": min(100, 10 + stage_index * 12 + (i % 7)),
        "due_date": due.isoformat(),
        "created_at": d(-30 + i),
        "is_overdue": due < today and status != "completed",
        "attachments_count": random.randint(0, 6),
        "description": "Demonstration task requirements for creative production workflow.",
    })

notifications = []
for i in range(1, 16):
    notifications.append({
        "id": f"NTF-{i:03d}",
        "title": random.choice([
            "Deliverable ready for review",
            "New order assigned",
            "Task deadline approaching",
            "Approval requested",
            "Payment marked as received (demo)",
        ]),
        "message": "This is sample notification content for UI demonstration only.",
        "time": d(-i),
        "read": i > 6,
        "workspace": random.choice(["admin", "employee", "client"]),
    })

contracts = []
for i in range(1, 11):
    client = clients[i - 1]
    contracts.append({
        "id": f"CTR-{i:03d}",
        "client_id": client["id"],
        "client_name": client["company"],
        "title": f"Annual Content Services Agreement — {client['company']}",
        "value": random.choice([120000, 240000, 480000, 960000]),
        "status": random.choice(["active", "draft", "expiring"]),
        "start_date": d(-200),
        "end_date": d(165),
    })

payments = []
for i in range(1, 16):
    order = orders[i - 1]
    payments.append({
        "id": f"PAY-{i:03d}",
        "order_id": order["id"],
        "client_id": order["client_id"],
        "client_name": order["client_name"],
        "amount": order["amount"],
        "status": random.choice(["paid", "paid", "due", "draft"]),
        "method": "Demo Invoice",
        "paid_date": d(-10 + i) if i % 3 else None,
        "due_date": d(15 + i),
    })

leads = []
for i in range(1, 13):
    leads.append({
        "id": f"LED-{i:03d}",
        "name": f"{FIRST[i % len(FIRST)]} {LAST[i % len(LAST)]}",
        "company": f"Prospect {COMPANIES[i % len(COMPANIES)]}",
        "email": f"lead{i}@prospect.example.com",
        "phone": f"+91 96{random.randint(10000000, 99999999)}",
        "status": random.choice(["new", "qualified", "active", "inactive"]),
        "source": random.choice(["Website", "Referral", "Campaign", "Event"]),
        "owner_id": random.choice(["ADM-003", "EMP-004"]),
        "created_at": d(-20 - i),
    })

activity_logs = []
for i in range(1, 21):
    activity_logs.append({
        "id": f"LOG-{i:03d}",
        "actor": random.choice(
            [a["name"] for a in admins]
            + [f"{e['first_name']} {e['last_name']}" for e in employees[:5]]
        ),
        "action": random.choice(["updated task", "created order", "approved deliverable", "assigned employee", "updated client"]),
        "target": random.choice([t["id"] for t in tasks[:10]] + [o["id"] for o in orders[:10]]),
        "timestamp": d(-7 + (i % 7)),
    })

users = {
    "administrators": admins,
    "demo_credentials_note": "V1 UI only — credentials are not validated.",
}

files = {
    "users.json": users,
    "clients.json": clients,
    "employees.json": employees,
    "services.json": services_out,
    "packages.json": packages_out,
    "orders.json": orders,
    "tasks.json": tasks,
    "notifications.json": notifications,
    "contracts.json": contracts,
    "payments.json": payments,
    "leads.json": leads,
    "activity_logs.json": activity_logs,
}

for name, payload in files.items():
    path = BASE / name
    with path.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
    print("Wrote", path)