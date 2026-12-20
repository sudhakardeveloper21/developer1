# Employee assignment

## Previous symptom

Admin could not reliably select an employee when assigning a task.

## Root cause

The selector mixed employee profile IDs and user IDs, and the controlled search field did not keep the chosen value.

## Current behaviour

- Assignable employees are active employees in the same organization.
- The selector shows name, role and email.
- The submitted value is `EmployeeProfile.id`.
- The backend rejects inactive, missing or cross-organization employees.
- Assignment writes the employee relationship, sets status to Assigned when appropriate, records history and notifies the employee.

## Verification

- Isolated integration assignment against a QA employee and QA task.
- Playwright assignment popup search keeps the selected employee.
- Browser workflow assigned an isolated QA producer and the producer saw the task.
