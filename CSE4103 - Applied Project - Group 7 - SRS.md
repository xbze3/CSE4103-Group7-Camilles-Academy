**![][image1]** 

**Software Requirements Specification**  
**Development of an E-Learning Management Platform for Camille’s Academy Inc.**

CSE4103/ITE4102/ISY4102  \- Applied Project \- Group 7

**Group Members:**

 Clarence Lucius (CS) \- 1046776

Ezra Minty (CS) \- 1048091

Breanna Bremner (IT) \- 1047687

Ameera Mohamed (IT) \- 1038678

Morando Edwards (CS) \- 1047748

Samir Mohammed (CS) \- 1040175

Anyootookeeuh Ward (IT) \- 1019928

Andrea Smith (IT) \- 1039011

Michael Patram (CS) \- 1044526

**Table of Contents**  
​

[**Revision History	6**](#revision-history)

[1\. Introduction	7](#1.-introduction)

[1.1 Purpose	7](#1.1-purpose)

[1.2 Document Conventions	7](#1.2-document-conventions)

[1.3 Intended Audience and Reading Suggestions	7](#1.3-intended-audience-and-reading-suggestions)

[1.4 Product Scope	7](#1.4-product-scope)

[1.5 References	8](#1.5-references)

[2\. Overall Description	9](#2.-overall-description)

[2.1 Product Perspective	9](#2.1-product-perspective)

[2.2 Product Functions	9](#2.2-product-functions)

[2.3 User Classes and Characteristics	10](#2.3-user-classes-and-characteristics)

[2.4 Operating Environment	10](#2.4-operating-environment)

[2.5 Design and Implementation Constraints	10](#2.5-design-and-implementation-constraints)

[2.6 User Documentation	11](#2.6-user-documentation)

[2.7 Assumptions and Dependencies	12](#2.7-assumptions-and-dependencies)

[3\. External Interface Requirements	13](#3.-external-interface-requirements)

[3.1 User Interfaces	13](#3.1-user-interfaces)

[3.2 Hardware Interfaces	13](#3.2-hardware-interfaces)

[3.3 Software Interfaces	13](#3.3-software-interfaces)

[3.4 Communications Interfaces	14](#3.4-communications-interfaces)

[4\. System Features	14](#4.-system-features)

[4.1 System Feature 1 \- User Account Management	15](#4.1-system-feature-1---user-account-management)

[4.1.1 Description and Priority	15](#4.1.1-description-and-priority)

[4.1.2 Stimulus/Response Sequences	15](#4.1.2-stimulus/response-sequences)

[4.1.3 Functional Requirements	15](#4.1.3-functional-requirements)

[4.2 System Feature 2 \- User Login and Authentication	16](#4.2-system-feature-2---user-login-and-authentication)

[4.2.1 Description and Priority	16](#4.2.1-description-and-priority)

[4.2.2 Stimulus/Response Sequences	16](#4.2.2-stimulus/response-sequences)

[4.2.3 Functional Requirements	17](#4.2.3-functional-requirements)

[4.3 System Feature 3 \- Role-Based Access Control	17](#4.3-system-feature-3---role-based-access-control)

[4.3.1 Description and Priority	17](#4.3.1-description-and-priority)

[4.3.2 Stimulus/Response Sequences	18](#4.3.2-stimulus/response-sequences)

[4.3.3 Functional Requirements	18](#4.3.3-functional-requirements)

[4.4 System Feature 4 \- Campus Management	19](#4.4-system-feature-4---campus-management)

[4.4.1 Description and Priority	19](#4.4.1-description-and-priority)

[4.4.2 Stimulus/Response Sequences	19](#4.4.2-stimulus/response-sequences)

[4.4.3 Functional Requirements	20](#4.4.3-functional-requirements)

[4.5 System Feature 5 \- Subject and Class Management	20](#4.5-system-feature-5---subject-and-class-management)

[4.5.1 Description and Priority	20](#4.5.1-description-and-priority)

[4.5.2 Stimulus/Response Sequences	21](#4.5.2-stimulus/response-sequences)

[4.5.3 Functional Requirements	21](#4.5.3-functional-requirements)

[4.6 System Feature 6 \- Student Enrollment and Class Assignment	21](#4.6-system-feature-6---student-enrollment-and-class-assignment)

[4.6.1 Description and Priority	21](#4.6.1-description-and-priority)

[4.6.2 Stimulus/Response Sequences	22](#4.6.2-stimulus/response-sequences)

[4.6.3 Functional Requirements	22](#4.6.3-functional-requirements)

[4.7 System Feature 7 \- Educational Resource Upload and Sharing	23](#4.7-system-feature-7---educational-resource-upload-and-sharing)

[4.7.1 Description and Priority	23](#4.7.1-description-and-priority)

[4.7.2 Stimulus/Response Sequences	23](#4.7.2-stimulus/response-sequences)

[4.7.3 Functional Requirements	24](#4.7.3-functional-requirements)

[4.8 System Feature 8 \- Educational Resource Organization	24](#4.8-system-feature-8---educational-resource-organization)

[4.8.1 Description and Priority	24](#4.8.1-description-and-priority)

[4.8.2 Stimulus/Response Sequences	25](#4.8.2-stimulus/response-sequences)

[4.8.3 Functional Requirements	25](#4.8.3-functional-requirements)

[4.9 System Feature 9 \- Online Test and Assessment Creation	26](#4.9-system-feature-9---online-test-and-assessment-creation)

[4.9.1 Description and Priority	26](#4.9.1-description-and-priority)

[4.9.2 Stimulus/Response Sequences	26](#4.9.2-stimulus/response-sequences)

[4.9.3 Functional Requirements	27](#4.9.3-functional-requirements)

[4.10 System Feature 10 \- Online Test Completion and Submission	27](#4.10-system-feature-10---online-test-completion-and-submission)

[4.10.1 Description and Priority	27](#4.10.1-description-and-priority)

[4.10.2 Stimulus/Response Sequences	28](#4.10.2-stimulus/response-sequences)

[4.10.3 Functional Requirements	28](#4.10.3-functional-requirements)

[4.11 System Feature 11 \- Assignment Distribution and Submission	29](#4.11-system-feature-11---assignment-distribution-and-submission)

[4.11.1 Description and Priority	29](#4.11.1-description-and-priority)

[4.11.2 Stimulus/Response Sequences	30](#4.11.2-stimulus/response-sequences)

[4.11.3 Functional Requirements	30](#4.11.3-functional-requirements)

[4.12 System Feature 12 \- Automated Assessment Grading	31](#4.12-system-feature-12---automated-assessment-grading)

[4.12.1 Description and Priority	31](#4.12.1-description-and-priority)

[4.12.2 Stimulus/Response Sequences	31](#4.12.2-stimulus/response-sequences)

[4.12.3 Functional Requirements	32](#4.12.3-functional-requirements)

[4.13 System Feature 13 \- Manual Grading and Feedback	32](#4.13-system-feature-13---manual-grading-and-feedback)

[4.13.1 Description and Priority	32](#4.13.1-description-and-priority)

[4.13.2 Stimulus/Response Sequences	33](#4.13.2-stimulus/response-sequences)

[4.13.3 Functional Requirements	33](#4.13.3-functional-requirements)

[4.14 System Feature 14 \- Student Gradebook Management	34](#4.14-system-feature-14---student-gradebook-management)

[4.14.1 Description and Priority	34](#4.14.1-description-and-priority)

[4.14.2 Stimulus/Response Sequences	34](#4.14.2-stimulus/response-sequences)

[4.14.3 Functional Requirements	35](#4.14.3-functional-requirements)

[4.15 System Feature 15 \- Academic Report Generation	35](#4.15-system-feature-15---academic-report-generation)

[4.15.1 Description and Priority	35](#4.15.1-description-and-priority)

[4.15.2 Stimulus/Response Sequences	36](#4.15.2-stimulus/response-sequences)

[4.15.3 Functional Requirements	37](#4.15.3-functional-requirements)

[4.16 System Feature 16 \- Parent/Guardian Academic Monitoring Portal	37](#4.16-system-feature-16---parent/guardian-academic-monitoring-portal)

[4.16.1 Description and Priority	37](#4.16.1-description-and-priority)

[4.16.2 Stimulus/Response Sequences	38](#4.16.2-stimulus/response-sequences)

[4.16.3 Functional Requirements	38](#4.16.3-functional-requirements)

[4.17 System Feature 17 \- Announcements and Notifications	39](#4.17-system-feature-17---announcements-and-notifications)

[4.17.1 Description and Priority	39](#4.17.1-description-and-priority)

[4.17.2 Stimulus/Response Sequences	39](#4.17.2-stimulus/response-sequences)

[4.17.3 Functional Requirements	40](#4.17.3-functional-requirements)

[4.18 System Feature 18 \- Student Assessment Participation and Activity Tracking	40](#4.18-system-feature-18---student-assessment-participation-and-activity-tracking)

[4.18.1 Description and Priority	40](#4.18.1-description-and-priority)

[4.18.2 Stimulus/Response Sequences	41](#4.18.2-stimulus/response-sequences)

[4.18.3 Functional Requirements	42](#4.18.3-functional-requirements)

[4.19 System Feature 19 \- Role-Specific Dashboards and Performance Summaries	42](#4.19-system-feature-19---role-specific-dashboards-and-performance-summaries)

[4.19.1 Description and Priority	42](#4.19.1-description-and-priority)

[4.19.2 Stimulus/Response Sequences	43](#4.19.2-stimulus/response-sequences)

[4.19.3 Functional Requirements	44](#4.19.3-functional-requirements)

[4.20 System Feature 20 \- System Administration, Configuration, and Audit Logging	44](#4.20-system-feature-20---system-administration,-configuration,-and-audit-logging)

[4.20.1 Description and Priority	44](#4.20.1-description-and-priority)

[4.20.2 Stimulus/Response Sequences	45](#4.20.2-stimulus/response-sequences)

[4.20.3 Functional Requirements	45](#4.20.3-functional-requirements)

[5.2 Safety Requirements	47](#5.2-safety-requirements)

[5.3 Security Requirements	47](#5.3-security-requirements)

[5.4 Software Quality Attributes	47](#5.4-software-quality-attributes)

[5.5 Business Rules	48](#5.5-business-rules)

[6\. Other Requirements	48](#6.-other-requirements)

[**6.1 Regulatory and Compliance Requirements	48**](#6.1-regulatory-and-compliance-requirements)

[6.2 Prototype vs. Production Cost Analysis	49](#6.2-prototype-vs.-production-cost-analysis)

[Full System Production Budget (Future Implementation)	50](#full-system-production-budget-\(future-implementation\))

[Appendix A: Glossary	51](#appendix-a:-glossary)

[Appendix B: Analysis Models	54](#appendix-b:-analysis-models)

[Appendix C: To Be Determined List	54](#appendix-c:-to-be-determined-list)

## **Revision History** {#revision-history}

| Name | Date | Reason For Changes | Version  |
| :---- | :---- | :---- | :---- |
|  |  |  |  |

## **1\. Introduction** {#1.-introduction}

### **1.1 Purpose** {#1.1-purpose}

This Software Requirements Specification (SRS) document formally defines the software requirements for the development of an “E-Learning Management Platform for Camille’s Academy”. With version 1.0 approved, the system offers a custom web-based educational management platform designed mainly to unify and systematize online learning, digital assessment, tracking of grades, and administrative workflow across all four facilities: Camille’s Academy Inc. Soesdye, Diamond, Crane, and Lusignan.

### **1.2 Document Conventions** {#1.2-document-conventions}

* IEEE-recommended section numbering is maintained throughout this document.  
* Functional requirements are uniquely designated as REQ-\# (e.g., REQ-1, REQ-2).  
* Non-functional requirements are uniquely designated as NFR-\# (e.g., NFR-1, NFR-2).  
* Priorities for requirements incorporate component ratings for Benefit, Penalty, Cost, and Risk on a relative scale from 1 (low) to 9 (high).  
* TBD ("To Be Determined") is utilized as a placeholder for parameters awaiting final project sign-off


### **1.3 Intended Audience and Reading Suggestions** {#1.3-intended-audience-and-reading-suggestions}

* **Camille's Academy Administration & Management**: To review operational scope, governance compliance, and institutional benefits.  
* **Project Supervisors & Reviewers**: To evaluate technical rigor, architectural soundness, and project feasibility.  
* **Developers and Testers**: To guide system implementation, coding standards, and test validation.

### **1.4 Product Scope** {#1.4-product-scope}

Camille’s Academy Inc. operates four faculties (Soesdyke, Diamond, Crane, and Lusignan) without a synchronized digital platform to effectively share resources, administer assessments, and track academic records, proposing the E-Learning Management Platform provides a standardized solution comparable to platforms like Moodle while being fully customized to handle the academy’s institutional structure. 

Core Objectives; 

* Enables teachers to create, upload and manage learning resources across all four facilities   
* Supports online assessments and automated or manual results tracking  
* Allows students to access enrolled classes, classes materials, assignments and grades   
* Provides multi-user account management for student, teachers, parents and administrators   
* Enables parents to monitor the academic performance of their children  
* Supports communication and announcements between teachers and students   
* Provides teachers with student participation analytics and platform activity metrics 

### **1.5 References** {#1.5-references}

Guyana Data Protection Act, 2023\. 

## 

## **2\. Overall Description** {#2.-overall-description}

### **2.1 Product Perspective** {#2.1-product-perspective}

The proposed e-learning management platform is a **new, self-contained system** designed specifically for Camille’s Academy Inc. It is not a follow-on product but a tailored solution to unify academic activities across the four campuses (Soesdyke, Diamond, Crane, and Lusignan).

Currently, each campus uses different methods to distribute learning materials, conduct assessments, and track student progress, leading to inconsistencies. The platform will centralize these functions, providing a consistent digital environment for resource management, assessments, grading, and communication.

The system will function as a core component of the academy’s digital learning infrastructure, similar in concept to Moodle, but customized to the institution’s needs and workflows. It will integrate with existing teaching practices (e.g., PowerPoint, YouTube, projectors) while providing a unified, secure, role-based environment for academic management.

### **2.2 Product Functions** {#2.2-product-functions}

At a high level, the platform will provide:

* **Secure user authentication and multi-role access control** for students, teachers, administrators, and parents/guardians.  
* **Centralized course material management** and file distribution across campuses.  
* **Online assessment creation, submission collection, and grading workflows** with integrity controls.  
* **Student gradebook management** and digital report generation.  
* **Dedicated parent monitoring portal** for tracking child progress.  
* **Announcement broadcasting and teacher-student communication tools** for class updates.  
* **Student participation analytics and activity logging** to support monitoring.  
* **Administrative tools** for user provisioning, faculty account grouping, and system configuration.

  ### **2.3 User Classes and Characteristics** {#2.3-user-classes-and-characteristics}

* **Students**: View enrolled courses, access materials, complete assessments, and view released results. Frequent users with varying technical expertise.  
* **Teachers**: Manage assigned courses, materials, assessments, grades, and feedback. Moderate technical expertise expected.  
* **Administrators**: Manage users, campus/course assignments, and academic oversight. Require higher-level access and control.  
* **Parents/Guardians**: Limited access to view approved academic information for linked learners. Occasional users with minimal technical expertise.  
* **Project Support/Testers**: Use controlled test accounts during development and evaluation.

  ### **2.4 Operating Environment** {#2.4-operating-environment}

* **Client Side**: Modern web browsers (Google Chrome, Mozilla Firefox, Microsoft Edge, Safari) running on desktop, laptop, tablet, and mobile devices.  
* **Server Side**: Node.js backend environment with Express.js routing.  
* **Database & Storage**: Cloud-hosted relational or document database (MongoDB Atlas or MySQL) paired with cloud file storage buckets for document uploads.  
* **Hosting**: Vercel/Render hobby tiers during prototype evaluation, scaling to dedicated cloud infrastructure in production.  
* **Network**: Internet connectivity required for access across campuses.

  ### **2.5 Design and Implementation Constraints** {#2.5-design-and-implementation-constraints}

1. **Time Constraints**:  
   * Project completion by **11 December 2026**.  
   * Functional prototype with core features ready for demonstration by **27 November 2026**.  
2. **Budget Constraints**:  
   * Prototype costs estimated at **GYD \$0-26,000**, using free or educational-tier services where possible.  
   * Full production system development estimated at **\~GYD \$2,000,000**, excluding recurring services.  
3. **Technical Constraints**:  
   * Web-based application accessible via internet browsers on computers, tablets, and smartphones.  
   * Technologies must be affordable, reliable, and suitable for academic requirements.  
4. **Security and Privacy Constraints**:  
   * Role-based access to protect student, teacher, administrator, and parent data.  
   * Sample student information used during development unless permission is granted for real records.  
5. **Scope Constraints**:  
   * Prototype will demonstrate core features (course management, learning resources, online testing, grading, feedback).  
   * Out of scope: full-scale remote proctoring, built-in video conferencing, payment processing, long-term hosting, and full deployment.  
6. **Internet and Device Constraints**:  
   * Users require internet access and suitable devices.  
   * Platform must support commonly used browsers and provide a simple interface usable by individuals with basic computer skills.

   ### **2.6 User Documentation** {#2.6-user-documentation}

* **User Manuals**: Comprehensive documentation for administrators and teachers detailing class setup, grading workflows, and user creation.  
* **Video Walkthrough**: Narrated demonstration produced by Group 7 outlining key system capabilities for institutional review.  
* **Technical Documentation**: Deployment instructions, architecture diagrams, and maintenance guides included in the handover package.  
  


  ### **2.7 Assumptions and Dependencies** {#2.7-assumptions-and-dependencies}

* Camille’s Academy Inc. will provide timely feedback on roles, campus structures, and workflows.  
* Test users will have suitable devices and internet access.  
* Scope changes after approval may affect milestones and deliverables.  
* All class interaction remains **face-to-face**; the platform supplements but does not replace in-person teaching.  
* Integrity controls discourage misuse but cannot fully prevent cheating.  
* Prototype depends on free-tier hosting and database services; production deployment requires paid infrastructure.

## 

## 

## **3\. External Interface Requirements** {#3.-external-interface-requirements}

## **3.1 User Interfaces** {#3.1-user-interfaces}

The system will provide a simple, user-friendly web interface for students, teachers, administrators and parents/guardians. Each user will have access to features based on their assigned role. The main interfaces will include:

1. **Login Page:** Allows users to securely access the system using their credentials.  
2. **Dashboard:** Displays courses, assessments, grades and other information relevant to each user.  
3. **Course Management:** Allows teachers to upload learning materials and students to access them.  
4. **Assessment Page:** Allows teachers to create and schedule tests and students to complete them.  
5. **Grading and Feedback:** Allows teachers to assign marks and release results for students and authorised parents to view.  
6. **Administration**: Allows administrators to manage users, courses and system activities.

### **3.2 Hardware Interfaces** {#3.2-hardware-interfaces}

The platform will operate on standard internet-enabled devices, including computers, laptops, tablets and smartphones. Users will interact with the system through keyboards, mice or touchscreens.

### **3.3 Software Interfaces** {#3.3-software-interfaces}

The platform will use several software components to support its functions:

* Web Browsers: Chrome, Edge or Firefox for accessing the system.  
* Database: Stores user accounts, courses, assessments, grades and feedback.  
* Application Software: Processes requests such as logging in, submitting assessments and retrieving results.  
* File Management: Supports uploading and downloading learning materials.  
* External Services: May provide links to Zoom or Google Meet for online classes.

### **3.4 Communications Interfaces** {#3.4-communications-interfaces}

The platform will use secure internet connections to exchange information between users, the application server, and the database.

* HTTPS: Protects information transmitted between users and the system.  
* Database Communication: Allows information to be stored and retrieved securely.  
* File Transfer: Supports secure uploading and downloading of educational resources.  
* Assessment Submission: Sends completed assessments to the server and confirms successful submission.  
* Error Handling: Displays appropriate messages when connections fail or requests cannot be completed.

### **4\. System Features** {#4.-system-features}

This section defines the twenty (20) major functional features of the proposed E-Learning Management Platform for Camille’s Academy Inc., which will serve the academy’s four campuses: Soesdyke, Diamond, Crane, and Lusignan.

Each system feature includes a description and priority, stimulus/response sequences, and functional requirements specifying how the platform shall operate.

The following priority criteria will be used, in accordance with Section 1.2:

* Benefit: The value the feature provides to the institution.  
* Penalty: The negative impact if the feature is not implemented.  
* Cost: The relative development effort and expense.  
* Risk: The potential technical or implementation challenges.

Each criterion is rated from 1 (low) to 9 (high). High-priority features are essential to the prototype’s core functionality, while medium-priority features provide additional administrative or academic support. Low-priority enhancements may be deferred to production.

### **4.1 System Feature 1 \- User Account Management** {#4.1-system-feature-1---user-account-management}

### **4.1.1 Description and Priority** {#4.1.1-description-and-priority}

This feature allows authorized administrators to create, update, manage, and deactivate user accounts for students, teachers, parents/guardians, and administrative personnel. Each account will contain the necessary identification information, assigned role, and campus association. Centralized account management will enable Camille’s Academy to maintain consistent user records across all four campuses.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 9 | 5 | 5 |

### **4.1.2 Stimulus/Response Sequences** {#4.1.2-stimulus/response-sequences}

1. Stimulus: An administrator selects the option to create a user account. Response: The system displays a registration form requesting the user’s information, role, and campus.  
2. Stimulus: The administrator enters the required details and submits the form. Response: The system validates the information, creates the account, and displays a confirmation message.  
3. Stimulus: An administrator selects an existing user account for modification. Response: The system displays the account information and allows authorized changes.  
4. Stimulus: An administrator deactivates a user account. Response: The system disables login access while preserving historical academic records.

### **4.1.3 Functional Requirements** {#4.1.3-functional-requirements}

* REQ-1: The system shall allow authorized administrators to create accounts for students, teachers, parents/guardians, and administrators.  
* REQ-2: The system shall assign each account a unique user identifier.  
* REQ-3: The system shall allow administrators to associate user accounts with the appropriate campus.  
* REQ-4: The system shall validate required account information and prevent duplicate user identifiers.  
* REQ-5: The system shall allow authorized administrators to update, activate, and deactivate accounts.  
* REQ-6: The system shall preserve associated academic records when an account is deactivated.

### **4.2 System Feature 2 \- User Login and Authentication** {#4.2-system-feature-2---user-login-and-authentication}

### **4.2.1 Description and Priority** {#4.2.1-description-and-priority}

This feature provides secure login capabilities for registered users. Students, teachers, parents/guardians, and administrators must authenticate their identities before accessing protected system features.

Successful authentication will direct users to their respective dashboards based on their assigned roles.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 9 | 5 | 6 |

### **4.2.2 Stimulus/Response Sequences** {#4.2.2-stimulus/response-sequences}

1. Stimulus: A user opens the platform’s login page. Response: The system displays a form requesting login credentials.  
2. Stimulus: The user enters valid credentials. Response: The system authenticates the user and displays the appropriate dashboard.  
3. Stimulus: The user enters invalid credentials. Response: The system denies access and displays a generic error message.  
4. Stimulus: The user selects the logout option. Response: The system terminates the user’s authenticated session and redirects to the login page.

### **4.2.3 Functional Requirements** {#4.2.3-functional-requirements}

* REQ-7: The system shall provide a secure login interface for registered users.  
* REQ-8: The system shall verify user credentials against securely stored authentication information.  
* REQ-9: The system shall prevent unauthenticated users from accessing protected resources.  
* REQ-10: The system shall redirect authenticated users to dashboards corresponding to their assigned roles.  
* REQ-11: The system shall display an appropriate error message when authentication fails without revealing sensitive account information.  
* REQ-12: The system shall allow users to log out securely and invalidate their active sessions.  
* REQ-13: The system shall automatically expire inactive sessions after a configurable period approved by the institution.

### **4.3 System Feature 3 \- Role-Based Access Control** {#4.3-system-feature-3---role-based-access-control}

### **4.3.1 Description and Priority** {#4.3.1-description-and-priority}

This feature ensures that users can access only the information and functions associated with their assigned roles.

Administrators will manage institutional records, teachers will manage resources and assessments for their assigned classes, students will access their course materials and assessments, and parents/guardians will view approved academic information for their linked children.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 9 | 6 | 6 |

### **4.3.2 Stimulus/Response Sequences** {#4.3.2-stimulus/response-sequences}

1. Stimulus: A user logs into the platform. Response: The system determines the user’s role and loads the permitted functions.  
2. Stimulus: A teacher selects an assigned course. Response: The system verifies the teacher’s authorization and displays course management options.  
3. Stimulus: A student attempts to access an administrative function. Response: The system denies access and displays an authorization error.  
4. Stimulus: An authorized administrator changes a user’s role. Response: The system updates the role and applies the revised permissions.

### **4.3.3 Functional Requirements** {#4.3.3-functional-requirements}

* REQ-14: The system shall support administrator, teacher, student, and parent/guardian roles.  
* REQ-15: The system shall restrict access to features based on assigned user permissions.  
* REQ-16: The system shall allow teachers to manage only their authorized classes, resources, and assessments.  
* REQ-17: The system shall allow students to access resources, assessments, and academic information associated with their enrollments.  
* REQ-18: The system shall restrict parents/guardians to approved records belonging to their verified linked children.  
* REQ-19: The system shall enforce authorization checks on protected server requests and prevent unauthorized changes to permissions.

### **4.4 System Feature 4 \- Campus Management** {#4.4-system-feature-4---campus-management}

### **4.4.1 Description and Priority** {#4.4.1-description-and-priority}

This feature enables authorized administrators to organize academic records according to Camille’s Academy’s four campuses: Soesdyke, Diamond, Crane, and Lusignan.

It will support centralized institutional administration while maintaining accurate associations between campuses, teachers, students, and classes.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 8 | 5 | 5 |

### **4.4.2 Stimulus/Response Sequences** {#4.4.2-stimulus/response-sequences}

1. Stimulus: An administrator selects campus management. Response: The system displays the four registered campuses.  
2. Stimulus: The administrator selects a campus. Response: The system displays associated students, teachers, classes, and courses.  
3. Stimulus: An administrator assigns a user or class to a campus. Response: The system validates and saves the campus association.  
4. Stimulus: An authorized academy-wide administrator requests an institutional overview. Response: The system displays consolidated information from the four campuses.  
   

### **4.4.3 Functional Requirements** {#4.4.3-functional-requirements}

* REQ-20: The system shall maintain separate campus records for Soesdyke, Diamond, Crane, and Lusignan.  
* REQ-21: The system shall allow authorized administrators to associate users and classes with their respective campuses.  
* REQ-22: The system shall allow administrators to retrieve and filter authorized records by campus.  
* REQ-23: The system shall restrict campus-level users from accessing records outside their authorized campuses.  
* REQ-24: The system shall allow authorized academy-wide administrators to access consolidated institutional information.

### **4.5 System Feature 5 \- Subject and Class Management** {#4.5-system-feature-5---subject-and-class-management}

### **4.5.1 Description and Priority** {#4.5.1-description-and-priority}

This feature allows administrators to create and manage the subjects and classes offered by the academy. Teachers will be assigned to the relevant subject classes to facilitate resource sharing, test administration, and grade management.

The platform will organize records according to the academy’s existing face-to-face class structure. It will not provide online classes or conduct instructional sessions.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 9 | 5 | 5 |

### 

### **4.5.2 Stimulus/Response Sequences** {#4.5.2-stimulus/response-sequences}

1. Stimulus: An administrator selects the option to create a subject class. Response: The system displays a form requesting the subject name, class, campus, and academic period.  
2. Stimulus: The administrator enters the information and assigns a teacher. Response: The system validates and saves the subject class.  
3. Stimulus: A teacher selects an assigned subject class. Response: The system displays the class’s resource, assessment, and grade management options.  
4. Stimulus: An administrator updates or archives a subject class. Response: The system saves the changes and preserves historical academic information.

### **4.5.3 Functional Requirements** {#4.5.3-functional-requirements}

* REQ-25: The system shall allow authorized administrators to create, edit, and archive subject classes.  
* REQ-26: The system shall store each subject class’s name, identifier, campus, academic period, and assigned teacher.  
* REQ-27: The system shall allow administrators to assign teachers to one or more subject classes.  
* REQ-28: The system shall display assigned subject classes on the teacher’s dashboard.  
* REQ-29: The system shall restrict class management functions to authorized personnel.  
* REQ-30: The system shall preserve historical assessment and grade records when a class is archived.

### **4.6 System Feature 6 \- Student Enrollment and Class Assignment** {#4.6-system-feature-6---student-enrollment-and-class-assignment}

### **4.6.1 Description and Priority** {#4.6.1-description-and-priority}

This feature enables administrators to enroll students in the appropriate subjects and classes. Enrollment determines which resources, tests, assignments, and academic results students can access.

The feature will ensure that students view only academic information associated with their registered classes.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 9 | 5 | 4 |

### **4.6.2 Stimulus/Response Sequences** {#4.6.2-stimulus/response-sequences}

1. Stimulus: An administrator selects the student enrollment option. Response: The system displays registered students and available classes.  
2. Stimulus: The administrator selects a student and assigns a subject class. Response: The system validates the enrollment and updates the student’s class records.  
3. Stimulus: A student logs into the platform. Response: The system displays the subjects and classes in which the student is enrolled.  
4. Stimulus: An administrator modifies a student’s enrollment. Response: The system updates the student’s access while preserving historical academic records.

### **4.6.3 Functional Requirements** {#4.6.3-functional-requirements}

* REQ-31: The system shall allow authorized administrators to enroll students in subject classes.  
* REQ-32: The system shall associate each enrollment with a student, subject class, campus, and academic period.  
* REQ-33: The system shall prevent duplicate active enrollments in the same subject class.  
* REQ-34: The system shall display enrolled subject classes on the student’s dashboard.  
* REQ-35: The system shall allow authorized administrators to modify or deactivate student enrollments.  
* REQ-36: The system shall restrict students from accessing resources and assessments belonging to classes in which they are not enrolled.


### **4.7 System Feature 7 \- Educational Resource Upload and Sharing** {#4.7-system-feature-7---educational-resource-upload-and-sharing}

### **4.7.1 Description and Priority** {#4.7.1-description-and-priority}

This feature enables teachers to upload and share educational resources with students enrolled in their assigned subject classes.

Resources may include class notes, worksheets, past examination papers, study guides, PowerPoint presentations, PDF documents, and links to educational videos or websites.

These resources will support revision, examination preparation, and reinforcement of topics already taught during face-to-face classroom sessions. No actual teaching will take place through the platform.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 9 | 6 | 5 |

### **4.7.2 Stimulus/Response Sequences** {#4.7.2-stimulus/response-sequences}

1. Stimulus: A teacher opens an assigned subject class and selects the upload resource option. Response: The system displays a form to select a file and enter its details.  
2. Stimulus: The teacher uploads a resource and submits the form. Response: The system validates the file, stores it, and associates it with the selected subject class.  
3. Stimulus: A student opens the resources section for an enrolled class. Response: The system displays the available published resources.  
4. Stimulus: A student selects a resource to view or download. Response: The system verifies the student’s access and provides the requested file.

5\. Stimulus: A teacher removes or replaces an outdated resource. Response: The system updates the resource listing and displays the current version.

### **4.7.3 Functional Requirements** {#4.7.3-functional-requirements}

* REQ-37: The system shall allow authorized teachers to upload educational resources for their assigned subject classes.  
* REQ-38: The system shall support PDF, DOCX, PPTX, JPG, and PNG files, subject to file validation and security controls.  
* REQ-39: The system shall allow teachers to add titles, descriptions, and subject associations to uploaded resources.  
* REQ-40: The system shall allow teachers to publish, update, replace, and remove resources.  
* REQ-41: The system shall allow enrolled students to view and download published resources.  
* REQ-42: The system shall reject unsupported files and uploads exceeding the configured 50 MB limit.  
* REQ-43: The system shall allow teachers to share external educational links, including YouTube resources, without requiring built-in video streaming or online teaching functionality.

### **4.8 System Feature 8 \- Educational Resource Organization** {#4.8-system-feature-8---educational-resource-organization}

### **4.8.1 Description and Priority** {#4.8.1-description-and-priority}

This feature allows teachers to organize uploaded educational resources according to subject, topic, category, or academic week.

It is intended to make learning materials easier for students to locate and access outside the classroom. Teachers may categorize materials as class notes, revision exercises, worksheets, study guides, or past examination papers.

The feature will not include virtual lessons, self-paced teaching modules, or instructional delivery.

Priority: Medium

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 8 | 6 | 5 | 4 |

### **4.8.2 Stimulus/Response Sequences** {#4.8.2-stimulus/response-sequences}

1. Stimulus: A teacher selects the option to create a resource category. Response: The system displays a form requesting the category name and description.  
2. Stimulus: The teacher creates a category and assigns resources to it. Response: The system saves the category and organizes the selected resources accordingly.  
3. Stimulus: A student opens the resource section of an enrolled class. Response: The system displays resources grouped by their assigned categories.  
4. Stimulus: The teacher changes the category assigned to a resource. Response: The system updates the resource’s location within the class resource listing.

### **4.8.3 Functional Requirements** {#4.8.3-functional-requirements}

* REQ-44: The system shall allow teachers to organize educational resources by subject, topic, category, or academic week.  
* REQ-45: The system shall allow teachers to create, rename, and remove resource categories.  
* REQ-46: The system shall allow teachers to assign uploaded resources to designated categories.  
* REQ-47: The system shall display organized resources to students enrolled in the associated subject classes.  
* REQ-48: The system shall allow students to search or filter available resources by title, subject, or category.  
* REQ-49: The system shall allow teachers to change resource categories without requiring the original files to be uploaded again.

### **4.9 System Feature 9 \- Online Test and Assessment Creation** {#4.9-system-feature-9---online-test-and-assessment-creation}

### **4.9.1 Description and Priority** {#4.9.1-description-and-priority}

This feature allows teachers to create online tests, quizzes, and assessments for students enrolled in their assigned subject classes.

Teachers will be able to enter questions, assign marks, specify time limits, and establish availability dates. The assessments will be used to evaluate students’ understanding of topics taught during face-to-face classroom sessions.

The system will support multiple-choice, true/false, and short-answer questions. Assessments will supplement the academy’s existing evaluation methods rather than replace classroom teaching.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 9 | 7 | 7 |

### **4.9.2 Stimulus/Response Sequences** {#4.9.2-stimulus/response-sequences}

1\. Stimulus: A teacher selects the option to create a test. Response: The system displays a test creation form.

2\. Stimulus: The teacher enters the test title, instructions, questions, marks, and time limit. Response: The system validates the information and saves the test as a draft.

3\. Stimulus: The teacher selects the test availability dates and publishes the test. Response: The system records the schedule and makes the test accessible during the specified period.

4\. Stimulus: A student opens the assessment section. Response: The system displays tests assigned to the student’s enrolled classes, including their availability status.

5\. Stimulus: A teacher edits an unpublished test. Response: The system saves the modifications and updates the draft.

### **4.9.3 Functional Requirements** {#4.9.3-functional-requirements}

* REQ-50: The system shall allow teachers to create tests and assessments for their assigned subject classes.  
* REQ-51: The system shall support multiple-choice, true/false, and short-answer questions.  
* REQ-52: The system shall allow teachers to assign marks to individual questions.  
* REQ-53: The system shall allow teachers to specify test titles, instructions, time limits, and availability dates.  
* REQ-54: The system shall allow teachers to save tests as drafts before publication.  
* REQ-55: The system shall allow teachers to publish and close tests according to configured availability periods.  
* REQ-56: The system shall prevent students from starting tests outside their permitted availability periods unless an authorized exception is granted.  
* REQ-57: The system shall preserve the question and marking information associated with existing student attempts when a published test is subsequently modified.

### **4.10 System Feature 10 \- Online Test Completion and Submission** {#4.10-system-feature-10---online-test-completion-and-submission}

### **4.10.1 Description and Priority** {#4.10.1-description-and-priority}

This feature enables students to complete online tests and assessments assigned by their teachers.

Students will access available assessments, answer questions, and submit their responses electronically. The system will record attempts, submission times, and completion statuses.

Online tests will be used for assessment and academic monitoring only, not for delivering lessons.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 9 | 7 | 7 |

### **4.10.2 Stimulus/Response Sequences** {#4.10.2-stimulus/response-sequences}

1. Stimulus: A student selects an available test. Response: The system verifies eligibility and displays the test instructions.  
2. Stimulus: The student begins the test. Response: The system records the start time and displays the assessment questions.  
3. Stimulus: The student enters answers and saves progress. Response: The system stores the responses and indicates that progress has been saved.  
4. Stimulus: The student selects the submit option. Response: The system requests confirmation and records the submitted attempt when confirmed.  
5. Stimulus: The permitted test duration expires. Response: The system closes the attempt and submits the latest successfully saved answers.  
6. Stimulus: A student attempts to submit the same test again when additional attempts are not permitted. Response: The system denies the additional submission and displays an appropriate message.

### **4.10.3 Functional Requirements** {#4.10.3-functional-requirements}

* REQ-58: The system shall allow eligible enrolled students to complete assigned online assessments.  
* REQ-59: The system shall record each assessment attempt’s student identifier, test identifier, start time, and submission time.  
* REQ-60: The system shall display a countdown timer for timed assessments.  
* REQ-61: The system shall allow students to save their answers during an active assessment.  
* REQ-62: The system shall allow students to review saved answers before submitting a test.  
* REQ-63: The system shall require confirmation before accepting a manual final submission.  
* REQ-64: The system shall automatically close timed tests when their permitted duration expires and preserve the latest successfully saved responses.  
* REQ-65: The system shall prevent unauthorized modification of submitted answers.  
* REQ-66: The system shall enforce the number of attempts permitted by the teacher’s assessment settings.  
* REQ-67: The system shall display confirmation when a test is successfully submitted and identify submissions that failed.

### **4.11 System Feature 11 \- Assignment Distribution and Submission** {#4.11-system-feature-11---assignment-distribution-and-submission}

### **4.11.1 Description and Priority** {#4.11.1-description-and-priority}

This feature allows teachers to distribute assignments and practice exercises electronically and receive completed student work through the platform.

Teachers will be able to upload assignment instructions, specify submission deadlines, and review submitted documents. Students will complete the assigned work independently or according to instructions given during face-to-face classroom sessions.

The platform will serve as a distribution and collection tool rather than an online teaching environment.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 8 | 8 | 6 | 5 |

### **4.11.2 Stimulus/Response Sequences** {#4.11.2-stimulus/response-sequences}

1. Stimulus: A teacher selects the option to create an assignment. Response: The system displays a form requesting the assignment details, instructions, and deadline.  
2. Stimulus: The teacher publishes the assignment. Response: The system makes the assignment available to the enrolled students.  
3. Stimulus: A student selects an assignment and uploads completed work. Response: The system validates the file and records the student’s submission.  
4. Stimulus: A teacher opens the assignment submission section. Response: The system displays the submitted work and identifies students who have not submitted.  
5. Stimulus: A submission is made after the deadline while late submissions are permitted. Response: The system accepts the submission and marks it as late.

### **4.11.3 Functional Requirements** {#4.11.3-functional-requirements}

* REQ-68: The system shall allow teachers to create assignments for their assigned subject classes.  
* REQ-69: The system shall allow teachers to specify assignment instructions, deadlines, and maximum marks.  
* REQ-70: The system shall allow enrolled students to access and download published assignment instructions.  
* REQ-71: The system shall allow students to upload supported files as completed assignment submissions.  
* REQ-72: The system shall record the submission date, time, student identifier, and assignment identifier.  
* REQ-73: The system shall display assignment submission statuses, including submitted, missing, and late.  
* REQ-74: The system shall allow teachers to view and download student submissions from their assigned classes.  
* REQ-75: The system shall allow teachers to configure whether late submissions and resubmissions are permitted.  
* REQ-76: The system shall prevent students from accessing other students’ private assignment submissions.

### **4.12 System Feature 12 \- Automated Assessment Grading** {#4.12-system-feature-12---automated-assessment-grading}

### **4.12.1 Description and Priority** {#4.12.1-description-and-priority}

This feature enables the system to automatically grade objective assessment questions using answer keys provided by teachers.

Multiple-choice and true/false questions will be graded automatically, while questions requiring interpretation or subjective judgment will be marked manually by teachers.

Automated grading will reduce the time required to process test results and support consistent assessment scoring across the academy.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 8 | 6 | 6 |

### **4.12.2 Stimulus/Response Sequences** {#4.12.2-stimulus/response-sequences}

1. Stimulus: A student submits a test containing automatically graded questions. Response: The system retrieves the approved answer key associated with the test.  
2. Stimulus: The system processes the student’s responses. Response: The system compares the responses with the answer key and awards the corresponding marks.  
3.  Stimulus: The test contains short-answer questions requiring teacher judgment. Response: The system identifies those responses as awaiting manual grading.  
4.  Stimulus: A teacher opens the test grading summary. Response: The system displays automatically calculated marks and outstanding manual grading tasks.  
5.  Stimulus: A teacher approves the completed results. Response: The system records the approved marks and makes them available for publication.

### **4.12.3 Functional Requirements** {#4.12.3-functional-requirements}

* REQ-77: The system shall automatically grade supported multiple-choice and true/false questions using teacher-defined answer keys.  
* REQ-78: The system shall calculate the total automatically awarded marks for each submitted assessment.  
* REQ-79: The system shall record the marks awarded for each automatically graded question.  
* REQ-80: The system shall identify questions requiring manual grading and exclude their ungraded marks from finalized scores until grading is completed.  
* REQ-81: The system shall allow authorized teachers to review automatically graded results before publication.  
* REQ-82: The system shall prevent students from accessing protected answer keys before the teacher-authorized release conditions are met.  
* REQ-83: The system shall allow authorized teachers to correct automatically awarded marks and record such changes in the audit history.

### **4.13 System Feature 13 \- Manual Grading and Feedback** {#4.13-system-feature-13---manual-grading-and-feedback}

### **4.13.1 Description and Priority** {#4.13.1-description-and-priority}

This feature allows teachers to manually grade assignments and assessment responses that cannot be evaluated automatically.

Teachers will be able to review submitted work, assign marks, provide written feedback, and release results to students.

The purpose of the feedback is to inform students about their assessment performance and identify areas for improvement. Any additional explanations or teaching will continue during face-to-face classes.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 9 | 6 | 5 |

### **4.13.2 Stimulus/Response Sequences** {#4.13.2-stimulus/response-sequences}

1.  Stimulus: A teacher selects a submitted assessment or assignment requiring manual grading. Response: The system displays the student’s responses or uploaded work.  
2.  Stimulus: The teacher enters marks and written feedback. Response: The system validates the marks and saves the grading information.  
3.  Stimulus: The teacher saves the grading work as a draft. Response: The system stores the information without releasing it to students.  
4.  Stimulus: The teacher publishes the completed result. Response: The system makes the approved marks and feedback available to the relevant student.  
5.  Stimulus: A student views the published assessment result. Response: The system displays the student’s marks and teacher feedback.

### **4.13.3 Functional Requirements** {#4.13.3-functional-requirements}

* REQ-84: The system shall allow authorized teachers to manually grade submitted assessments and assignments.  
* REQ-85: The system shall allow teachers to enter numeric marks for questions or assignments.  
* REQ-86: The system shall allow teachers to provide written feedback on student performance.  
* REQ-87: The system shall validate marks to ensure they fall within the permitted scoring range.  
* REQ-88: The system shall allow teachers to save incomplete grading work as drafts.  
* REQ-89: The system shall allow teachers to publish completed grading results.  
* REQ-90: The system shall restrict students and parents/guardians from viewing unpublished grading information.  
* REQ-91: The system shall record the identity of the teacher responsible for grading and any subsequent grade modifications.

### **4.14 System Feature 14 \- Student Gradebook Management** {#4.14-system-feature-14---student-gradebook-management}

### **4.14.1 Description and Priority** {#4.14.1-description-and-priority}

This feature provides teachers with a centralized digital gradebook for recording and managing assessment results.

The gradebook will store marks obtained from online tests, submitted assignments, and other assessments entered by authorized teachers. This will reduce reliance on separate manual recordkeeping systems and improve the organization of academic information across the four campuses.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 9 | 6 | 6 |

### **4.14.2 Stimulus/Response Sequences** {#4.14.2-stimulus/response-sequences}

1.  Stimulus: A teacher selects the gradebook for an assigned subject class. Response: The system displays the class’s student list and recorded assessment results.  
2.  Stimulus: The teacher selects a student’s academic record. Response: The system displays the student’s assessment marks and grading statuses.  
3.  Stimulus: The teacher enters or modifies an authorized grade. Response: The system validates the information, saves the grade, and records the change.  
4. Stimulus: An administrator requests authorized gradebook information. Response: The system retrieves the relevant records and displays them.  
5. Stimulus: A teacher selects an academic period for review. Response: The system filters the gradebook to display results associated with the selected period.

### **4.14.3 Functional Requirements** {#4.14.3-functional-requirements}

* REQ-92: The system shall maintain a digital gradebook for each subject class.  
* REQ-93: The system shall associate each grade with a student, subject class, assessment, and academic period.  
* REQ-94: The system shall allow teachers to record marks obtained from online and authorized manually entered assessments.  
* REQ-95: The system shall automatically calculate percentage scores using recorded marks and applicable maximum marks.  
* REQ-96: The system shall allow teachers to view and update grade records for their assigned classes.  
* REQ-97: The system shall maintain a record of grade modifications, including the previous value, revised value, responsible user, and timestamp.  
* REQ-98: The system shall prevent unauthorized users from modifying student grades.  
* REQ-99: The system shall distinguish between missing, ungraded, and completed assessments rather than automatically treating all missing grades as zero.

### **4.15 System Feature 15 \- Academic Report Generation** {#4.15-system-feature-15---academic-report-generation}

### **4.15.1 Description and Priority** {#4.15.1-description-and-priority}

This feature enables authorized teachers and administrators to generate academic performance reports using assessment results stored in the platform.

Reports may include student names, subjects, individual assessment scores, percentage results, and performance summaries. The reports will assist with academic monitoring and communication of student achievement.

Reports generated through the platform will reflect assessment information entered or approved by authorized personnel and will not independently determine academic promotion or certification.

Priority: Medium

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 8 | 7 | 6 | 5 |

### **4.15.2 Stimulus/Response Sequences** {#4.15.2-stimulus/response-sequences}

1. Stimulus: A teacher or administrator selects the report generation option. Response: The system displays the available report types and filtering options.  
2. Stimulus: The user selects a student, class, subject, or academic period. Response: The system retrieves the corresponding authorized assessment results.  
3. Stimulus: The user selects the generate report option. Response: The system calculates the relevant summaries and displays the generated report.  
4. Stimulus: The user selects the download option. Response: The system generates a downloadable PDF report.  
5. Stimulus: The selected report contains incomplete grading records. Response: The system identifies the incomplete records and indicates that the report may not represent finalized performance.

### **4.15.3 Functional Requirements** {#4.15.3-functional-requirements}

* REQ-100: The system shall allow authorized teachers and administrators to generate student academic performance reports.  
* REQ-101: The system shall retrieve assessment results from the digital gradebook for report generation.  
* REQ-102: The system shall allow reports to be filtered by student, subject class, campus, and academic period, subject to access permissions.  
* REQ-103: The system shall calculate percentage scores and assessment summaries from valid recorded marks.  
* REQ-104: The system shall allow authorized users to preview generated reports before downloading them.  
* REQ-105: The system shall support downloading academic performance reports in PDF format.  
* REQ-106: The system shall identify incomplete or unpublished assessment results and prevent them from being represented as finalized grades.  
* REQ-107: The system shall restrict access to individual student reports to authorized teachers, administrators, the relevant student, and verified parents/guardians where publication has been approved.

### **4.16 System Feature 16 \- Parent/Guardian Academic Monitoring Portal** {#4.16-system-feature-16---parent/guardian-academic-monitoring-portal}

### **4.16.1 Description and Priority** {#4.16.1-description-and-priority}

This feature provides parents and guardians with a dedicated portal for monitoring the academic performance of their children.

Once their identities and relationships to registered students have been verified by an authorized administrator, parents/guardians will be able to view published assessment results, academic performance summaries, and relevant announcements.

The portal will support parental involvement by providing convenient access to academic information without requiring parents to visit the academy to obtain routine assessment results.

Priority: Medium

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 8 | 7 | 6 | 6 |

### **4.16.2 Stimulus/Response Sequences** {#4.16.2-stimulus/response-sequences}

1. Stimulus: A registered parent/guardian logs into the platform. Response: The system authenticates the user and displays the parent dashboard.  
2. Stimulus: The parent selects a linked student’s profile. Response: The system verifies the relationship and displays the student’s approved academic information.  
3. Stimulus: The parent selects the student’s assessment results. Response: The system displays published marks, feedback, and relevant performance summaries.  
4. Stimulus: A parent attempts to access a student who is not linked to their account. Response: The system denies access to that student’s information.  
5. Stimulus: An administrator verifies and approves a parent-student relationship. Response: The system records the relationship and enables the parent’s authorized access.

### **4.16.3 Functional Requirements** {#4.16.3-functional-requirements}

* REQ-108: The system shall provide a dedicated dashboard for registered parents/guardians.  
* REQ-109: The system shall require administrator verification before linking a parent/guardian account to a student profile.  
* REQ-110: The system shall allow parents/guardians to view published assessment results belonging to their verified linked children.  
* REQ-111: The system shall allow parents/guardians to view approved academic performance summaries.  
* REQ-112: The system shall allow authorized parents/guardians to view teacher feedback associated with published assessment results.  
* REQ-113: The system shall prevent parents/guardians from accessing academic records belonging to unrelated students.  
* REQ-114: The system shall allow authorized administrators to create, update, and revoke parent-student account links.

### **4.17 System Feature 17 \- Announcements and Notifications** {#4.17-system-feature-17---announcements-and-notifications}

### **4.17.1 Description and Priority** {#4.17.1-description-and-priority}

This feature enables teachers and administrators to publish announcements and academic updates to relevant users.

Announcements may include test schedules, assignment deadlines, newly uploaded resources, examination reminders, campus notices, and changes to assessment arrangements.

The feature is intended to facilitate academic communication and administrative coordination. It will not provide live instruction, virtual teaching sessions, or an instructional chatroom.

Priority: Medium

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 8 | 7 | 5 | 4 |

### **4.17.2 Stimulus/Response Sequences** {#4.17.2-stimulus/response-sequences}

1. Stimulus: A teacher selects the option to create an announcement. Response: The system displays an announcement form requesting a title, message, and target class.  
2. Stimulus: The teacher enters the announcement and publishes it. Response: The system saves the announcement and makes it available to the selected class.  
3. Stimulus: An administrator publishes an institutional announcement. Response: The system distributes the announcement to the selected campuses or authorized user groups.  
4. Stimulus: A student logs into the platform. Response: The system displays relevant announcements and identifies unread notices.  
5. Stimulus: A teacher updates or removes an announcement. Response: The system updates the notice and its visibility to the intended audience.

### **4.17.3 Functional Requirements** {#4.17.3-functional-requirements}

* REQ-115: The system shall allow authorized teachers and administrators to create and publish announcements.  
* REQ-116: The system shall allow teachers to direct announcements to students enrolled in their assigned classes.  
* REQ-117: The system shall allow authorized administrators to publish announcements to selected campuses or user groups.  
* REQ-118: The system shall display relevant announcements on users’ dashboards.  
* REQ-119: The system shall record the announcement title, content, author, publication date, and intended audience.  
* REQ-120: The system shall allow announcement authors or authorized administrators to edit, archive, or remove published notices.  
* REQ-121: The system shall display in-platform notifications for newly published resources, approaching assessment deadlines, and released results when applicable.  
* REQ-122: The system shall allow users to identify unread and previously viewed announcements.

### **4.18 System Feature 18 \- Student Assessment Participation and Activity Tracking** {#4.18-system-feature-18---student-assessment-participation-and-activity-tracking}

### **4.18.1 Description and Priority** {#4.18.1-description-and-priority}

This feature allows teachers and authorized administrators to monitor student participation in academic activities conducted through the platform.

The system will record relevant activities such as resource access, test attempts, assignment submissions, and assessment completion.

Teachers will be able to identify students who have not attempted scheduled tests, submitted assignments, or accessed shared educational resources.

The feature will support academic monitoring but will not be used to evaluate attendance at face-to-face classroom sessions. Platform activity will not automatically be treated as evidence of student understanding or learning achievement.

Priority: Medium

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 8 | 7 | 6 | 6 |

### **4.18.2 Stimulus/Response Sequences** {#4.18.2-stimulus/response-sequences}

1. Stimulus: A student accesses a shared educational resource. Response: The system records the resource access event and its timestamp.  
2. Stimulus: A student begins or submits an online assessment. Response: The system updates the student’s assessment participation record.  
3. Stimulus: A teacher opens the participation monitoring section. Response: The system displays activity records for students enrolled in the teacher’s assigned classes.  
4. Stimulus: A teacher filters participation information by assessment or student. Response: The system displays the relevant activity and submission statuses.  
5. Stimulus: An administrator requests an authorized class participation overview. Response: The system displays aggregated participation information for the selected class or campus.  
   

### **4.18.3 Functional Requirements** {#4.18.3-functional-requirements}

* REQ-123: The system shall record relevant student activity events, including resource access, test attempts, and assignment submissions.  
* REQ-124: The system shall associate recorded activities with the relevant student, class, activity type, and timestamp.  
* REQ-125: The system shall allow teachers to view assessment participation records for their assigned classes.  
* REQ-126: The system shall identify students who have completed, attempted, or not attempted assigned online assessments.  
* REQ-127: The system shall allow teachers to filter participation information by student, class, assessment, and academic period.  
* REQ-128: The system shall provide summary counts of completed, pending, and missing assessment submissions.  
* REQ-129: The system shall restrict access to identifiable student activity records according to authorized user roles.  
* REQ-130: The system shall label activity measurements as platform usage or assessment participation and shall not automatically interpret resource access as proof of learning or classroom attendance.

### **4.19 System Feature 19 \- Role-Specific Dashboards and Performance Summaries** {#4.19-system-feature-19---role-specific-dashboards-and-performance-summaries}

### **4.19.1 Description and Priority** {#4.19.1-description-and-priority}

This feature provides personalized dashboards displaying information relevant to each user’s role.

The student dashboard will display enrolled subjects, available resources, upcoming assessments, and published grades. The teacher dashboard will display assigned classes, uploaded resources, assessment statuses, and grading tasks.

The parent dashboard will provide access to approved information concerning linked students, while the administrator dashboard will display institutional information across authorized campuses.

The dashboards will allow users to locate important information without navigating through multiple unrelated sections.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 8 | 6 | 5 |

### **4.19.2 Stimulus/Response Sequences** {#4.19.2-stimulus/response-sequences}

1. Stimulus: A student successfully logs into the platform. Response: The system displays the student’s enrolled subjects, available resources, upcoming assessments, and published results.  
2. Stimulus: A teacher successfully logs into the platform. Response: The system displays assigned classes, assessment information, pending grading tasks, and recent resource activity.  
3. Stimulus: A parent/guardian accesses the dashboard. Response: The system displays linked student profiles and available academic performance summaries.  
4. Stimulus: An administrator accesses the dashboard. Response: The system displays an overview of authorized users, campuses, classes, and assessment activity.  
5. Stimulus: A user selects a dashboard summary item. Response: The system opens the corresponding authorized information page.

### **4.19.3 Functional Requirements** {#4.19.3-functional-requirements}

* REQ-131: The system shall provide separate dashboard views for administrators, teachers, students, and parents/guardians.  
* REQ-132: The system shall display enrolled subjects, available educational resources, upcoming assessments, and published results on the student dashboard.  
* REQ-133: The system shall display assigned classes, published resources, assessment statuses, and pending grading tasks on the teacher dashboard.  
* REQ-134: The system shall display approved academic performance information for linked students on the parent/guardian dashboard.  
* REQ-135: The system shall display authorized user, campus, class, and assessment activity summaries on the administrator dashboard.  
* REQ-136: The system shall calculate summary information using records stored in the platform database.  
* REQ-137: The system shall allow users to navigate from dashboard summaries to their corresponding authorized system features.  
* REQ-138: The system shall restrict dashboard information according to the user’s assigned role, campus permissions, and authorized student relationships.

### **4.20 System Feature 20 \- System Administration, Configuration, and Audit Logging** {#4.20-system-feature-20---system-administration,-configuration,-and-audit-logging}

### **4.20.1 Description and Priority** {#4.20.1-description-and-priority}

This feature provides authorized administrators with the tools necessary to oversee and maintain the platform’s operation across Camille’s Academy’s four campuses.

Administrators will be able to manage institutional settings, monitor user accounts, review system activity, and examine records of important actions performed within the platform.

The system will maintain audit logs for activities such as user account modifications, changes to permissions, grade updates, and authentication events.

These functions will help maintain accountability, protect academic records, and support the secure operation of the platform.

Priority: High

| Benefit | Penalty | Cost | Risk |
| ----- | ----- | ----- | ----- |
| 9 | 9 | 7 | 7 |

### **4.20.2 Stimulus/Response Sequences** {#4.20.2-stimulus/response-sequences}

1. Stimulus: An authorized administrator opens the system administration section. Response: The system verifies the user’s administrative permissions and displays available management options.  
2. Stimulus: The administrator modifies an institutional setting. Response: The system validates the requested change, saves the configuration, and records the action.  
3. Stimulus: An administrator requests the system audit log. Response: The system displays authorized activity records, including timestamps, users, and event descriptions.  
4. Stimulus: An administrator filters audit logs by date, user, or activity type. Response: The system retrieves and displays the matching records.  
5. Stimulus: An administrator attempts to perform an action outside their assigned authority. Response: The system denies the request and records the unauthorized attempt where applicable.  
6. Stimulus: An authorized administrator deactivates an account or updates user permissions. Response: The system applies the change, preserves existing academic records, and records the administrative action.

### **4.20.3 Functional Requirements** {#4.20.3-functional-requirements}

* REQ-139: The system shall provide an administrative interface accessible only to authorized personnel.  
* REQ-140: The system shall allow authorized administrators to manage supported institutional configuration settings.  
* REQ-141: The system shall maintain audit logs for user authentication events, account modifications, role changes, and grade modifications.  
* REQ-142: The system shall record the responsible user identifier, activity type, timestamp, and affected record identifier for applicable audit events.  
* REQ-143: The system shall allow authorized administrators to search and filter audit logs by date, user, and activity type.  
* REQ-144: The system shall protect audit log records from modification or deletion by unauthorized users.  
* REQ-145: The system shall allow authorized administrators to review account statuses and deactivate accounts when required.  
* REQ-146: The system shall preserve relevant historical academic records and audit information when accounts are deactivated.  
* REQ-147: The system shall enforce administrative permissions on the server for all restricted configuration and management operations.  
* REQ-148: The system shall allow authorized administrators to view system activity summaries for institutional monitoring.

**5.1 Performance Requirements**

* The platform shall process standard web requests and API responses within 3 seconds under normal network conditions.  
* The platform shall support simultaneous user access across all four faculties (Soesdyke, Diamond, Crane, Lusignan) without noticeable performance degradation.  
* File uploads up to 50MB shall complete within 15 seconds on standard broadband connections.  
* Database indexing and query structures will be optimized so that student’s grade and report card generation shall be executed within 2 seconds.  
* [Node.js](http://Node.js) backend environment shall be made to scale connection pooling to handle peak assessment submissions without server timeouts 

### **5.2 Safety Requirements** {#5.2-safety-requirements}

* System shall perform daily automated database backups to prevent data loss in case of an accident and shall also support system recovery   
* In the event whereby the servers fail unexpected, the system is built to shut down without losing or corrupting records   
* In the instance where multi-step database transactions, such as grade submissions that are connected to a specific user, it shall use ACID-compliant operations to prevent data wipes   
* Testing of prototypes shall be done in an environment that’s strictly isolated from any real records from the institution, and shall only be done using mock data to ensure operations are safe during evaluations.

### **5.3 Security Requirements** {#5.3-security-requirements}

* The platform shall enforce strict HTTPS encryption for all client-to-server traffic, which will be used to block unencrypted HTTP transmissions.  
* All user passwords must be hashed using a robust cryptographic algorithm before being saved to the database.  
* The application backend shall enforce a strict role-based access control on every API endpoint to prevent unauthorized privilege escalation.  
* Audit logs shall record all administrative changes, user authentications and grade modifications by timestamped entries 

### **5.4 Software Quality Attributes** {#5.4-software-quality-attributes}

* The user interface shall have a clean layout feature and consistent navigation controls, designed so that persons on the non-technical side and young students would require little to no training  
* The codebase shall follow modular software design principles which enable institutional IT staff to manage and configure without having to modify the code  
* The system shall handle unexpected user input errors gracefully, providing clear, actionable error prompts without crashing or displaying raw database stack traces.   
* The platform prototype shall achieve a minimum of 99% uptime during formal evaluation and testing phases. 

### **5.5 Business Rules** {#5.5-business-rules}

* Teachers may only input, update and publish grades or course aids for students enrolled in their assigned subject class or faculty   
* Parents must be verified to a registered student profile by an authorized administrator before gaining access to the portal   
* Administrative accounts and system configuration settings shall be strictly restricted to authorized IT personnel   
* User accounts for graduating students or departing staff must be deactivated by administrators rather than permanently deleted to preserve historical audit logs. 

## 

## **6\. Other Requirements** {#6.-other-requirements}

## **6.1 Regulatory and Compliance Requirements** {#6.1-regulatory-and-compliance-requirements}

* **National Data Protection Law Compliance**: The system design and data handling procedures shall comply with the **Guyana Data Protection Act (2023)** regarding electronic records and privacy.  
* **Institutional Language Standard**: The platform user interface, error messages, and technical documentation shall operate exclusively in **English**, matching Camille's Academy's official instructional language.  
* **Educational Ethics Guidelines**: All digital assessment administration and grading protocols must adhere to the internal academic codes and conduct policies set forth by Camille's Academy Inc.  
    
    
    
    
    
    
    
  


### **6.2 Prototype vs. Production Cost Analysis** {#6.2-prototype-vs.-production-cost-analysis}

Given that the project focuses on delivering a functional prototype, costs are minimized using free/educational cloud hosting resources.

| Item | Estimated Cost (GYD) |
| :---- | :---- |
| Domain Name registration (Optional) | GYD \$3,000 to \$6,000 annually |
| Cloud Hosting / Deployment (Vercel / Render free tiers) | GYD \$0 to \$10,000 monthly |
| Database & File Storage (MongoDB Atlas / Cloudinary hobby tier) | GYD \$0 to \$5,000 monthly |
| Development Tools & Services | GYD \$0 to \$5,000 |
| **Total Estimated Prototype Cost** | **GYD \$0 to \$26,000** *(excluding optional recurring services)* |

#### 

#### 

#### 

#### 

#### 

#### 

#### 

#### **Full System Production Budget (Future Implementation)** {#full-system-production-budget-(future-implementation)}

If Camille's Academy transitions the prototype into a full production system across all four campuses, enterprise deployment estimates apply:

| Item | Estimated Cost (GYD) |
| :---- | :---- |
| Full System Production Development | GYD \$2,000,000 |
| Production Cloud Hosting, Database, & Storage Infrastructure | Based on user volume & storage usage |
| Custom Domain, SSL, & Security Services | Based on selected vendor |
| Monthly System Maintenance & Technical Support | GYD \$100,000 / month |
| **Estimated Initial Production Development Cost** | **Approximately GYD \$2,000,000** *(excluding monthly services)* |

## **Appendix A: Glossary** {#appendix-a:-glossary}

**Abbreviations**

| Term / Abbreviation | Definition / Description |
| :---- | :---- |
| SRS | Software Requirements Specification \- A document describing what the system must do and how it should operate. |
| E-Learning | Teaching and learning conducted using digital devices and online platforms. |
| Prototype | An early working version of the system developed to demonstrate and test its main features. |
| LMS | Learning Management System \- Software used to manage courses, learning materials, assessments and student progress. |
| GUI | Graphical User Interface \- The screens, menus, buttons and other visual elements users interact with. |
| User Dashboard | The main screen displaying information and features relevant to a user's role. |
| RBAC | Role-Based Access Control \- A security method that limits system access based on assigned user roles. |
| Authentication | The process of verifying a user's identity, usually through a username and password. |
| Authorisation | The process of determining what information and functions a user is permitted to access. |
| Administrator | A user responsible for managing accounts, courses, campuses and system activities. |
| Parent/Guardian Access | A feature allowing authorised parents or guardians to view relevant academic information about their child. |
| Course Management | The process of creating, organising and updating courses and learning resources. |
| Online Assessment | A test or assignment completed and submitted electronically through the platform. |
| Assessment Integrity | Measures used to encourage fairness and reduce opportunities for cheating during assessments. |
| Question Randomisation | A feature that changes the order of questions to reduce the chances of students receiving identical question sequences. |
| Gradebook | A digital record used to store and manage students' assessment scores and grades. |
| Feedback | Comments or guidance provided by teachers to help students understand their performance. |
| Database | An organised collection of information stored electronically for easy access and management. |
| Server | A computer or service that processes requests and provides information to users' devices. |
| HTTP | Hypertext Transfer Protocol \- A protocol used to transfer information between a web browser and a web server over the internet. |
| HTTPS | Hypertext Transfer Protocol Secure \- A protocol that protects information exchanged between web browsers and servers. |
| API  | Application Programming Interface \- A method that allows different software applications to communicate. |
| Web Browser | Software such as Google Chrome, Microsoft Edge or Firefox used to access websites and web applications. |
| Data Privacy | Protecting personal information from unauthorised access, use or sharing. |
| Audit Log | A record of important activities performed within the system, including user actions and changes. |
| Functional Requirements | Descriptions of the specific tasks and features the system must provide. |
| Nonfunctional Requirements | Requirements describing how well the system should operate, including security, speed, reliability and usability. |
| TBD | To Be Determined \- Indicates information or decisions that have not yet been finalised. |
| IEEE  | It is a professional organization that develops technical standards and publishes research in engineering, computing, and information technology. |

## 

## 

## 

## **Appendix B: Analysis Models** {#appendix-b:-analysis-models}

## **Appendix C: To Be Determined List** {#appendix-c:-to-be-determined-list}

**References**

Co-operative Republic of Guyana. (2023). Data Protection Act, 2023 (Act No. 18 of 2023). Parliament of Guyana. [https\://parliament.gov.gy/publications/acts-of-parliament/dataprotectionact18of2023⁠](https://parliament.gov.gy/publications/acts-of-parliament/dataprotectionact18of2023⁠) 

Co-operative Republic of Guyana. (2018). Cybercrime Act, 2018 (Act No. 16 of 2018). Parliament of Guyana. [https\://parliament.gov.gy/publications/acts-of-parliament/cyber-crime-act-2018⁠](https://parliament.gov.gy/publications/acts-of-parliament/cyber-crime-act-2018⁠) 

Co-operative Republic of Guyana. (2023). Electronic Communications and Transactions Act, 2023 (Act No. 12 of 2023). Parliament of Guyana. [https\://parliament.gov.gy/publications/acts-of-parliament/electroniccommunicationsandtransactionsact12of2023⁠](https://parliament.gov.gy/publications/acts-of-parliament/electroniccommunicationsandtransactionsact12of2023⁠)

Co-operative Republic of Guyana. (n.d.). Education Act (Cap. 39:01). Ministry of Education. [https\://education.gov.gy/web2/index.php/or/other-files/policy-documents/704-education-act-cap-3901⁠](https://education.gov.gy/web2/index.php/or/other-files/policy-documents/704-education-act-cap-3901⁠) 

[image1]: <data:image/png;base64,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>