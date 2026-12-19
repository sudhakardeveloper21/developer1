import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import { createRoleSession } from "./qa-session.mjs";

dotenv.config({ quiet: true });
const base = process.env.APP_URL || "http://127.0.0.1:3000";
const demoPassword = (fs.readFileSync(path.resolve("..", "demo_credentials.local"), "utf8").match(/^password=(.*)$/m) || [])[1] || "";
const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
}

async function request(session, method, url, body) {
  const headers = {};
  if (session?.cookie) headers.cookie = session.cookie;
  if (method !== "GET") {
    headers["content-type"] = "application/json";
    headers["x-csrf-token"] = session.csrfToken;
  }
  const response = await fetch(`${base}${url}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json() : { bytes: (await response.arrayBuffer()).byteLength };
  return { status: response.status, payload };
}

class LoginSession {
  cookie = "";
  csrfToken = "";
  store(response) {
    const raw = response.headers.getSetCookie?.() || [];
    if (raw.length) this.cookie = raw.map((item) => item.split(";")[0]).join("; ");
  }
  async call(method, url, body) {
    const headers = { cookie: this.cookie };
    if (method !== "GET") {
      headers["content-type"] = "application/json";
      headers["x-csrf-token"] = this.csrfToken;
    }
    const response = await fetch(`${base}${url}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    this.store(response);
    const contentType = response.headers.get("content-type") || "";
    const payload = contentType.includes("application/json") ? await response.json() : { bytes: (await response.arrayBuffer()).byteLength };
    return { status: response.status, payload };
  }
  async login(email) {
    const csrf = await this.call("GET", "/api/auth/csrf");
    this.csrfToken = csrf.payload.csrfToken;
    return this.call("POST", "/api/auth/login", { email, password: demoPassword });
  }
}

const health = await request(null, "GET", "/api/health");
record("health", health.status === 200 && health.payload.ok === true && health.payload.database === "up", health.payload);

const admin = await createRoleSession("180030633cse@gmail.com");
const adminEndpoints = [
  "/api/auth/me",
  "/api/admin/summary",
  "/api/admin/subscription-requests",
  "/api/admin/leads",
  "/api/admin/clients",
  "/api/admin/employees",
  "/api/admin/administrators",
  "/api/admin/orders",
  "/api/admin/tasks",
  "/api/admin/production",
  "/api/admin/approvals",
  "/api/admin/deliverables",
  "/api/admin/services",
  "/api/admin/packages",
  "/api/admin/subscriptions",
  "/api/admin/payments",
  "/api/admin/contracts",
  "/api/admin/reports?kind=clients",
  "/api/admin/reports?kind=orders",
  "/api/admin/reports?kind=payments",
  "/api/admin/notifications",
  "/api/admin/activity",
  "/api/admin/settings",
];
for (const endpoint of adminEndpoints) {
  const result = await request(admin, "GET", endpoint);
  record(`super admin ${endpoint}`, result.status === 200, { status: result.status, error: result.payload?.error, role: result.payload?.role });
}

const demoStudio = new LoginSession();
await demoStudio.login("studio@demo.contentclub.example");
const demoRequests = await demoStudio.call("GET", "/api/admin/subscription-requests");
const db = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  allowPublicKeyRetrieval: true,
});
const [orgRows] = await db.query("SELECT id, name, storefront_role FROM organizations");
await db.end();
const demoOrg = orgRows.find((row) => row.name === (process.env.DEMO_ORGANIZATION_NAME || "Content Club Demo"));
const businessOrg = orgRows.find((row) => row.name === (process.env.STOREFRONT_ORGANIZATION_NAME || "urban nexus"));
record("demo staff sees only demo organization requests", demoRequests.status === 200 && Boolean(demoOrg) && (demoRequests.payload.rows || []).every((row) => row.organizationId === demoOrg.id), {
  count: (demoRequests.payload.rows || []).length,
  storefrontRole: demoOrg?.storefront_role,
});

