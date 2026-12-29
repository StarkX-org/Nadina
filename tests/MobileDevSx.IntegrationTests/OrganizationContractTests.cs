using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using Xunit;

namespace MobileDevSx.IntegrationTests;

public sealed class OrganizationContractTests
{
    [Fact]
    public async Task Organization_workflow_matches_the_mobile_and_admin_contract()
    {
        var connectionString = Environment.GetEnvironmentVariable("NADINA_TEST_POSTGRES")
            ?? throw new InvalidOperationException("Set NADINA_TEST_POSTGRES to a migrated disposable PostgreSQL database.");
        var run = Guid.NewGuid().ToString("N");
        var issuer = $"https://nadina-test.example/{run}";
        const string audience = "nadina-contract-tests";
        var key = new SymmetricSecurityKey(RandomNumberGenerator.GetBytes(32));
        await using var database = NpgsqlDataSource.Create(connectionString);
        await Execute(database, """
            INSERT INTO identity.accounts (issuer, subject, role) VALUES
              (@issuer, 'student', 'student'), (@issuer, 'other-student', 'student'),
              (@issuer, 'publisher', 'publisher'), (@issuer, 'other-publisher', 'publisher'), (@issuer, 'admin', 'admin')
            """, ("issuer", issuer));

        var repo = new DirectoryInfo(AppContext.BaseDirectory);
        while (repo is not null && !Directory.Exists(Path.Combine(repo.FullName, "src", "MobileDevSx.Api")))
        {
            repo = repo.Parent;
        }
        Assert.NotNull(repo);
        Environment.SetEnvironmentVariable("ASPNETCORE_TEST_CONTENTROOT_MOBILEDEVSX_API", Path.Combine(repo.FullName, "src", "MobileDevSx.Api"));
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseSetting("ConnectionStrings:Postgres", connectionString);
            builder.UseSetting("Authentication:Audience", audience);
            builder.ConfigureServices(services => services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
            {
                var metadata = new OpenIdConnectConfiguration { Issuer = issuer };
                metadata.SigningKeys.Add(key);
                options.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(metadata);
                options.TokenValidationParameters.ValidAudience = audience;
            }));
        });

        HttpClient Client(string? subject, string tokenAudience = audience)
        {
            var client = factory.CreateClient();
            client.BaseAddress = new Uri("http://localhost/api/v1/");
            if (subject is not null)
            {
                var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
                {
                    Subject = new ClaimsIdentity([new("sub", subject), new("role", "admin")]),
                    Audience = tokenAudience,
                    Issuer = issuer,
                    Expires = DateTime.UtcNow.AddMinutes(5),
                    SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256)
                });
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
            }
            return client;
        }

        using var anonymous = Client(null);
        using var unprovisioned = Client("unprovisioned");
        using var wrongAudience = Client("admin", "another-api");
        using var student = Client("student");
        using var otherStudent = Client("other-student");
        using var publisher = Client("publisher");
        using var outsider = Client("other-publisher");
        using var admin = Client("admin");

        await Problem(await anonymous.GetAsync("organizations"), HttpStatusCode.Unauthorized);
        await Problem(await wrongAudience.GetAsync("admin/organizations"), HttpStatusCode.Unauthorized);
        await Problem(await unprovisioned.GetAsync("me"), HttpStatusCode.Forbidden);
        await Problem(await student.GetAsync("organizations"), HttpStatusCode.Forbidden);
        await Problem(await student.GetAsync("admin/organizations"), HttpStatusCode.Forbidden);
        await Problem(await student.PostAsJsonAsync("organizations", new { kind = "team", name = "Denied" }), HttpStatusCode.Forbidden);

        var me = await Json(await student.GetAsync("me"), HttpStatusCode.OK, "accountId", "role", "studentProfile");
        Assert.Equal("student", me.GetProperty("role").GetString());
        Assert.Equal(JsonValueKind.Null, me.GetProperty("studentProfile").ValueKind);
        foreach (var client in new[] { student, otherStudent })
        {
            await Json(await client.PutAsJsonAsync("me/student-profile", new { displayName = "Student", university = "University" }),
                HttpStatusCode.OK, "displayName", "university");
        }

        await Problem(await publisher.PostAsJsonAsync("organizations", new { kind = "team", name = "   " }), HttpStatusCode.BadRequest);
        var first = await Apply(publisher, $"{run} Alpha%", "team");
        var second = await Apply(publisher, $"{run} Beta", "company");
        var rejected = await Apply(publisher, $"{run} Rejected", "team");
        Assert.Equal("pending", first.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, first.GetProperty("reviewedAt").ValueKind);
        var id = first.GetProperty("id").GetGuid();
        var secondId = second.GetProperty("id").GetGuid();
        var rejectedId = rejected.GetProperty("id").GetGuid();

        await Problem(await student.GetAsync($"organizations/{id}"), HttpStatusCode.NotFound);
        await Problem(await student.GetAsync($"organizations/{id}/posts"), HttpStatusCode.NotFound);
        await Problem(await student.GetAsync($"organizations/{Guid.NewGuid()}/posts"), HttpStatusCode.NotFound);
        await Problem(await publisher.PatchAsJsonAsync($"organizations/{id}", new { description = "Pending" }), HttpStatusCode.NotFound);
        var owned = await Json(await publisher.GetAsync("me/organizations"), HttpStatusCode.OK, "items");
        Assert.Equal(3, owned.GetProperty("items").GetArrayLength());
        var otherOwned = await Json(await outsider.GetAsync("me/organizations"), HttpStatusCode.OK, "items");
        Assert.Empty(otherOwned.GetProperty("items").EnumerateArray());

        var queue = await Json(await admin.GetAsync("admin/organizations?status=pending&limit=1"), HttpStatusCode.OK, "items", "nextCursor");
        var queueCursor = queue.GetProperty("nextCursor").GetString();
        Assert.NotNull(queueCursor);
        Assert.Equal("pending", Assert.Single(queue.GetProperty("items").EnumerateArray()).GetProperty("status").GetString());
        await Problem(await admin.GetAsync($"admin/organizations?status=approved&cursor={queueCursor}"), HttpStatusCode.BadRequest);
        await Problem(await admin.PutAsJsonAsync($"admin/organizations/{id}/decision", new { status = "approved", reason = (string?)null }), HttpStatusCode.BadRequest);
        await Problem(await admin.PutAsJsonAsync($"admin/organizations/{rejectedId}/decision", new { status = "rejected", reason = "  " }), HttpStatusCode.BadRequest);

        var rejectRoute = $"admin/organizations/{rejectedId}/decision";
        var rejectedBody = new { status = "rejected", reason = "Missing evidence" };
        var rejectedResult = await Json(await admin.PutAsJsonAsync(rejectRoute, rejectedBody), HttpStatusCode.OK, ManagedFields);
        var rejectedRetry = await Json(await admin.PutAsJsonAsync(rejectRoute, rejectedBody), HttpStatusCode.OK, ManagedFields);
        Assert.Equal(rejectedResult.GetRawText(), rejectedRetry.GetRawText());
        Assert.Equal("Missing evidence", rejectedResult.GetProperty("rejectionReason").GetString());
        await Problem(await student.GetAsync($"organizations/{rejectedId}"), HttpStatusCode.NotFound);

        var decisionRoute = $"admin/organizations/{id}/decision";
        var approved = await Json(await admin.PutAsJsonAsync(decisionRoute, new { status = "approved" }), HttpStatusCode.OK, ManagedFields);
        Assert.Equal("approved", approved.GetProperty("status").GetString());
        await Problem(await admin.PutAsJsonAsync(decisionRoute, rejectedBody), HttpStatusCode.Conflict);
        await Json(await admin.PutAsJsonAsync($"admin/organizations/{secondId}/decision", new { status = "approved" }), HttpStatusCode.OK, ManagedFields);

        var concurrent = await Apply(publisher, "Decision race", "team");
        var raceRoute = $"admin/organizations/{concurrent.GetProperty("id").GetGuid()}/decision";
        var race = await Task.WhenAll(admin.PutAsJsonAsync(raceRoute, new { status = "approved" }),
            admin.PutAsJsonAsync(raceRoute, rejectedBody));
        await Json(Assert.Single(race, response => response.StatusCode == HttpStatusCode.OK), HttpStatusCode.OK, ManagedFields);
        await Problem(Assert.Single(race, response => response.StatusCode == HttpStatusCode.Conflict), HttpStatusCode.Conflict);

        await Problem(await outsider.PatchAsJsonAsync($"organizations/{id}", new { description = "Denied" }), HttpStatusCode.NotFound);
        await Problem(await publisher.PatchAsJsonAsync($"organizations/{id}", new { }), HttpStatusCode.BadRequest);
        var updated = await Json(await publisher.PatchAsJsonAsync($"organizations/{id}", new { description = (string?)null }), HttpStatusCode.OK, ManagedFields);
        Assert.Equal(JsonValueKind.Null, updated.GetProperty("description").ValueKind);
        var hiddenPostId = Guid.NewGuid();
        await Execute(database, """
            INSERT INTO follows.follows (student_account_id, organization_id)
              SELECT id, @org FROM identity.accounts WHERE issuer = @issuer AND subject = 'student';
            INSERT INTO publications.publications (organization_id, idempotency_key, category, title, body)
              VALUES (@org, gen_random_uuid(), 'post', 'Visible', 'Contract fixture');
            INSERT INTO publications.publications (organization_id, idempotency_key, category, title, body, published_at)
              VALUES (@org, gen_random_uuid(), 'post', 'Earlier', 'Contract fixture', CURRENT_TIMESTAMP - INTERVAL '1 day');
            INSERT INTO publications.publications (id, organization_id, idempotency_key, category, title, body, visibility, hidden_by, hidden_at)
              SELECT @hidden, @org, gen_random_uuid(), 'post', 'Hidden', 'Contract fixture', 'hidden', id, CURRENT_TIMESTAMP
              FROM identity.accounts WHERE issuer = @issuer AND subject = 'admin';
            """, ("org", id), ("issuer", issuer), ("hidden", hiddenPostId));

        await Problem(await student.GetAsync("admin/publications"), HttpStatusCode.Forbidden);
        var adminPubPage = await Json(await admin.GetAsync("admin/publications?limit=2"), HttpStatusCode.OK, "items", "nextCursor");
        var adminPubItems = adminPubPage.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(2, adminPubItems.Length);
        Assert.Contains(adminPubItems, item => item.GetProperty("title").GetString() == "Visible");
        Assert.Contains(adminPubItems, item => item.GetProperty("title").GetString() == "Hidden");
        Assert.Contains(adminPubItems, item => item.GetProperty("visibility").GetString() == "hidden");
        var adminPubCursor = adminPubPage.GetProperty("nextCursor").GetString();
        Assert.NotNull(adminPubCursor);
        var adminPubNext = await Json(await admin.GetAsync($"admin/publications?limit=2&cursor={adminPubCursor}"),
            HttpStatusCode.OK, "items", "nextCursor");
        Assert.Equal("Earlier", Assert.Single(adminPubNext.GetProperty("items").EnumerateArray()).GetProperty("title").GetString());
        await Problem(await admin.GetAsync($"admin/organizations?cursor={adminPubCursor}"), HttpStatusCode.BadRequest);

        var dirRoute = $"organizations?q={run}&limit=1";
        var page = await Json(await student.GetAsync(dirRoute), HttpStatusCode.OK, "items", "nextCursor");
        var item = Assert.Single(page.GetProperty("items").EnumerateArray());
        Assert.Equal(new[] { "description", "id", "isFollowed", "kind", "name" }, FieldNames(item));
        Assert.Equal(id, item.GetProperty("id").GetGuid());
        Assert.True(item.GetProperty("isFollowed").GetBoolean());
        var cursor = page.GetProperty("nextCursor").GetString();
        Assert.NotNull(cursor);
        var last = await Json(await student.GetAsync($"{dirRoute}&cursor={cursor}"), HttpStatusCode.OK, "items", "nextCursor");
        Assert.Equal(secondId, Assert.Single(last.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
        Assert.Equal(JsonValueKind.Null, last.GetProperty("nextCursor").ValueKind);
        await Problem(await otherStudent.GetAsync($"{dirRoute}&cursor={cursor}"), HttpStatusCode.BadRequest);
        await Problem(await student.GetAsync($"{dirRoute}&kind=company&cursor={cursor}"), HttpStatusCode.BadRequest);
        await Problem(await student.GetAsync("organizations?limit=0"), HttpStatusCode.BadRequest);
        await Problem(await student.GetAsync($"organizations/{id}/posts?cursor=invalid"), HttpStatusCode.BadRequest);
        var literalSearch = await Json(await student.GetAsync($"organizations?q={run}%20Alpha%25&kind=team"), HttpStatusCode.OK, "items", "nextCursor");
        Assert.Single(literalSearch.GetProperty("items").EnumerateArray());
        await Json(await student.GetAsync($"organizations/{id}"), HttpStatusCode.OK, "id", "kind", "name", "description", "isFollowed");
        var postsRoute = $"organizations/{id}/posts?limit=1";
        var posts = await Json(await student.GetAsync(postsRoute), HttpStatusCode.OK, "items", "nextCursor");
        var post = Assert.Single(posts.GetProperty("items").EnumerateArray());
        Assert.Equal("Visible", post.GetProperty("title").GetString());
        var nextPostCursor = posts.GetProperty("nextCursor").GetString();
        Assert.NotNull(nextPostCursor);
        var earlier = await Json(await student.GetAsync($"{postsRoute}&cursor={nextPostCursor}"),
            HttpStatusCode.OK, "items", "nextCursor");
        Assert.Equal("Earlier", Assert.Single(earlier.GetProperty("items").EnumerateArray()).GetProperty("title").GetString());
        Assert.Equal(JsonValueKind.Null, earlier.GetProperty("nextCursor").ValueKind);
        await Json(await student.GetAsync($"posts/{post.GetProperty("id").GetGuid()}"), HttpStatusCode.OK,
            "id", "organizationId", "category", "title", "body", "externalUrl", "visibility", "publishedAt");
        await Problem(await student.GetAsync($"posts/{hiddenPostId}"), HttpStatusCode.NotFound);
        var hideRoute = $"admin/posts/{post.GetProperty("id").GetGuid()}/visibility";
        await Problem(await student.PutAsJsonAsync(hideRoute, new { visibility = "hidden" }), HttpStatusCode.Forbidden);
        using (var hiddenResponse = await admin.PutAsJsonAsync(hideRoute, new { visibility = "hidden" }))
            Assert.Equal(HttpStatusCode.NoContent, hiddenResponse.StatusCode);
        using (var repeatedHide = await admin.PutAsJsonAsync(hideRoute, new { visibility = "hidden" }))
            Assert.Equal(HttpStatusCode.NoContent, repeatedHide.StatusCode);
        await Problem(await student.GetAsync($"posts/{post.GetProperty("id").GetGuid()}"), HttpStatusCode.NotFound);
        var empty = await Json(await student.GetAsync($"organizations/{secondId}/posts"), HttpStatusCode.OK, "items", "nextCursor");
        Assert.Empty(empty.GetProperty("items").EnumerateArray());
    }

    private static readonly string[] ManagedFields = ["id", "kind", "name", "description", "status", "createdAt", "reviewedAt", "rejectionReason"];

    private static async Task<JsonElement> Apply(HttpClient client, string name, string kind) =>
        await Json(await client.PostAsJsonAsync("organizations", new { name, kind }), HttpStatusCode.Created, ManagedFields);

    private static async Task<JsonElement> Json(HttpResponseMessage response, HttpStatusCode status, params string[] fields)
    {
        using (response)
        {
            Assert.Equal(status, response.StatusCode);
            var payload = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(fields.Order(StringComparer.Ordinal), FieldNames(payload));
            return payload;
        }
    }

    private static async Task Problem(HttpResponseMessage response, HttpStatusCode status)
    {
        using (response)
        {
            Assert.Equal(status, response.StatusCode);
            Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
            var payload = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal((int)status, payload.GetProperty("status").GetInt32());
            Assert.True(payload.TryGetProperty("traceId", out _));
        }
    }

    private static string[] FieldNames(JsonElement value) => value.EnumerateObject().Select(p => p.Name).Order(StringComparer.Ordinal).ToArray();

    private static async Task Execute(NpgsqlDataSource database, string sql, params (string Name, object Value)[] args)
    {
        await using var command = database.CreateCommand(sql);
        foreach (var (name, value) in args) command.Parameters.AddWithValue(name, value);
        await command.ExecuteNonQueryAsync();
    }
}
