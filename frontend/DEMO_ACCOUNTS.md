# Demo accounts

Fictional accounts created by `npm run seed` in `backend/`, for local development and demonstrations only.
Every account uses the same password:

```text
Demo#2026
```

Sign in at <http://localhost:3000> with the email or the user ID.
The year in each user ID (`26`) is the year the seed was run, so IDs differ if you seed in another year; the emails stay the same.
`npm run seed` replaces all data with this set, so any account you create or change is lost when you seed again.

Generated from the running database on 2026-12-01: **33 users**, 9 classes, 4 verified guardian links.

## Where to start

| To see | Sign in as | Email |
| --- | --- | --- |
| Everything, all campuses | Academy-wide administrator | `principal@camilles.test` |
| A class with tests, students and teacher tools | Teacher, Diamond | `shondell.williams@camilles.test` |
| The student view of the same class | Student, Diamond | `kezia.franklin@camilles.test` |
| The parent view (one linked child) | Parent of Kezia Franklin | `winston.franklin@camilles.test` |

## All users

| Role | Campus | Name | User ID | Email | Password | Status | Classes and links |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Administrator | Soesdyke | Soesdyke Campus Administrator | `SOE-ADM-26-0001` | `admin.soesdyke@camilles.test` | `Demo#2026` | active | own campus only |
| Administrator | Diamond | Camille Persaud (academy-wide) | `DIA-ADM-26-0001` | `principal@camilles.test` | `Demo#2026` | active | all four campuses |
| Administrator | Diamond | Diamond Campus Administrator | `DIA-ADM-26-0002` | `admin.diamond@camilles.test` | `Demo#2026` | active | own campus only |
| Administrator | Crane | Crane Campus Administrator | `CRA-ADM-26-0001` | `admin.crane@camilles.test` | `Demo#2026` | active | own campus only |
| Administrator | Lusignan | Lusignan Campus Administrator | `LUS-ADM-26-0001` | `admin.lusignan@camilles.test` | `Demo#2026` | active | own campus only |
| Teacher | Soesdyke | Andrea Fraser | `SOE-TEA-26-0001` | `andrea.fraser@camilles.test` | `Demo#2026` | active | teaches SOE-F4-MATH |
| Teacher | Soesdyke | Kevin Ramnauth | `SOE-TEA-26-0002` | `kevin.ramnauth@camilles.test` | `Demo#2026` | active | teaches SOE-F4-ENG |
| Teacher | Diamond | Shondell Williams | `DIA-TEA-26-0001` | `shondell.williams@camilles.test` | `Demo#2026` | active | teaches DIA-F4-MATH |
| Teacher | Diamond | Rajesh Persaud | `DIA-TEA-26-0002` | `rajesh.persaud@camilles.test` | `Demo#2026` | active | teaches CRA-F5-PHYS, DIA-F4-ENG; also teacher on Crane |
| Teacher | Crane | Natasha Gomes | `CRA-TEA-26-0001` | `natasha.gomes@camilles.test` | `Demo#2026` | active | teaches CRA-F4-MATH |
| Teacher | Crane | Damian Khan | `CRA-TEA-26-0002` | `damian.khan@camilles.test` | `Demo#2026` | active | teaches CRA-F4-ENG |
| Teacher | Lusignan | Melissa Hinds | `LUS-TEA-26-0001` | `melissa.hinds@camilles.test` | `Demo#2026` | active | teaches LUS-F4-MATH |
| Teacher | Lusignan | Ravi Singh | `LUS-TEA-26-0002` | `ravi.singh@camilles.test` | `Demo#2026` | active | teaches LUS-F4-ENG |
| Student | Soesdyke | Aaliyah Benn | `SOE-STU-26-0001` | `aaliyah.benn@camilles.test` | `Demo#2026` | active | enrolled in SOE-F4-ENG, SOE-F4-MATH; guardian: Gail Benn |
| Student | Soesdyke | Jaden Charles | `SOE-STU-26-0002` | `jaden.charles@camilles.test` | `Demo#2026` | active | enrolled in SOE-F4-ENG, SOE-F4-MATH |
| Student | Soesdyke | Priya Doobay | `SOE-STU-26-0003` | `priya.doobay@camilles.test` | `Demo#2026` | active | enrolled in SOE-F4-ENG, SOE-F4-MATH |
| Student | Soesdyke | Tyrese Edwards | `SOE-STU-26-0004` | `tyrese.edwards@camilles.test` | `Demo#2026` | active | enrolled in SOE-F4-ENG, SOE-F4-MATH |
| Student | Diamond | Kezia Franklin | `DIA-STU-26-0001` | `kezia.franklin@camilles.test` | `Demo#2026` | active | enrolled in DIA-F4-ENG, DIA-F4-MATH; guardian: Winston Franklin |
| Student | Diamond | Marcus Griffith | `DIA-STU-26-0002` | `marcus.griffith@camilles.test` | `Demo#2026` | active | enrolled in DIA-F4-ENG, DIA-F4-MATH |
| Student | Diamond | Anjali Harripersaud | `DIA-STU-26-0003` | `anjali.harripersaud@camilles.test` | `Demo#2026` | active | enrolled in DIA-F4-ENG, DIA-F4-MATH |
| Student | Diamond | Devon Isaacs | `DIA-STU-26-0004` | `devon.isaacs@camilles.test` | `Demo#2026` | active | enrolled in DIA-F4-ENG, DIA-F4-MATH |
| Student | Crane | Shania James | `CRA-STU-26-0001` | `shania.james@camilles.test` | `Demo#2026` | active | enrolled in CRA-F4-ENG, CRA-F4-MATH, CRA-F5-PHYS; guardian: Lorna James |
| Student | Crane | Omari King | `CRA-STU-26-0002` | `omari.king@camilles.test` | `Demo#2026` | active | enrolled in CRA-F4-ENG, CRA-F4-MATH, CRA-F5-PHYS |
| Student | Crane | Leela Lall | `CRA-STU-26-0003` | `leela.lall@camilles.test` | `Demo#2026` | active | enrolled in CRA-F4-ENG, CRA-F4-MATH |
| Student | Crane | Nathan Mohabir | `CRA-STU-26-0004` | `nathan.mohabir@camilles.test` | `Demo#2026` | active | enrolled in CRA-F4-ENG, CRA-F4-MATH |
| Student | Lusignan | Renee Narine | `LUS-STU-26-0001` | `renee.narine@camilles.test` | `Demo#2026` | active | enrolled in LUS-F4-ENG, LUS-F4-MATH; guardian: Patrick Narine |
| Student | Lusignan | Joshua Ogle | `LUS-STU-26-0002` | `joshua.ogle@camilles.test` | `Demo#2026` | active | enrolled in LUS-F4-ENG, LUS-F4-MATH |
| Student | Lusignan | Sasha Prashad | `LUS-STU-26-0003` | `sasha.prashad@camilles.test` | `Demo#2026` | active | enrolled in LUS-F4-ENG, LUS-F4-MATH |
| Student | Lusignan | Kareem Quintin | `LUS-STU-26-0004` | `kareem.quintin@camilles.test` | `Demo#2026` | active | enrolled in LUS-F4-ENG, LUS-F4-MATH |
| Parent / guardian | Soesdyke | Gail Benn | `SOE-PAR-26-0001` | `gail.benn@camilles.test` | `Demo#2026` | active | linked to Aaliyah Benn (SOE-STU-26-0001) |
| Parent / guardian | Diamond | Winston Franklin | `DIA-PAR-26-0001` | `winston.franklin@camilles.test` | `Demo#2026` | active | linked to Kezia Franklin (DIA-STU-26-0001) |
| Parent / guardian | Crane | Lorna James | `CRA-PAR-26-0001` | `lorna.james@camilles.test` | `Demo#2026` | active | linked to Shania James (CRA-STU-26-0001) |
| Parent / guardian | Lusignan | Patrick Narine | `LUS-PAR-26-0001` | `patrick.narine@camilles.test` | `Demo#2026` | active | linked to Renee Narine (LUS-STU-26-0001) |

