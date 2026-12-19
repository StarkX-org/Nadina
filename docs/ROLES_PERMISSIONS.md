# Nadina user roles and permissions

**Review status:** Proposed MVP for team review. This is the repository copy of the [permissions deliverable in ClickUp](https://app.clickup.com/t/1500580000002362/1amrm0xu1wa).

Nadina has four user types. An IT company representative and a technical team representative both use the `publisher` account role. Their access is scoped to the organization they own. Students and administrators use the `student` and `admin` roles. The project team provisions publisher and administrator accounts. The proposed pilot has one representative per organization.

## Permission matrix

All actions require sign-in. A dash indicates an action the role cannot perform.

| Action | Student | Company representative | Team representative | Administrator |
| --- | --- | --- | --- | --- |
| Create or update a student profile | Own profile | — | — | — |
| Browse Discover and read visible posts as a student | After profile setup | — | — | — |
| Follow, unfollow and read the followed feed | After profile setup | — | — | — |
| Submit an organization for approval | — | Company | Technical team | — |
| Read an application and its decision | — | Own application | Own application | Review queue |
| Update an organization description | — | Owned, approved organization | Owned, approved organization | — |
| Publish a post, announcement, course, training item or event | — | Owned, approved organization | Owned, approved organization | — |
| Approve or reject an application | — | — | — | Allowed |
| Open a specific post for moderation | — | — | — | Allowed with or without a report |
| Hide a published post | — | — | — | Allowed |

## Organization approval

The representative supplies the organization type and name and can add a description. The application starts in `pending`. The representative can track its state. Students discover the organization once an administrator approves it, and the representative can then edit its description and publish. If the application is rejected, the representative sees the reason and can submit a new application. The rejected record retains the original decision.

## Access and moderation

- The API checks the publisher role, organization ownership, and approval status before allowing publication.
- The student feed shows visible posts from approved organizations the student follows. Organization and post detail views show visible content from approved organizations.
- An administrator can open a specific post in the admin panel for moderation with or without a report. Hiding the post removes it from every student view. Record the responsible administrator and timestamp for approval, rejection, and hiding. The moderation preview still needs a route in the [API contract](API_CONTRACT.md).
- The team still needs to decide on publication editing or deletion, account deactivation or suspension, organization reinstatement, admin announcements, follower lists, role management, additional application fields, and a full audit log interface.

Before store submission, confirm the applicable reporting, blocking, moderation, and account deletion requirements for the intended release.
