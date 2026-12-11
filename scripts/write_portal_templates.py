from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "templates"

SIMPLE = """{% extends "layouts/base_dashboard.html" %}
{% block title %}{{ page_title }} — {{ PRODUCT_NAME }}{% endblock %}
{% block dashboard_content %}
<div class="card"><p class="text-sm text-ink-secondary">{{ page_description }}</p></div>
{% endblock %}
"""

EMPLOYEE = {
    "calendar.html": SIMPLE,
    "revisions.html": SIMPLE,
    "settings.html": SIMPLE,
    "notifications.html": """{% extends "layouts/base_dashboard.html" %}{% block dashboard_content %}<div class="space-y-3">{% for n in items %}<div class="card"><p class="font-medium">{{ n.title }}</p><p class="text-sm text-ink-secondary">{{ n.message }}</p></div>{% endfor %}</div>{% endblock %}""",
    "orders.html": """{% extends "layouts/base_dashboard.html" %}{% load cc_tags %}{% block dashboard_content %}{% for o in orders %}<div class="card mb-3 flex justify-between"><div><p class="font-medium">{{ o.id }}</p><p class="text-sm text-ink-secondary">{{ o.service_name }}</p></div><span>{{ o.amount|inr }}</span></div>{% endfor %}{% endblock %}""",
    "deliverables.html": """{% extends "layouts/base_dashboard.html" %}{% block dashboard_content %}{% for i in items %}<div class="card mb-3"><p class="font-medium">{{ i.title }}</p><button class="btn-secondary mt-2 text-xs" data-demo-toast="Upload UI demo">Upload</button></div>{% endfor %}{% endblock %}""",
    "profile.html": """{% extends "layouts/base_dashboard.html" %}{% block dashboard_content %}<motion></motion><div class="card"><p class="font-medium">{{ employee.first_name }} {{ employee.last_name }}</p><p class="text-sm text-ink-secondary">{{ employee.designation }}</p></div>{% endblock %}""",
    "production.html": """{% extends "admin_portal/production.html" %}""",
}

CLIENT_PAGES = ["packages.html", "orders.html", "order_detail.html", "deliverables.html", "approvals.html", "payments.html", "contracts.html", "notifications.html", "profile.html", "settings.html", "support.html"]

for name, content in EMPLOYEE.items():
    p = ROOT / "employee_portal" / name
    if not p.exists():
        p.write_text(content.replace("<motion></motion>", ""), encoding="utf-8")
        print("employee", name)

for name in CLIENT_PAGES:
    p = ROOT / "client_portal" / name
    if not p.exists():
        p.write_text(SIMPLE, encoding="utf-8")
        print("client", name)