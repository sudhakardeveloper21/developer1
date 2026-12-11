"""List search, filter and pagination helpers."""

from __future__ import annotations

from django.core.paginator import Paginator


def list_params(request) -> dict:
    return {
        "q": (request.GET.get("q") or "").strip()[:120],
        "status": (request.GET.get("status") or "").strip()[:32],
        "page": max(1, int(request.GET.get("page") or 1)),
        "per_page": min(100, max(10, int(request.GET.get("per_page") or 25))),
    }


def paginate_records(records: list, *, page: int, per_page: int) -> dict:
    paginator = Paginator(records, per_page)
    page_obj = paginator.get_page(page)
    return {
        "records": list(page_obj.object_list),
        "page_obj": page_obj,
        "pagination": {
            "page": page_obj.number,
            "num_pages": paginator.num_pages,
            "total": paginator.count,
            "has_previous": page_obj.has_previous(),
            "has_next": page_obj.has_next(),
            "previous_page": page_obj.previous_page_number() if page_obj.has_previous() else None,
            "next_page": page_obj.next_page_number() if page_obj.has_next() else None,
        },
    }


def filter_dict_rows(rows: list[dict], *, q: str, status: str, status_key: str = "status") -> list[dict]:
    out = rows
    if status:
        out = [r for r in out if str(r.get(status_key, "")).lower() == status.lower()]
    if q:
        q_lower = q.lower()
        out = [
            r
            for r in out
            if q_lower in str(r.get("id", "")).lower()
            or q_lower in str(r.get("name", "")).lower()
            or q_lower in str(r.get("email", "")).lower()
            or q_lower in str(r.get("title", "")).lower()
            or q_lower in str(r.get("company", "")).lower()
            or q_lower in str(r.get("client_name", "")).lower()
        ]
    return out