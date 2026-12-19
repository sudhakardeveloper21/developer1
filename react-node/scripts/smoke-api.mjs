import fs from "node:fs";
import path from "node:path";

const base = process.env.APP_URL || "http://127.0.0.1:3000";
const creds = fs.readFileSync(path.resolve(process.cwd(), "..", "demo_credentials.local"), "utf8");
const password = (creds.match(/^password=(.*)$/m) || [])[1] || "";

class Session {
  constructor() {
    this.cookie = "";
    this.csrf = "";
  }
  store(response) {
    const raw = response.headers.getSetCookie?.() || [];
    if (raw.length) this.cookie = raw.map((item) => item.split(";")[0]).join("; ");
  }
  async request(method, url, body) {
    const headers = { cookie: this.cookie };
    if (method !== "GET") {
      headers["content-type"] = "application/json";
      headers["x-csrf-token"] = this.csrf;
    }
    const response = await fetch(`${base}${url}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    this.store(response);
    const contentType = response.headers.get("content-type") || "";
    const payload = contentType.includes("application/json") ? await response.json() : { bytes: (await response.arrayBuffer()).byteLength, contentType };
    return { status: response.status, payload };
  }
  async csrfReady() {
    const result = await this.request("GET", "/api/auth/csrf");
    this.csrf = result.payload.csrfToken;
    return result;
  }
  async login(email) {
    await this.csrfReady();
    return this.request("POST", "/api/auth/login", { email, password });
  }
}

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
}

async function expectOk(name, result, extra) {
  const ok = result.status >= 200 && result.status < 300;
  record(name, ok, extra || { status: result.status, error: result.payload?.error });
  return result;
}

const roles = [
  ["STUDIO_MANAGER", "studio@demo.contentclub.example", "/employee"],
  ["SALES_EXECUTIVE", "sales@demo.contentclub.example", "/employee"],
  ["ACCOUNT_MANAGER", "account@demo.contentclub.example", "/employee"],
  ["PRODUCER", "producer@demo.contentclub.example", "/employee"],
  ["QUALITY_ANALYST", "qa@demo.contentclub.example", "/employee"],
  ["CLIENT", "coastal@demo.contentclub.example", "/client"],
];

const health = await fetch(`${base}/api/health`).then((r) => r.json());
record("health", health.ok === true, health);

const catalog = await fetch(`${base}/api/public/catalog`).then((r) => r.json());
record("public catalog", Array.isArray(catalog.packages) && catalog.packages.some((pkg) => pkg.slug === "spark"), { count: catalog.packages?.length });

const publicSession = new Session();
await publicSession.csrfReady();
const unique = Date.now();
const created = await publicSession.request("POST", "/api/public/subscription-requests", {
  name: "Migration Tester",
  email: `migrate.${unique}@demo.contentclub.example`,
  phone: "9999999999",
  company: "Migration Test Co",
  industry: "Retail",
  packageSlug: "spark",
  message: "Need product images for a local smoke test.",
  consent: true,
});
await expectOk("public subscription request", created, { id: created.payload.id, status: created.status, error: created.payload.error });

for (const [role, email, portal] of roles) {
  const session = new Session();
  const login = await session.login(email);
  const me = await session.request("GET", "/api/auth/me");
  record(`${role} login`, login.status === 200 && login.payload.portal === portal && me.payload.role === role, {
    loginStatus: login.status,
    portal: login.payload.portal,
    role: me.payload.role,
    error: login.payload.error,
  });
}

const studio = new Session();
await studio.login("studio@demo.contentclub.example");
for (const endpoint of [
  "/api/employee/dashboard",
  "/api/employee/tasks",
  "/api/employee/orders",
  "/api/admin/summary",
  "/api/admin/subscription-requests",
  "/api/admin/clients",
  "/api/admin/employees",
  "/api/admin/orders",
  "/api/admin/tasks",
  "/api/admin/payments",
  "/api/admin/contracts",
  "/api/admin/packages",
  "/api/admin/reports?kind=orders",
  "/api/admin/notifications",
]) {
  await expectOk(`studio ${endpoint}`, await studio.request("GET", endpoint));
}

const sales = new Session();
await sales.login("sales@demo.contentclub.example");
await expectOk("sales clients", await sales.request("GET", "/api/admin/clients"));
const salesPackages = await sales.request("GET", "/api/admin/packages");
record("sales cannot manage packages", salesPackages.status === 403, { status: salesPackages.status });

const account = new Session();
await account.login("account@demo.contentclub.example");
await expectOk("account manager tasks", await account.request("GET", "/api/admin/tasks"));

const producer = new Session();
await producer.login("producer@demo.contentclub.example");
await expectOk("producer tasks", await producer.request("GET", "/api/employee/tasks"));
const producerAdmin = await producer.request("GET", "/api/admin/clients");
record("producer blocked from admin clients", producerAdmin.status === 403, { status: producerAdmin.status });

const qa = new Session();
await qa.login("qa@demo.contentclub.example");
await expectOk("qa dashboard", await qa.request("GET", "/api/employee/dashboard"));

const client = new Session();
await client.login("coastal@demo.contentclub.example");
for (const endpoint of [
  "/api/client/dashboard",
  "/api/client/packages",
  "/api/client/orders",
  "/api/client/tasks",
  "/api/client/deliverables",
  "/api/client/payments",
  "/api/client/contracts",
  "/api/client/reports?kind=monthly",
  "/api/client/notifications",
]) {
  await expectOk(`client ${endpoint}`, await client.request("GET", endpoint));
}

const other = new Session();
await other.login("apex@demo.contentclub.example");
const coastalOrders = await client.request("GET", "/api/client/orders");
const apexOrders = await other.request("GET", "/api/client/orders");
const coastalIds = new Set((coastalOrders.payload.rows || []).map((row) => row.publicId));
const leak = (apexOrders.payload.rows || []).some((row) => coastalIds.has(row.publicId));
record("cross-client order isolation", !leak, { coastal: coastalIds.size, apex: (apexOrders.payload.rows || []).length });

const deliverables = await client.request("GET", "/api/client/deliverables");
const firstDeliverable = (deliverables.payload.rows || [])[0];
if (firstDeliverable) {
  const download = await client.request("GET", `/api/client/deliverables/${firstDeliverable.publicId}/download`);
  record("client deliverable download", download.status === 200 && (download.payload.bytes || 0) > 0, { status: download.status, bytes: download.payload.bytes });
} else {
  record("client deliverable download", false, { error: "no deliverables" });
}

const contracts = await client.request("GET", "/api/client/contracts");
const firstContract = (contracts.payload.rows || [])[0];
if (firstContract) {
  const download = await client.request("GET", `/api/client/contracts/${firstContract.publicId}/download`);
  record("client contract download", download.status === 200 && (download.payload.bytes || 0) > 0, { status: download.status, bytes: download.payload.bytes });
} else {
  record("client contract download", false, { error: "no contracts" });
}

const payments = await client.request("GET", "/api/client/payments");
const firstPayment = (payments.payload.rows || [])[0];
if (firstPayment) {
  const invoice = await client.request("GET", `/api/client/payments/${firstPayment.publicId}/invoice`);
  record("client invoice pdf", invoice.status === 200 && (invoice.payload.bytes || 0) > 0, { status: invoice.status, bytes: invoice.payload.bytes });
}

if (created.payload.id) {
  const demoStudioSees = await studio.request("GET", `/api/admin/subscription-requests/${created.payload.id}`);
  record("new public request isolated from demo org", demoStudioSees.status === 404, { status: demoStudioSees.status });
}

const demoRequest = await studio.request("GET", "/api/admin/subscription-requests/DEMO-APP-01");
await expectOk("studio can open demo request", demoRequest);
if (demoRequest.status === 200 && demoRequest.payload.row?.status === "new") {
  const approve = await studio.request("POST", "/api/admin/subscription-requests/DEMO-APP-01/action", { action: "approve" });
  await expectOk("studio approve demo request", approve, { emailStatus: approve.payload.emailStatus, activationPath: Boolean(approve.payload.activationPath), error: approve.payload.error });
  if (approve.payload.activationPath) {
    const token = String(approve.payload.activationPath).split("/").pop();
    const activateSession = new Session();
    await activateSession.csrfReady();
    const activated = await activateSession.request("POST", "/api/auth/activate", { token, password: "ActivateTest1" });
    await expectOk("activate approved client", activated, { status: activated.status, error: activated.payload.error });
    const newClient = new Session();
    await newClient.csrfReady();
    const realLogin = await newClient.request("POST", "/api/auth/login", { email: "applicant1@demo.contentclub.example", password: "ActivateTest1" });
    record("activated client login", realLogin.status === 200 && realLogin.payload.portal === "/client", { status: realLogin.status, error: realLogin.payload.error });
  }
}

const failed = results.filter((row) => !row.ok);
console.log(JSON.stringify({ passed: results.length - failed.length, failed: failed.length, results }, null, 2));
if (failed.length) process.exit(1);
