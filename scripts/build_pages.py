"""
Generate V1 portal page templates and wire minimal view stubs.
Run: python scripts/build_pages.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

ADMIN_PAGES = [
    ("leads", "Leads", "Track inbound opportunities and qualification status."),
    ("clients", "Clients", "Manage client accounts and relationships."),
    ("employees", "Employees", "Production team members and capacity."),
    ("administrators", "Administrators", "Internal admin users and access preview."),
    ("orders", "Orders", "Content orders across services and packages."),
    ("tasks", "Tasks", "Production tasks and workflow stages."),
    ("production", "Production Board", "Kanban view of active production work."),
    ("approvals", "Approvals", "Pending client and internal approvals."),
    ("deliverables", "Deliverables", "Files staged for client delivery."),
    ("services", "Services", "Service catalog management."),
    ("packages", "Packages", "Package pricing and deliverables."),
    ("payments", "Payments", "Demonstration billing records."),
    ("contracts", "Contracts", "Client agreements and renewals."),
    ("reports", "Reports", "Business analytics and exports (demo)."),
    ("activity_logs", "Activity Logs", "System activity timeline."),
    ("notifications", "Notifications", "Workspace alerts and updates."),
    ("settings", "Settings", "Organization and workspace configuration."),
    ("profile", "My Profile", "Administrator profile and preferences."),
]

EMPLOYEE_PAGES = [
    ("orders", "Assigned Orders", "Orders linked to your production queue."),
    ("production", "Production Board", "Drag-and-drop board (demonstration)."),
    ("calendar", "Calendar", "Deadlines and scheduled milestones."),
    ("deliverables", "Deliverables", "Upload and review deliverables."),
    ("revisions", "Revisions", "Revision requests and follow-ups."),
    ("notifications", "Notifications", "Team notifications."),
    ("profile", "My Profile", "Employee profile."),
    ("settings", "Settings", "Workspace preferences."),
]

CLIENT_PAGES = [
    ("packages", "My Packages", "Active package and usage summary."),
    ("orders", "My Orders", "Track your content orders."),
    ("deliverables", "Deliverables", "Download and review deliverables."),
    ("approvals", "Approvals", "Approve or request revisions."),
    ("payments", "Payments", "Demonstration invoices and payments."),
    ("contracts", "Contracts", "Agreement documents."),
    ("notifications", "Notifications", "Updates from your account team."),
    ("profile", "My Profile", "Client profile."),
    ("settings", "Settings", "Notification and appearance preferences."),
    ("support", "Support", "Help and contact options (placeholders)."),
]

LIST_TEMPLATE = '''{% extends "layouts/base_dashboard.html" %}
{% load cc_tags %}
{% block title %}{{ page_title }} — {{ PRODUCT_NAME }}{% endblock %}
{% block page_actions %}
<button type="button" class="btn-secondary" data-demo-toast="Filters applied (demo)">Filter</button>
{% if create_modal %}<button type="button" class="btn-primary" data-open-modal="{{ create_modal }}">Add {{ entity_label }}</button>{% endif %}
{% endblock %}
{% block dashboard_content %}
<div class="card mb-4">
  <motion></motion>
  <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <label class="relative w-full sm:max-w-md">
      <span class="sr-only">Search {{ entity_label }}</span>
      <i data-lucide="search" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"></i>
      <input class="input-field pl-9" type="search" placeholder="Search {{ entity_label|lower }} (demo)">
    </label>
    <p class="text-sm text-ink-secondary">{{ records|length }} demonstration records</p>
  </div>
</div>
<div class="card overflow-hidden p-0">
  <div class="overflow-x-auto">
    <table class="min-w-full text-left text-sm">
      <thead class="bg-slate-50 text-xs uppercase tracking-wide text-ink-secondary">
        <tr>{% for col in columns %}<th class="px-4 py-3 font-semibold">{{ col.label }}</th>{% endfor %}<th class="px-4 py-3">Actions</th></tr>
      </thead>
      <tbody class="divide-y divide-border">
        {% for row in records %}
        <tr class="hover:bg-slate-50/70">
          {% for col in columns %}
          <td class="px-4 py-3">{% if col.key == 'status' %}{% include "components/status_badge.html" with status=row.status %}{% elif col.inr %}<span>{{ row|get_item:col.key|inr }}</span>{% else %}{{ row|get_item:col.key }}{% endif %}</td>
          {% endfor %}
          <td class="px-4 py-3"><a class="text-brand-primary hover:underline" href="{{ detail_base }}{{ row.id }}/">View</a></td>
        </tr>
        {% empty %}
        <tr><td colspan="20" class="px-4 py-10 text-center text-ink-secondary">No records found (empty state demo).</td></tr>
        {% endfor %}
      </tbody>
    </table>
  </div>
  {% include "components/pagination.html" %}
</div>
{% if create_modal %}{% include create_modal %}{% endif %}
{% endblock %}
'''

# Fix template - get_item filter doesn't exist. Use simpler template without get_item

LIST_TEMPLATE = '''{% extends "layouts/base_dashboard.html" %}
{% block title %}{{ page_title }} — {{ PRODUCT_NAME }}{% endblock %}
{% block page_actions %}
<button type="button" class="btn-secondary" data-demo-toast="Filters applied (demo)">Filter</button>
{% if create_modal %}<button type="button" class="btn-primary" data-open-modal="{{ create_modal }}">Add {{ entity_label }}</button>{% endif %}
{% endblock %}
{% block dashboard_content %}
<div class="card mb-4">
  <hr></hr>
  <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <label class="relative w-full sm:max-w-md">
      <span class="sr-only">Search</span>
      <i data-lucide="search" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"></i>
      <input class="input-field pl-9" type="search" placeholder="Search (demo)">
    </label>
    <p class="text-sm text-ink-secondary">{{ records|length }} demonstration records</p>
  </div>
</div>
<div class="card overflow-hidden p-0">
  <div class="overflow-x-auto">{{ table_html|safe }}</div>
  {% include "components/pagination.html" %}
</div>
{% endblock %}
'''


def write(path: Path, content: str):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        return
    path.write_text(content, encoding="utf-8")
    print("created", path.relative_to(ROOT))

for slug, title, desc in ADMIN_PAGES:
    write(
        ROOT / f"templates/admin_portal/{slug}.html",
        f'{{% extends "layouts/base_dashboard.html" %}}\n{{% block title %}}{title}{{% endblock %}}\n{{% block dashboard_content %}}\n<div class="card"><p class="text-sm text-ink-secondary">{desc}</p></div>\n{{% endblock %}}',
    )

print("Note: build_pages partial run — detailed templates provided by app views.")