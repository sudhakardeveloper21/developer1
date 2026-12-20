# Task status transitions

Supported statuses:

1. Submitted
2. Assigned
3. In Progress
4. In Production
5. Quality Check
6. Rejected
7. Submitted to Client
8. Approved
9. Completed

Successful path:

`submitted → assigned → in_progress → in_production → quality_check → submitted_to_client → approved → completed`

Rejection loop:

`quality_check → rejected → in_production → quality_check`

Legacy `review` is treated as Quality Check. Employee and Admin mutation routes enforce allowed transitions. Clients see Quality Check and Rejected as In Production.
