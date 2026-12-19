import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { createRoleSession } from "./qa-session.mjs";

dotenv.config({ quiet: true });
const base = process.env.APP_URL || "http://127.0.0.1:3000";
const demoPassword = (fs.readFileSync(path.resolve("..", "demo_credentials.local"), "utf8").match(/^password=(.*)$/m) || [])[1] || "";

async function login(email) {
  const csrfRes = await fetch(`${base}/api/auth/csrf`);
  const csrfCookie = (csrfRes.headers.getSetCookie?.() || []).map((item) => item.split(";")[0]).join("; ");
  const csrf = await csrfRes.json();
  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: csrfCookie, "x-csrf-token": csrf.csrfToken },
    body: JSON.stringify({ email, password: demoPassword }),
  });
  const cookie = (loginRes.headers.getSetCookie?.() || []).map((item) => item.split(";")[0]).join("; ");
  return { status: loginRes.status, cookie, body: await loginRes.json() };
}

const results = [];
const admin = await createRoleSession("180030633cse@gmail.com");
for (const kind of ["csv", "pdf"]) {
  const response = await fetch(`${base}/api/admin/reports?kind=payments&download=${kind}`, { headers: { cookie: admin.cookie } });
  results.push({ name: `admin payments ${kind}`, ok: response.status === 200, status: response.status, bytes: (await response.arrayBuffer()).byteLength });
}

const roles = [
  ["studio@demo.contentclub.example", "/employee"],
  ["sales@demo.contentclub.example", "/employee"],
  ["account@demo.contentclub.example", "/employee"],
  ["producer@demo.contentclub.example", "/employee"],
  ["qa@demo.contentclub.example", "/employee"],
  ["coastal@demo.contentclub.example", "/client"],
];
for (const [email, portal] of roles) {
  const session = await login(email);
  results.push({ name: `login ${email}`, ok: session.status === 200 && session.body.portal === portal, status: session.status, portal: session.body.portal });
}

const client = await login("coastal@demo.contentclub.example");
for (const endpoint of ["/api/client/deliverables", "/api/client/contracts", "/api/client/payments"]) {
  const response = await fetch(`${base}${endpoint}`, { headers: { cookie: client.cookie } });
  const payload = await response.json();
  results.push({ name: endpoint, ok: response.status === 200, count: (payload.rows || []).length });
  const first = (payload.rows || [])[0];
  if (first?.publicId && endpoint !== "/api/client/payments") {
    const downloadPath = endpoint.includes("deliverables") ? `/api/client/deliverables/${first.publicId}/download` : `/api/client/contracts/${first.publicId}/download`;
    const download = await fetch(`${base}${downloadPath}`, { headers: { cookie: client.cookie } });
    results.push({ name: downloadPath, ok: download.status === 200, status: download.status, bytes: (await download.arrayBuffer()).byteLength });
  }
}

const failed = results.filter((row) => !row.ok);
console.log(JSON.stringify({ passed: results.length - failed.length, failed: failed.length, results }, null, 2));
if (failed.length) process.exit(1);
