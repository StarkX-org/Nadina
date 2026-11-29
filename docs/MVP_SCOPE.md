# Nadina MVP scope and user flows

**Review status:** Proposed for approval. Based on the project vision in ClickUp.

See the [permission matrix](ROLES_PERMISSIONS.md) for the rules that apply to each role and action.

University students need one place to find IT companies, university technical teams, and their announcements and opportunities. The first release lets students follow these organizations and read their updates. It gives approved companies and teams a way to publish and gives administrators control over organization approval and content visibility.

## Roles and permissions

| Role | First release |
| --- | --- |
| Student | Sign in, create and edit a student profile, discover approved organizations, follow and unfollow, and read organization posts and the followed feed. Student accounts cannot publish. |
| IT company representative | Sign in with a provisioned publisher account, submit a company profile for approval, edit its description, and publish for approved companies they own. |
| Technical team representative | Use the same approved-publisher flow for a technical team. |
| Administrator | Review pending organizations, approve or reject applications, and hide published items. Admin accounts are provisioned separately. |

## Core flows

1. **Student onboarding.** Sign in, fill in display name and university, and open Discover. Keep form input after validation failures. A sign-in failure allows retry without exposing account details.
2. **Discover and follow.** Search or browse approved companies and teams, view an organization and its posts, then follow or unfollow it. Show a Discover action when the followed feed is empty and allow retry if a follow fails.
3. **Read the feed.** Show visible items from followed, approved organizations in reverse publication order. Support posts, announcements, courses, training opportunities and events as categories of one content item. Opportunity details can include an HTTPS link to the organizer. Show a useful empty state and keep pagination position during retry.
4. **Organization onboarding and publishing.** A provisioned representative submits a company or team profile, sees its review status, and publishes text content with an optional link once approved. Pending and rejected profiles stay out of discovery. Show the rejection reason. For the pilot, a rejected applicant can submit a new application.
5. **Administration.** Review a pending application, approve it or reject it with a reason, and hide published content when needed. A repeated or concurrent review returns the recorded outcome or a conflict. A hidden item disappears from the feed, organization listing and detail view.

## First-release acceptance

- A student can onboard, follow one approved organization, and see its new item in the feed after refresh.
- A student and a publisher without ownership are denied publishing through the API.
- A pending or rejected organization never appears in student discovery. A verified admin approval enables owner publishing.
- Hidden items are excluded from all student-visible reads. Duplicate follows and retrying a post with the same idempotency key do not create duplicate records.

Messaging, comments, reactions, student posts, in-app applications, payments, media uploads, personalized ranking, push notifications and multiple representatives per organization are outside the first release. Full admin user management is also deferred. The pilot requires a documented process for provisioning publisher and admin identities.

**Decisions for the team:** Confirm identity provider, student eligibility verification, pilot publisher provisioning, and whether administrators need a mobile screen or a restricted web console. The operations foundation can run while these decisions are under review.

## Review handoff

| Reviewer | Decision needed |
| --- | --- |
| Project lead | Approve the first-release capabilities and pilot eligibility policy. Choose where admins perform reviews and moderation. |
| Design and Mobile | Confirm the student, publisher, and admin navigation and the empty, denied, pending, and rejected states. |
| Backend and Mobile | Confirm the identity provider and roles, then agree on the route and data contracts before implementation. |

Record the decision and any scope changes in the [MVP task](https://app.clickup.com/t/1500580000002362/1amrm0xru72). Use the approved version to review the database migration and API contract.

- [Project vision in ClickUp](https://app.clickup.com/t/1500580000002362/1amrm0xtn2p)
