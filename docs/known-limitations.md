# Known Limitations

What the prototype does not do, or does in a simpler way than a production system would.
Part of the handover package (Project Plan, acceptance evidence).

## Features not built

| Feature | SRS | Notes |
| --- | --- | --- |
| Academic performance reports with preview and PDF download | F15, REQ-100 to 107 | The endpoints are reserved and answer `501 Not Implemented`. The gradebook and each student's results list show the same marks on screen. |
| Announcements and in-platform notifications | F17, REQ-115 to 122 | Not started. The dashboards' "Coming up" and "To mark" lists cover upcoming deadlines and marking for now. |

## Simplifications

- **Remote proctoring** is out of scope (Project Plan). The integrity controls discourage misuse (window, attempt limit, time limit, shuffling) but cannot stop a student using another device or getting help.
- **Attempts close when next touched.** There is no background job: an attempt whose time ran out is submitted the next time it, the student's test list, the results or the gradebook is loaded. The recorded submission time is always the deadline, so marks are not affected.
- **Short answers are marked by the teacher.** There is no automatic marking of text answers.
- **Uploaded files are stored on the server's disk** (`backend/uploads`). They are checked by type and size, but not scanned for viruses, and must be backed up together with the database.
- **No email.** Password resets are done by an administrator, who gives the user a temporary password.
- **Dates are shown in the browser's time zone**, and deadlines are stored in UTC. All four campuses are in one time zone, so this does not show in practice.
- **Gradebook overall score** is a simple percentage of the marks available in work that has marks. There is no weighting of tests against assignments.
- **One grade per assignment per student.** A resubmission replaces the work to be marked; earlier versions are kept but not marked separately.
- **Not load tested** beyond class-sized groups.

## Prototype only

- **Demo accounts** share the password `Demo#2026` and must never exist on a real deployment.
- **Production hosting, monitoring and automatic backups** are out of scope (Project Plan). See Part B of the [test plan and deployment strategy](test-plan-and-deployment-strategy.md).
- **Demo-data fallback.** If the backend ever answers `501` for resources or assignments, those screens switch to in-memory demo data with a yellow notice. With the current backend this does not happen.
