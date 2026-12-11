WORKFLOW_STAGES = [
    {"key": "task_submitted", "label": "Task Submitted"},
    {"key": "requirements_review", "label": "Requirements Review"},
    {"key": "task_assigned", "label": "Task Assigned"},
    {"key": "in_production", "label": "In Production"},
    {"key": "quality_review", "label": "Quality Review"},
    {"key": "client_review", "label": "Client Review"},
    {"key": "final_delivery", "label": "Final Delivery"},
    {"key": "completed", "label": "Completed"},
]


def workflow_index(stage_key: str) -> int:
    for idx, stage in enumerate(WORKFLOW_STAGES):
        if stage["key"] == stage_key:
            return idx
    return 0