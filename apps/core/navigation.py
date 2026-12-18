"""Sidebar navigation definitions for dashboard workspaces (V1 UI)."""

ADMIN_NAV = [
    {
        "label": "Overview",
        "items": [
            {"label": "Dashboard", "icon": "layout-dashboard", "url_name": "admin_portal:dashboard"},
        ],
    },
    {
        "label": "Business Management",
        "items": [
            {"label": "Subscription Requests", "icon": "inbox", "url_name": "admin_portal:subscription_requests"},
            {"label": "Leads", "icon": "user-plus", "url_name": "admin_portal:leads"},
            {"label": "Clients", "icon": "building-2", "url_name": "admin_portal:clients"},
            {"label": "Employees", "icon": "users", "url_name": "admin_portal:employees"},
            {"label": "Administrators", "icon": "shield", "url_name": "admin_portal:administrators"},
        ],
    },
    {
        "label": "Content Operations",
        "items": [
            {"label": "Orders", "icon": "shopping-bag", "url_name": "admin_portal:orders"},
            {"label": "Tasks", "icon": "list-checks", "url_name": "admin_portal:tasks"},
            {"label": "Production", "icon": "kanban-square", "url_name": "admin_portal:production"},
            {"label": "Approvals", "icon": "badge-check", "url_name": "admin_portal:approvals"},
            {"label": "Deliverables", "icon": "package", "url_name": "admin_portal:deliverables"},
        ],
    },
    {
        "label": "Service Management",
        "items": [
            {"label": "Services", "icon": "clapperboard", "url_name": "admin_portal:services"},
            {"label": "Packages", "icon": "layers", "url_name": "admin_portal:packages"},
            {"label": "Subscriptions", "icon": "repeat", "url_name": "admin_portal:subscriptions"},
        ],
    },
    {
        "label": "Finance",
        "items": [
            {"label": "Payments", "icon": "indian-rupee", "url_name": "admin_portal:payments"},
            {"label": "Contracts", "icon": "file-signature", "url_name": "admin_portal:contracts"},
        ],
    },
    {
        "label": "Administration",
        "items": [
            {"label": "Reports", "icon": "bar-chart-3", "url_name": "admin_portal:reports"},
            {"label": "Notifications", "icon": "bell", "url_name": "admin_portal:notifications"},
            {"label": "Activity Logs", "icon": "activity", "url_name": "admin_portal:activity_logs"},
            {"label": "Settings", "icon": "settings", "url_name": "admin_portal:settings"},
        ],
    },
]

EMPLOYEE_NAV = [
    {"label": "Workspace", "items": [
        {"label": "Dashboard", "icon": "layout-dashboard", "url_name": "employee_portal:dashboard"},
        {"label": "My Tasks", "icon": "list-checks", "url_name": "employee_portal:tasks"},
        {"label": "Assigned Orders", "icon": "shopping-bag", "url_name": "employee_portal:orders"},
        {"label": "Production Board", "icon": "kanban-square", "url_name": "employee_portal:production"},
        {"label": "Calendar", "icon": "calendar", "url_name": "employee_portal:calendar"},
        {"label": "Deliverables", "icon": "package", "url_name": "employee_portal:deliverables"},
        {"label": "Revisions", "icon": "refresh-cw", "url_name": "employee_portal:revisions"},
        {"label": "Notifications", "icon": "bell", "url_name": "employee_portal:notifications"},
        {"label": "My Profile", "icon": "user", "url_name": "employee_portal:profile"},
        {"label": "Settings", "icon": "settings", "url_name": "employee_portal:settings"},
    ]},
]

CLIENT_NAV = [
    {"label": "Client Portal", "items": [
        {"label": "Dashboard", "icon": "layout-dashboard", "url_name": "client_portal:dashboard"},
        {"label": "Explore Services", "icon": "compass", "url_name": "storefront:services"},
        {"label": "My Packages", "icon": "layers", "url_name": "client_portal:packages"},
        {"label": "My Orders", "icon": "shopping-bag", "url_name": "client_portal:orders"},
        {"label": "My Tasks", "icon": "list-checks", "url_name": "client_portal:tasks"},
        {"label": "Deliverables", "icon": "package", "url_name": "client_portal:deliverables"},
        {"label": "Approvals", "icon": "badge-check", "url_name": "client_portal:approvals"},
        {"label": "Payments", "icon": "indian-rupee", "url_name": "client_portal:payments"},
        {"label": "Contracts", "icon": "file-signature", "url_name": "client_portal:contracts"},
        {"label": "Reports", "icon": "bar-chart-3", "url_name": "client_portal:reports"},
        {"label": "Notifications", "icon": "bell", "url_name": "client_portal:notifications"},
        {"label": "My Profile", "icon": "user", "url_name": "client_portal:profile"},
        {"label": "Settings", "icon": "settings", "url_name": "client_portal:settings"},
        {"label": "Support", "icon": "life-buoy", "url_name": "client_portal:support"},
    ]},
]