const publicSession = new LoginSession();
const csrf = await publicSession.call("GET", "/api/auth/csrf");
publicSession.csrfToken = csrf.payload.csrfToken;
const stamp = Date.now();
const demoRequest = await publicSession.call("POST", "/api/public/subscription-requests", {
  name: "Demo QA Applicant",
  email: `qa.demo.${stamp}@demo.contentclub.example`,
  phone: "9999999999",
  company: "Demo QA Co",
  packageSlug: "spark",
  message: "Isolated demo onboarding test.",
  consent: true,
});
record("demo public request", demoRequest.status === 201, { id: demoRequest.payload.id, error: demoRequest.payload.error });
if (demoRequest.payload.id) {
  const visibleToDemo = await demoStudio.call("GET", `/api/admin/subscription-requests/${demoRequest.payload.id}`);
  record("demo staff can open demo request", visibleToDemo.status === 200 && visibleToDemo.payload.row?.organizationId === demoOrg?.id, { status: visibleToDemo.status });
  const hiddenFromAdmin = await request(admin, "GET", `/api/admin/subscription-requests/${demoRequest.payload.id}`);
  record("business admin cannot open demo request", hiddenFromAdmin.status === 404, { status: hiddenFromAdmin.status });
  const approve = await demoStudio.call("POST", `/api/admin/subscription-requests/${demoRequest.payload.id}/action`, { action: "approve" });
  record("demo staff approve", approve.status === 200 && Boolean(approve.payload.activationPath), { status: approve.status, emailStatus: approve.payload.emailStatus });
  if (approve.payload.activationPath) {
    const token = String(approve.payload.activationPath).split("/").pop();
    const activate = new LoginSession();
    const activateCsrf = await activate.call("GET", "/api/auth/csrf");
    activate.csrfToken = activateCsrf.payload.csrfToken;
    const activated = await activate.call("POST", "/api/auth/activate", { token, password: "QaActivate1" });
    record("demo activation", activated.status === 200, { status: activated.status, error: activated.payload.error });
  }
}

const ownerEmail = process.env.SMTP_USER;
if (ownerEmail) {
  const local = ownerEmail.split("@")[0];
  const domain = ownerEmail.split("@")[1];
  const qaEmail = `${local}+ccqa${stamp}@${domain}`;
  const realSession = new LoginSession();
  const realCsrf = await realSession.call("GET", "/api/auth/csrf");
  realSession.csrfToken = realCsrf.payload.csrfToken;
  const realRequest = await realSession.call("POST", "/api/public/subscription-requests", {
    name: "Owner QA Applicant",
    email: qaEmail,
    phone: "9999999999",
    company: "Owner QA Co",
    packageSlug: "signature",
    message: "Isolated owner-controlled email verification.",
    consent: true,
  });
  record("business public request", realRequest.status === 201, { id: realRequest.payload.id, error: realRequest.payload.error });
  if (realRequest.payload.id) {
    const visibleToAdmin = await request(admin, "GET", `/api/admin/subscription-requests/${realRequest.payload.id}`);
    record("super admin can open business request", visibleToAdmin.status === 200 && visibleToAdmin.payload.row?.organizationId === businessOrg?.id, {
      status: visibleToAdmin.status,
      confirmationEmailStatus: visibleToAdmin.payload.row?.confirmationEmailStatus,
      confirmationEmailError: visibleToAdmin.payload.row?.confirmationEmailError,
    });
    const hiddenFromDemo = await demoStudio.call("GET", `/api/admin/subscription-requests/${realRequest.payload.id}`);
    record("demo staff cannot open business request", hiddenFromDemo.status === 404, { status: hiddenFromDemo.status });
    const approve = await request(admin, "POST", `/api/admin/subscription-requests/${realRequest.payload.id}/action`, { action: "approve" });
    record("super admin approve business request", approve.status === 200, {
      status: approve.status,
      emailStatus: approve.payload.emailStatus,
      activationUsesAppUrl: String(approve.payload.activationPath || `${process.env.APP_URL}/activate/`).includes("/activate/") || approve.payload.emailStatus === "sent",
      error: approve.payload.error,
    });
  }
} else {
  record("owner email verification", false, { error: "SMTP user is not configured." });
}

const client = new LoginSession();
await client.login("coastal@demo.contentclub.example");
for (const endpoint of ["/api/client/notifications", "/api/client/settings", "/api/client/approvals", "/api/client/dashboard"]) {
  const result = await client.call("GET", endpoint);
  record(`client ${endpoint}`, result.status === 200, { status: result.status });
}

const failed = results.filter((row) => !row.ok);
console.log(JSON.stringify({ passed: results.length - failed.length, failed: failed.length, results }, null, 2));
if (failed.length) process.exit(1);
