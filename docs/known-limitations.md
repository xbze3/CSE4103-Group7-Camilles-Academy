# Known Limitations

What the prototype does not do, or does in a simpler way than a production system would.
Part of the handover package (Project Plan, acceptance evidence).

## Features

Every SRS feature (F1 to F20) is built. Reports (F15) and announcements and notifications (F17) were added on 2 December 2026, after the first version of this list.

## Simplifications

- **Remote proctoring** is out of scope (Project Plan). The integrity controls discourage misuse (window, attempt limit, time limit, shuffling) but cannot stop a student using another device or getting help.
- **Attempts close when next touched.** There is no background job: an attempt whose time ran out is submitted the next time it, the student's test list, the results or the gradebook is loaded. The recorded submission time is always the deadline, so marks are not affected.
- **Short answers are marked by the teacher.** There is no automatic marking of text answers.
- **Uploaded files are stored on the server's disk** (`backend/uploads`). They are checked by type and size, but not scanned for viruses, and must be backed up together with the database.
- **No email or push messages.** Notifications appear inside the platform only (the bell in the header). Password resets are done by an administrator, who gives the user a temporary password.
- **Deadline reminders** cover the next two days and are shown to students only.
- **Reports** cover at most 200 students at a time and use the gradebook's simple percentages.
- **Dates are shown in the browser's time zone**, and deadlines are stored in UTC. All four campuses are in one time zone, so this does not show in practice.
- **Gradebook overall score** is a simple percentage of the marks available in work that has marks. There is no weighting of tests against assignments.
- **One grade per assignment per student.** A resubmission replaces the work to be marked; earlier versions are kept but not marked separately.
- **Load.** Measured on one 4-thread laptop running the database, API, website and the test client together (6 December 2026): with 100 requests at once, the slowest 5% take about 2 to 2.7 seconds; with 200 at once, 3.2 to 4.6 seconds, over the 3-second target. The API and the website each run as a single Node.js process, and both were at a full CPU core, so a larger server or more API processes would be needed for that many users at the same moment. It has not been tested on separate machines.
- **Shared addresses share a login limit.** Sign-in attempts are limited per address (`LOGIN_RATE_LIMIT`, 50 in Docker) and failed ones per account (`LOGIN_ACCOUNT_RATE_LIMIT`, 10). Everyone behind one school network address shares the first limit. When running Docker Desktop on Windows or macOS, every browser on the host computer also shows up as one address.

## Prototype only

- **Demo accounts** share the password `Demo#2026` and must never exist on a real deployment.
- **Production hosting, monitoring and automatic backups** are out of scope (Project Plan). See Part B of the [test plan and deployment strategy](test-plan-and-deployment-strategy.md).
- **Demo-data fallback.** If the backend ever answers `501` for resources or assignments, those screens switch to in-memory demo data with a yellow notice. With the current backend this does not happen.
