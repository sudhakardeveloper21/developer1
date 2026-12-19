import dotenv from "dotenv";
import tls from "node:tls";

dotenv.config({ quiet: true });
const user = process.env.SMTP_USER || "";
const pass = process.env.SMTP_PASSWORD || "";
const appUrl = (process.env.APP_URL || "").replace(/\/$/, "");
if (!user || !pass) {
  console.log(JSON.stringify({ ok: false, error: "SMTP is not configured." }));
  process.exit(1);
}

function readUntil(socket, marker, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const timer = setTimeout(() => reject(new Error("IMAP timeout")), timeoutMs);
    const onData = (chunk) => {
      buffer += chunk.toString("utf8");
      if (buffer.includes(marker)) {
        clearTimeout(timer);
        socket.off("data", onData);
        resolve(buffer);
      }
    };
    socket.on("data", onData);
  });
}

const socket = tls.connect({ host: "imap.gmail.com", port: 993, servername: "imap.gmail.com" });
await new Promise((resolve, reject) => {
  socket.once("secureConnect", resolve);
  socket.once("error", reject);
});
await readUntil(socket, "OK");
socket.write(`a1 LOGIN ${JSON.stringify(user)} ${JSON.stringify(pass)}\r\n`);
const login = await readUntil(socket, "a1 ");
if (!login.includes("a1 OK")) {
  socket.end();
  console.log(JSON.stringify({ ok: false, imapLogin: false }));
  process.exit(1);
}
socket.write("a2 SELECT INBOX\r\n");
await readUntil(socket, "a2 ");
socket.write('a3 SEARCH SUBJECT "Subscription Request Received"\r\n');
const confirmationSearch = await readUntil(socket, "a3 ");
socket.write('a4 SEARCH SUBJECT "Activate Your Content Club Account"\r\n');
const activationSearch = await readUntil(socket, "a4 ");
const confirmationIds = (confirmationSearch.match(/\* SEARCH([^\r\n]*)/) || ["", ""])[1].trim().split(/\s+/).filter(Boolean);
const activationIds = (activationSearch.match(/\* SEARCH([^\r\n]*)/) || ["", ""])[1].trim().split(/\s+/).filter(Boolean);
let activationUsesAppUrl = false;
if (activationIds.length) {
  const last = activationIds[activationIds.length - 1];
  socket.write(`a5 FETCH ${last} (BODY.PEEK[TEXT])\r\n`);
  const fetched = await readUntil(socket, "a5 ");
  activationUsesAppUrl = fetched.includes(`${appUrl}/activate/`);
}
socket.write("a6 LOGOUT\r\n");
socket.end();
console.log(JSON.stringify({
  ok: confirmationIds.length > 0 && activationIds.length > 0 && activationUsesAppUrl,
  confirmationFound: confirmationIds.length > 0,
  activationFound: activationIds.length > 0,
  activationUsesAppUrl,
}));
if (!(confirmationIds.length > 0 && activationIds.length > 0 && activationUsesAppUrl)) process.exit(1);
