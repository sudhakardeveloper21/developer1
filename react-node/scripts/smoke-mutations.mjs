import fs from "node:fs";
import path from "node:path";

const base = "http://127.0.0.1:3000";
const password = (fs.readFileSync(path.resolve("..", "demo_credentials.local"), "utf8").match(/^password=(.*)$/m) || [])[1];

class Session {
  cookie = "";
  csrf = "";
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
    const response = await fetch(`${base}${url}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    this.store(response);
    const contentType = response.headers.get("content-type") || "";
    const payload = contentType.includes("application/json") ? await response.json() : { bytes: (await response.arrayBuffer()).byteLength };
    return { status: response.status, payload };
  }
}

const studio = new Session();
const csrf = await studio.request("GET", "/api/auth/csrf");
studio.csrf = csrf.payload.csrfToken;
const login = await studio.request("POST", "/api/auth/login", { email: "studio@demo.contentclub.example", password });
const clients = await studio.request("GET", "/api/admin/clients");
const client = (clients.payload.rows || [])[0];
const orders = await studio.request("GET", "/api/admin/orders");
const order = (orders.payload.rows || [])[0];
const payment = await studio.request("POST", "/api/admin/payments", { clientId: client.publicId, amount: 1180, notes: "Manual smoke payment" });
const recorded = payment.payload.publicId
  ? await studio.request("POST", `/api/admin/payments/${payment.payload.publicId}/record`, { amountReceived: 1180, method: "bank_transfer", reference: "SMOKE-1" })
  : { status: 0, payload: {} };
const task = order
  ? await studio.request("POST", "/api/admin/tasks", { orderId: order.publicId, title: "Smoke task", description: "Created during migration testing" })
  : { status: 0, payload: {} };
const report = await studio.request("GET", "/api/admin/reports?kind=payments&download=csv");
console.log(JSON.stringify({
  login: login.status,
  client: client?.publicId,
  order: order?.publicId,
  paymentCreate: payment.status,
  paymentId: payment.payload.publicId,
  paymentRecord: recorded.status,
  paymentStatus: recorded.payload.status,
  taskCreate: task.status,
  taskId: task.payload.publicId,
  reportCsv: report.status,
  reportBytes: report.payload.bytes,
}, null, 2));
