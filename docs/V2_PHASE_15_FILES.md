# Phase 15 — File and attachment management

## Implemented

- **Model:** `Attachment` extended with `organization`, `category`, private `stored_file` path (`private/%Y/%m/`).
- **Validation:** `apps/core/files/validation.py` — size limits from env (`UPLOAD_MAX_*`), extension and MIME checks, blocked executables/HTML.
- **Service:** `apps/core/files/service.py` — `save_attachment()` with org and order/task access checks, UUID stored filenames.
- **Download:** `GET /files/<uuid>/download/` — login required, org + order/task access enforced (`apps/core/file_views.py`). No public `/media/` serving for private paths.
- **Admin upload:** Task detail page POST to `admin_portal:upload_task_attachment`.
- **Migration:** `core.0003_phase15_attachments`.
- **Tests:** `tests/test_file_management.py`.

## Not yet in Phase 15 scope (follow-up)

- Profile image private storage (still on public `User.profile_image` if present).
- Client requirements / production / review category metadata beyond `category` choice.
- Dedicated attachment list APIs for client and employee portals.