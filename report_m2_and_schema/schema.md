The file starts with a series of DROP TABLE IF EXISTS statements (with FOREIGN\_KEY\_CHECKS temporarily off), For initilize files and delete all old caches, so it can be re-run any number of times without 'table already exists' errors.

## **Schema overview**

The schema has 20 tables in 5 groups by role.

| Group | Tables | Role |
| :---- | :---- | :---- |
| Accounts | user\_account, candidate, employer, administrator | Shared account and 3 user types |
| Companies and categories | company, job\_category | Hiring companies; hierarchical job categories |
| Candidates | cv, job\_alert, candidate\_desired\_location, candidate\_interest\_job\_category, candidate\_follow\_company, candidate\_save\_job\_posting | CVs, job alerts, interests and saved postings |
| Recruitment | recruitment\_need, declares\_recruitment\_need, recruitment\_campaign, job\_posting, work\_location, verification\_task | Needs, campaigns, job postings, employer verification |
| Applications | application, interview | Applications and interview schedules |

## **Primary keys and foreign keys**

There are 3 kinds of primary key.

> * **Auto-increment surrogate key** (INT UNSIGNED AUTO\_INCREMENT): user\_account, company, job\_category, recruitment\_need, recruitment\_campaign, job\_posting, application, interview.  
> * **Primary key that is also a foreign key** (child table of a parent table): candidate, employer, administrator (referencing user\_account.account\_id) and declares\_recruitment\_need (referencing recruitment\_need.need\_id).  
> * **Composite key** for weak entities and many-to-many relationships: cv (candidate\_id, cv\_no), job\_alert (candidate\_id, alert\_no), verification\_task (task\_type, employer\_id), work\_location (job\_posting\_id, province\_city, address) and the candidate junction tables.

The behavior when a parent row is deleted falls into 3 groups:

| Behavior | Foreign keys |
| :---- | :---- |
| RESTRICT | employer.company\_id; job\_posting → category, company, campaign; recruitment\_campaign → employer (creator, manager); declares\_recruitment\_need → employer, company; application → cv, job\_posting; interview.conducting\_employer\_id |
| CASCADE | candidate, employer, administrator → user\_account; declares\_recruitment\_need.need\_id; tables that depend on candidate (including the company and job\_category sides of the junction tables); verification\_task.employer\_id; work\_location and candidate\_save\_job\_posting → job\_posting; interview.application\_id |
| SET NULL | job\_category.parent\_category\_id; verification\_task.admin\_id; recruitment\_campaign.recruitment\_need\_id |

Two more points: application references cv through the composite foreign key (candidate\_id, cv\_no), and recruitment\_campaign.recruitment\_need\_id is UNIQUE, so each recruitment need has at most one campaign.

## **Data constraints**

| Table | Constraint | Meaning |
| :---- | :---- | :---- |
| user\_account | email\_address UNIQUE NOT NULL; registration\_method in email, Google, Facebook, LinkedIn; account\_status in unverified, active, locked; created\_date defaults to the current date | No duplicate emails, valid status values |
| administrator | administrative\_access\_level in reviewer, manager, super\_admin | Limits the access levels |
| candidate | expected\_salary \>= 0; receive\_suggestion defaults to TRUE, the other two flags default to FALSE | Expected salary is not negative |
| cv | file\_format in pdf, doc, docx; 0 \< file\_size\_bytes \<= 5242880 (5 MB) | Limits file format and size |
| job\_alert | notification\_frequency in daily, weekly; delivery\_channel in email, app, both | Frequency and delivery channel |
| verification\_task | task\_type in phone\_verification, company\_information, business\_registration, personal\_data\_agreement; task\_status in not\_completed, submitted, approved, rejected, default not\_completed | Verification type and status |
| recruitment\_campaign | campaign\_status in running, stopped | Campaign status |
| job\_posting | job\_status in open, closed; application\_count defaults to 0 | Posting status |
| application | application\_status in submitted, viewed, interviewing, accepted, rejected | Application status |
| interview | interview\_status in scheduled, completed, cancelled; interview\_mode in online, in\_person | Interview status and mode |

Required columns use NOT NULL; hashed\_password, min\_salary, max\_salary and contact\_detail allow NULL.

## **Semantic constraints**

This group uses CHECK to validate relationships between columns in the same row.

| Table | Condition | Business meaning |
| :---- | :---- | :---- |
| job\_posting | max\_salary \>= min\_salary | Valid salary range |
| job\_posting | min\_salary IS NULL OR min\_salary \>= 0 | Minimum salary is not negative |
| job\_posting | application\_deadline \>= posted\_date | The deadline is not before the posting date |
| recruitment\_need | number\_employee\_required \> 0; budget \>= 0 | Valid headcount and budget |
| recruitment\_need | expected\_completion\_date IS NULL OR expected\_completion\_date \>= declared\_date | Expected completion date is not before the declared date |
| verification\_task | reviewed\_at IS NULL OR reviewed\_at \>= submitted\_at | Reviewed after submission |
| interview | end\_time \> start\_time | The interview ends after it starts |
| job\_alert | consent\_confirmed \= FALSE OR consent\_confirmed\_at IS NOT NULL | Once consent is given, the consent time must be recorded |

A CHECK condition is rejected only when its result is FALSE. If min\_salary or max\_salary is NULL, max\_salary \>= min\_salary evaluates to NULL and the row is still accepted.  
CHECK cannot reference other tables, so cross-table rules are not part of this schema. For example, a job posting must use a specialisation-level category and its company must match the company of the campaign creator; both rules are checked in sp\_validate\_job\_posting.

## **Design decisions**

> * **Account specialization:** candidate, employer and administrator share their key with user\_account, so common data lives in one place in user\_account and role-specific data lives in the child tables; deleting an account deletes the role row too (CASCADE).  
> * **Weak entities use composite keys:** the sequence numbers cv\_no and alert\_no are numbered per candidate instead of using one global id.  
> * **Many-to-many relationships through junction tables:** following companies, interest in categories, saving postings, desired locations.  
> * **Recruitment history is protected with RESTRICT:** a company, campaign, job posting or CV that is referenced by an application cannot be deleted.  
> * **CASCADE for fully dependent data:** CVs, alerts, work locations and interview schedules follow their parent row.  
> * **SET NULL for optional relationships:** parent category, reviewing admin, the need linked to a campaign.  
> * **Hierarchical categories:** job\_category references itself through parent\_category\_id and has a category\_level.

## **Testing**

| \# | Action | Expected result |
| :---- | :---- | :---- |
| 1 | Insert 2 user\_account rows with the same email\_address | Error 1062 (duplicate entry) |
| 2 | Insert a user\_account with registration\_method \= 'Twitter' | Error 3819 (CHECK violated) |
| 3 | Insert a cv with file\_size\_bytes \= 6000000 | Error 3819 (chk\_cv\_size) |
| 4 | Insert a job\_posting with max\_salary \< min\_salary | Error 3819 (chk\_job\_posting\_salary) |
| 5 | Insert a job\_posting with application\_deadline \< posted\_date | Error 3819 (chk\_job\_posting\_deadline) |
| 6 | Insert an interview with end\_time \<= start\_time | Error 3819 (chk\_interview\_time) |
| 7 | Delete a company that has a job\_posting | Error 1451 (RESTRICT foreign key) |
| 8 | Delete the user\_account of a candidate with no applications | The candidate row and the candidate's cv rows are deleted too |

