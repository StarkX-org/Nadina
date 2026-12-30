using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Npgsql;
using Xunit;

namespace MobileDevSx.IntegrationTests;

public sealed partial class OrganizationContractTests
{
    private static readonly string[] PublicationFields =
        ["id", "organizationId", "category", "title", "body", "externalUrl", "visibility", "publishedAt"];

    [Fact]
    public async Task Student_follows_and_feed_respect_eligibility_pagination_and_visibility()
    {
        await using var host = await StartHost();
        using var anonymous = host.Client(null);
        using var student = host.Client("student");
        using var otherStudent = host.Client("other-student");
        using var publisher = host.Client("publisher");
        using var admin = host.Client("admin");

        var approved = await CreateOrganization(publisher, admin, "Followed");
        var alsoFollowed = await CreateOrganization(publisher, admin, "Also followed");
        var unfollowed = await CreateOrganization(publisher, admin, "Unfollowed");
        var pending = (await Apply(publisher, "Pending", "team")).GetProperty("id").GetGuid();
        var route = $"me/follows/{approved}";
        await Problem(await anonymous.PutAsync(route, null), HttpStatusCode.Unauthorized);
        await Problem(await student.PutAsync(route, null), HttpStatusCode.Forbidden);
        await Problem(await student.GetAsync("me/feed"), HttpStatusCode.Forbidden);
        await Problem(await publisher.PutAsync(route, null), HttpStatusCode.Forbidden);
        await Problem(await admin.DeleteAsync(route), HttpStatusCode.Forbidden);
        await SaveStudent(student);
        await SaveStudent(otherStudent);

        await Problem(await student.PutAsync("me/follows/malformed", null), HttpStatusCode.BadRequest);
        await Problem(await student.DeleteAsync("me/follows/malformed"), HttpStatusCode.BadRequest);
        await Problem(await student.PutAsync($"me/follows/{pending}", null), HttpStatusCode.NotFound);
        await Problem(await student.PutAsync($"me/follows/{Guid.NewGuid()}", null), HttpStatusCode.NotFound);
        await NoContent(await student.DeleteAsync($"me/follows/{Guid.NewGuid()}"));
        Assert.Empty((await FeedPage(student, "me/feed")).GetProperty("items").EnumerateArray());

        var repeated = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => student.PutAsync(route, null)));
        foreach (var response in repeated) await NoContent(response);
        await using (var readFollows = host.Database.CreateCommand("""
            SELECT COUNT(*) FROM follows.follows WHERE organization_id = @org
            """))
        {
            readFollows.Parameters.AddWithValue("org", approved);
            Assert.Equal(1L, await readFollows.ExecuteScalarAsync());
        }
        await NoContent(await student.PutAsync($"me/follows/{alsoFollowed}", null));

        var ids = new[] { Guid.NewGuid(), Guid.NewGuid() }.OrderDescending().ToArray();
        var hidden = Guid.NewGuid();
        var pendingPost = Guid.NewGuid();
        await Execute(host.Database, """
            INSERT INTO follows.follows(student_account_id, organization_id)
              SELECT id, @pending FROM identity.accounts WHERE issuer = @issuer AND subject = 'student';
            INSERT INTO publications.publications(id, organization_id, idempotency_key, category, title, body, published_at)
              VALUES (@first, @approved, gen_random_uuid(), 'post', 'First', 'Fixture', '2026-12-01T12:00:00Z'),
                     (@second, @alsoFollowed, gen_random_uuid(), 'course', 'Second', 'Fixture', '2026-12-01T12:00:00Z'),
                     (@pendingPost, @pending, gen_random_uuid(), 'post', 'Pending', 'Fixture', '2026-12-02T12:00:00Z'),
                     (gen_random_uuid(), @unfollowed, gen_random_uuid(), 'post', 'Unfollowed', 'Fixture', '2026-12-02T12:00:00Z');
            INSERT INTO publications.publications(id, organization_id, idempotency_key, category, title, body, visibility, hidden_by, hidden_at)
              SELECT @hidden, @approved, gen_random_uuid(), 'post', 'Hidden', 'Fixture', 'hidden', id, CURRENT_TIMESTAMP
              FROM identity.accounts WHERE issuer = @issuer AND subject = 'admin';
            """, ("first", ids[0]), ("second", ids[1]), ("hidden", hidden), ("pendingPost", pendingPost),
            ("approved", approved), ("alsoFollowed", alsoFollowed), ("pending", pending),
            ("unfollowed", unfollowed), ("issuer", host.Issuer));

        var page = await FeedPage(student, "me/feed?limit=1");
        var item = Assert.Single(page.GetProperty("items").EnumerateArray());
        Assert.Equal(ids[0], item.GetProperty("id").GetGuid());
        Assert.Equal(PublicationFields.Order(StringComparer.Ordinal), FieldNames(item));
        var cursor = page.GetProperty("nextCursor").GetString();
        Assert.NotNull(cursor);
        var next = await FeedPage(student, $"me/feed?limit=1&cursor={cursor}");
        Assert.Equal(ids[1], Assert.Single(next.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
        Assert.Equal(JsonValueKind.Null, next.GetProperty("nextCursor").ValueKind);
        await Problem(await otherStudent.GetAsync($"me/feed?cursor={cursor}"), HttpStatusCode.BadRequest);
        await Problem(await student.GetAsync($"organizations/{approved}/posts?cursor={cursor}"), HttpStatusCode.BadRequest);
        await Problem(await student.GetAsync("me/feed?cursor=broken"), HttpStatusCode.BadRequest);
        await Problem(await student.GetAsync("me/feed?limit=51"), HttpStatusCode.BadRequest);
        Assert.Empty((await FeedPage(otherStudent, "me/feed")).GetProperty("items").EnumerateArray());

        await Json(await otherStudent.GetAsync($"posts/{ids[0]}"), HttpStatusCode.OK, PublicationFields);
        await Problem(await student.GetAsync($"posts/{hidden}"), HttpStatusCode.NotFound);
        await Problem(await student.GetAsync($"posts/{pendingPost}"), HttpStatusCode.NotFound);
        await Problem(await student.GetAsync($"posts/{Guid.NewGuid()}"), HttpStatusCode.NotFound);
        await Problem(await student.GetAsync("posts/malformed"), HttpStatusCode.BadRequest);
        await Problem(await publisher.GetAsync($"posts/{ids[0]}"), HttpStatusCode.Forbidden);

        await NoContent(await otherStudent.PutAsync(route, null));
        var deletes = await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => student.DeleteAsync(route)));
        foreach (var response in deletes) await NoContent(response);
        var remaining = await FeedPage(student, "me/feed");
        Assert.Equal(ids[1], Assert.Single(remaining.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
        var otherFeed = await FeedPage(otherStudent, "me/feed");
        Assert.Equal(ids[0], Assert.Single(otherFeed.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
        await NoContent(await student.DeleteAsync($"me/follows/{alsoFollowed}"));
        Assert.Empty((await FeedPage(student, "me/feed")).GetProperty("items").EnumerateArray());
        var details = await Json(await student.GetAsync($"organizations/{approved}"), HttpStatusCode.OK,
            "id", "kind", "name", "description", "isFollowed");
        Assert.False(details.GetProperty("isFollowed").GetBoolean());
    }

    [Fact]
    public async Task Publishing_retries_and_admin_moderation_preserve_one_post_and_the_first_decision()
    {
        await using var host = await StartHost();
        using var student = host.Client("student");
        using var publisher = host.Client("publisher");
        using var outsider = host.Client("other-publisher");
        using var admin = host.Client("admin");
        await Execute(host.Database, "INSERT INTO identity.accounts (issuer, subject, role) VALUES (@issuer, 'other-admin', 'admin')",
            ("issuer", host.Issuer));
        using var otherAdmin = host.Client("other-admin");

        await SaveStudent(student);
        var org = await CreateOrganization(publisher, admin, "Publishing");
        var pending = (await Apply(publisher, "Pending publication", "team")).GetProperty("id").GetGuid();
        var key = Guid.NewGuid().ToString();
        var content = new { category = "event", title = " Demo ", body = " Details ", externalUrl = " https://example.org/event " };
        await Problem(await Publish(student, org, key, content), HttpStatusCode.Forbidden);
        await Problem(await Publish(outsider, org, key, content), HttpStatusCode.NotFound);
        await Problem(await Publish(publisher, pending, key, content), HttpStatusCode.NotFound);
        await Problem(await Publish(publisher, org, null, content), HttpStatusCode.BadRequest);
        await Problem(await Publish(publisher, org, "invalid", content), HttpStatusCode.BadRequest);
        await Problem(await Publish(publisher, org, key, content with { category = "unknown" }), HttpStatusCode.BadRequest);
        await Problem(await Publish(publisher, org, key, content with { title = " " }), HttpStatusCode.BadRequest);
        await Problem(await Publish(publisher, org, key, content with { body = new string('a', 5001) }), HttpStatusCode.BadRequest);
        await Problem(await Publish(publisher, org, key, content with { externalUrl = "http://example.org" }), HttpStatusCode.BadRequest);
        await Problem(await Publish(publisher, org, key, content with { externalUrl = "https://demo@example.org" }), HttpStatusCode.BadRequest);

        var concurrent = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => Publish(publisher, org, key, content)));
        var createdResponse = Assert.Single(concurrent, r => r.StatusCode == HttpStatusCode.Created);
        var created = await Json(createdResponse, HttpStatusCode.Created, PublicationFields);
        var post = created.GetProperty("id").GetGuid();
        Assert.Equal("Demo", created.GetProperty("title").GetString());
        Assert.Equal("Details", created.GetProperty("body").GetString());
        Assert.Equal("https://example.org/event", created.GetProperty("externalUrl").GetString());
        foreach (var response in concurrent.Where(r => r != createdResponse))
        {
            var retry = await Json(response, HttpStatusCode.OK, PublicationFields);
            Assert.Equal(post, retry.GetProperty("id").GetGuid());
        }
        await Problem(await Publish(publisher, org, key, content with { title = "Changed" }), HttpStatusCode.Conflict);
        var otherOrg = await CreateOrganization(publisher, admin, "Separate publish keys");
        var differentContent = await Task.WhenAll(Publish(publisher, otherOrg, key, content),
            Publish(publisher, otherOrg, key, content with { title = "Different request" }));
        await Json(Assert.Single(differentContent, r => r.StatusCode == HttpStatusCode.Created), HttpStatusCode.Created, PublicationFields);
        await Problem(Assert.Single(differentContent, r => r.StatusCode == HttpStatusCode.Conflict), HttpStatusCode.Conflict);
        await NoContent(await student.PutAsync($"me/follows/{org}", null));
        Assert.Single((await FeedPage(student, "me/feed")).GetProperty("items").EnumerateArray());

        var preview = $"admin/posts/{post}";
        var hide = $"{preview}/visibility";
        var hidden = new { visibility = "hidden" };
        await Problem(await student.GetAsync(preview), HttpStatusCode.Forbidden);
        await Problem(await publisher.PutAsJsonAsync(hide, hidden), HttpStatusCode.Forbidden);
        await Problem(await admin.PutAsJsonAsync(hide, new { visibility = "published" }), HttpStatusCode.BadRequest);
        await Problem(await admin.PutAsJsonAsync($"admin/posts/{Guid.NewGuid()}/visibility", hidden), HttpStatusCode.NotFound);
        var visible = await Json(await admin.GetAsync(preview), HttpStatusCode.OK, PublicationFields);
        Assert.Equal("published", visible.GetProperty("visibility").GetString());
        await NoContent(await admin.PutAsJsonAsync(hide, hidden));
        var audit = await ReadModeration(host.Database, post);
        Assert.Equal("admin", audit.Subject);
        await NoContent(await otherAdmin.PutAsJsonAsync(hide, hidden));
        Assert.Equal(audit, await ReadModeration(host.Database, post));

        var afterHide = await Json(await admin.GetAsync(preview), HttpStatusCode.OK, PublicationFields);
        Assert.Equal("hidden", afterHide.GetProperty("visibility").GetString());
        await Problem(await student.GetAsync($"posts/{post}"), HttpStatusCode.NotFound);
        Assert.Empty((await FeedPage(student, "me/feed")).GetProperty("items").EnumerateArray());
        Assert.Empty((await FeedPage(student, $"organizations/{org}/posts")).GetProperty("items").EnumerateArray());
        var retryAfterHide = await Json(await Publish(publisher, org, key, content with { title = "Demo" }), HttpStatusCode.OK, PublicationFields);
        Assert.Equal(post, retryAfterHide.GetProperty("id").GetGuid());
        Assert.Equal("hidden", retryAfterHide.GetProperty("visibility").GetString());
    }

    [Fact]
    public async Task Admin_publication_listing_is_role_protected_paginated_and_includes_hidden_posts()
    {
        await using var host = await StartHost();
        using var student = host.Client("student");
        using var publisher = host.Client("publisher");
        using var admin = host.Client("admin");

        var organizationId = await CreateOrganization(publisher, admin, "Admin listing");
        var createdIds = new List<Guid>();
        for (var i = 1; i <= 3; i++)
        {
            var created = await Json(await Publish(publisher, organizationId, Guid.NewGuid().ToString(),
                new { category = "post", title = $"Listing {i}", body = "Moderation fixture" }),
                HttpStatusCode.Created, PublicationFields);
            createdIds.Add(created.GetProperty("id").GetGuid());
        }

        await NoContent(await admin.PutAsJsonAsync($"admin/posts/{createdIds[0]}/visibility", new { visibility = "hidden" }));
        await Problem(await student.GetAsync("admin/publications"), HttpStatusCode.Forbidden);

        var firstPage = await Json(await admin.GetAsync("admin/publications?limit=2"), HttpStatusCode.OK,
            "items", "nextCursor");
        var firstItems = firstPage.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(2, firstItems.Length);
        Assert.All(firstItems, item => Assert.Equal("Admin listing", item.GetProperty("organizationName").GetString()));
        var cursor = firstPage.GetProperty("nextCursor").GetString();
        Assert.NotNull(cursor);

        var secondPage = await Json(await admin.GetAsync($"admin/publications?limit=2&cursor={cursor}"),
            HttpStatusCode.OK, "items", "nextCursor");
        var secondItems = secondPage.GetProperty("items").EnumerateArray().ToArray();
        Assert.Single(secondItems);
        Assert.Equal(JsonValueKind.Null, secondPage.GetProperty("nextCursor").ValueKind);
        var listedIds = firstItems.Concat(secondItems).Select(item => item.GetProperty("id").GetGuid()).ToHashSet();
        Assert.Equal(createdIds.ToHashSet(), listedIds);
        Assert.Contains(firstItems.Concat(secondItems), item => item.GetProperty("visibility").GetString() == "hidden");
        await Problem(await admin.GetAsync($"admin/organizations?cursor={cursor}"), HttpStatusCode.BadRequest);
        await Problem(await admin.GetAsync("admin/publications?limit=51"), HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Admin_publication_listing_is_role_protected_paginated_and_includes_hidden_posts()
    {
        await using var host = await StartHost();
        using var student = host.Client("student");
        using var publisher = host.Client("publisher");
        using var admin = host.Client("admin");

        var organizationId = await CreateOrganization(publisher, admin, "Admin listing");
        var createdIds = new List<Guid>();
        for (var i = 1; i <= 3; i++)
        {
            var created = await Json(await Publish(publisher, organizationId, Guid.NewGuid().ToString(),
                new { category = "post", title = $"Listing {i}", body = "Moderation fixture" }),
                HttpStatusCode.Created, PublicationFields);
            createdIds.Add(created.GetProperty("id").GetGuid());
        }

        await NoContent(await admin.PutAsJsonAsync($"admin/posts/{createdIds[0]}/visibility", new { visibility = "hidden" }));
        await Problem(await student.GetAsync("admin/publications"), HttpStatusCode.Forbidden);

        var firstPage = await Json(await admin.GetAsync("admin/publications?limit=2"), HttpStatusCode.OK,
            "items", "nextCursor");
        var firstItems = firstPage.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(2, firstItems.Length);
        Assert.All(firstItems, item => Assert.Equal("Admin listing", item.GetProperty("organizationName").GetString()));
        var cursor = firstPage.GetProperty("nextCursor").GetString();
        Assert.NotNull(cursor);

        var secondPage = await Json(await admin.GetAsync($"admin/publications?limit=2&cursor={cursor}"),
            HttpStatusCode.OK, "items", "nextCursor");
        var secondItems = secondPage.GetProperty("items").EnumerateArray().ToArray();
        Assert.Single(secondItems);
        Assert.Equal(JsonValueKind.Null, secondPage.GetProperty("nextCursor").ValueKind);
        var listedIds = firstItems.Concat(secondItems).Select(item => item.GetProperty("id").GetGuid()).ToHashSet();
        Assert.Equal(createdIds.ToHashSet(), listedIds);
        Assert.Contains(firstItems.Concat(secondItems), item => item.GetProperty("visibility").GetString() == "hidden");
        await Problem(await admin.GetAsync($"admin/organizations?cursor={cursor}"), HttpStatusCode.BadRequest);
        await Problem(await admin.GetAsync("admin/publications?limit=51"), HttpStatusCode.BadRequest);
    }

    private static async Task<Guid> CreateOrganization(HttpClient publisher, HttpClient admin, string name)
    {
        var created = await Apply(publisher, name, "company");
        var id = created.GetProperty("id").GetGuid();
        await Json(await admin.PutAsJsonAsync($"admin/organizations/{id}/decision", new { status = "approved" }),
            HttpStatusCode.OK, ManagedFields);
        return id;
    }

    private static async Task SaveStudent(HttpClient client) =>
        await Json(await client.PutAsJsonAsync("me/student-profile", new { displayName = "Student", university = "University" }),
            HttpStatusCode.OK, "displayName", "university");

    private static async Task<JsonElement> FeedPage(HttpClient client, string route) =>
        await Json(await client.GetAsync(route), HttpStatusCode.OK, "items", "nextCursor");

    private static async Task<HttpResponseMessage> Publish(HttpClient client, Guid org, string? key, object content)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"organizations/{org}/posts")
        {
            Content = JsonContent.Create(content)
        };
        if (key is not null) request.Headers.Add("Idempotency-Key", key);
        return await client.SendAsync(request);
    }

    private static async Task NoContent(HttpResponseMessage response)
    {
        using (response)
        {
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            Assert.Empty(await response.Content.ReadAsByteArrayAsync());
        }
    }

    private static async Task<(string Subject, DateTime HiddenAt)> ReadModeration(NpgsqlDataSource database, Guid id)
    {
        await using var command = database.CreateCommand("""
            SELECT a.subject, p.hidden_at FROM publications.publications p
            JOIN identity.accounts a ON a.id = p.hidden_by WHERE p.id = @id
            """);
        command.Parameters.AddWithValue("id", id);
        await using var reader = await command.ExecuteReaderAsync();
        Assert.True(await reader.ReadAsync());
        return (reader.GetString(0), reader.GetDateTime(1));
    }
}
