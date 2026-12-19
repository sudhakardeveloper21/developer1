# Role permission matrix

| Role | Portal | Confirmed production control |
| --- | --- | --- |
| Super Admin | `/admin` | Subscription approval, activation, assignment, quality review, client delivery |
| Studio Manager | `/employee` | Existing employee CRM modules and task management where already permitted |
| Sales Executive | `/employee` | Existing sales modules |
| Account Manager | `/employee` | Existing account modules and task management where already permitted |
| Producer | `/employee` | Assigned production work |
| Quality Analyst | `/employee` | Assigned work and existing quality queue visibility |
| Client | `/client` | Own orders, tasks, deliverables, payments, contracts |

Backend permission checks remain the authority. Frontend navigation is not sufficient.
