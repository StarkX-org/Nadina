using System.Diagnostics;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using MobileDevSx.Operations;
using MobileDevSx.Organizations;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = context =>
    {
        context.ProblemDetails.Extensions["traceId"] =
            Activity.Current?.Id ?? context.HttpContext.TraceIdentifier;
    };
});
builder.Services.AddValidation();
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = false);
builder.Services.AddOperations(builder.Configuration);
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.Authority = builder.Configuration["Authentication:Authority"];
    options.Audience = builder.Configuration["Authentication:Audience"];
    options.MapInboundClaims = false;
    options.IncludeErrorDetails = false;
    options.TokenValidationParameters.IgnoreTrailingSlashWhenValidatingAudience = false;
});
var dashboardOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(options => options.AddPolicy("Dashboard", policy =>
{
    if (dashboardOrigins.Length > 0)
    {
        policy.WithOrigins(dashboardOrigins).AllowAnyHeader().AllowAnyMethod();
    }
}));
builder.Services.AddAuthorization();
builder.Services.AddDataProtection();
builder.Services.AddOrganizations();

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors("Dashboard");
app.UseAuthentication();
app.UseAuthorization();
app.MapOperations();
app.MapOrganizations();

app.Run();

public partial class Program;