## Classes

| Class | Campus | Teacher | Period | Students enrolled |
| --- | --- | --- | --- | --- |
| Form 4 English A (`SOE-F4-ENG`) | Soesdyke | Kevin Ramnauth | 2026-2027 Term 1 | Aaliyah Benn, Jaden Charles, Priya Doobay, Tyrese Edwards |
| Form 4 Mathematics (`SOE-F4-MATH`) | Soesdyke | Andrea Fraser | 2026-2027 Term 1 | Aaliyah Benn, Jaden Charles, Priya Doobay, Tyrese Edwards |
| Form 4 English A (`DIA-F4-ENG`) | Diamond | Rajesh Persaud | 2026-2027 Term 1 | Anjali Harripersaud, Devon Isaacs, Kezia Franklin, Marcus Griffith |
| Form 4 Mathematics (`DIA-F4-MATH`) | Diamond | Shondell Williams | 2026-2027 Term 1 | Anjali Harripersaud, Devon Isaacs, Kezia Franklin, Marcus Griffith |
| Form 4 English A (`CRA-F4-ENG`) | Crane | Damian Khan | 2026-2027 Term 1 | Leela Lall, Nathan Mohabir, Omari King, Shania James |
| Form 4 Mathematics (`CRA-F4-MATH`) | Crane | Natasha Gomes | 2026-2027 Term 1 | Leela Lall, Nathan Mohabir, Omari King, Shania James |
| Form 5 Physics (`CRA-F5-PHYS`) | Crane | Rajesh Persaud | 2026-2027 Term 1 | Omari King, Shania James |
| Form 4 English A (`LUS-F4-ENG`) | Lusignan | Ravi Singh | 2026-2027 Term 1 | Joshua Ogle, Kareem Quintin, Renee Narine, Sasha Prashad |
| Form 4 Mathematics (`LUS-F4-MATH`) | Lusignan | Melissa Hinds | 2026-2027 Term 1 | Joshua Ogle, Kareem Quintin, Renee Narine, Sasha Prashad |

## Notes

- Passwords are reset to the value above every time the database is seeded.
- Diamond's Form 4 Mathematics class also has one open test ("Algebra quiz 1") and one draft test ("Linear equations test").
- Accounts are never deleted, only deactivated, so a deactivated account keeps its academic history.
- Do not reuse this password anywhere real.
