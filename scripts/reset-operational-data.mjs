import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config({ quiet: true });

const BUSINESS_PREFIXES = ["LED", "APP", "CLT", "EMP", "DEP", "ROLE", "SUB", "ORD", "TSK", "PAY", "CON", "DEL"];
const RETAIN_TABLES = [
  "organizations",
  "users",
  "administrator_profiles",
  "services",
  "packages",
  "package_deliverables",
  "bundle_components",
  "sequence_counters",
  "_prisma_migrations",
];

function arg(name) {
  const prefix = `--${name}=`;
  const match = process.argv.find((item) => item.startsWith(prefix));
  if (match) return match.slice(prefix.length);
  return process.argv.includes(`--${name}`) ? "true" : "";
}

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
}

function isInside(root, candidate) {
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(candidate);
  const prefix = resolvedRoot.endsWith(path.sep) ? resolvedRoot : `${resolvedRoot}${path.sep}`;
  return resolved === resolvedRoot || resolved.startsWith(prefix);
}

async function tableCounts(connection) {
  const [tables] = await connection.query("SHOW TABLES");
  const key = Object.keys(tables[0] || { Tables_in_db: "Tables_in_db" })[0];
  const counts = {};
  for (const row of tables) {
    const table = row[key];
    const [result] = await connection.query(`SELECT COUNT(*) AS count FROM \`${table}\``);
    counts[table] = Number(result[0].count);
  }
  return counts;
}

async function main() {
  const execute = arg("execute") === "true";
  const executeFiles = arg("execute-files") === "true";
  const dryRun = !execute && !executeFiles;
  const database = requiredEnv("DB_NAME");
  const retainEmail = (arg("retain-email") || process.env.RETAIN_ADMIN_EMAIL || "").trim().toLowerCase();
  const backupPath = arg("backup");
  const confirm = arg("confirm");
  const expectedDatabase = arg("database") || database;
  const reportDir = arg("report-dir") || path.join(process.env.USERPROFILE || process.env.HOME || "", "ContentClubBackup", "clean-launch");
  fs.mkdirSync(reportDir, { recursive: true });

  if (expectedDatabase !== database) {
    throw new Error(`Refusing to run: --database=${expectedDatabase} does not match DB_NAME.`);
  }
  if (!retainEmail) throw new Error("Pass --retain-email for the primary Super Admin account.");
  if ((execute || executeFiles) && confirm !== "DELETE-OPERATIONAL-DATA") {
    throw new Error("Execution requires --confirm=DELETE-OPERATIONAL-DATA.");
  }
  if ((execute || executeFiles) && (!backupPath || !fs.existsSync(backupPath))) {
    throw new Error("Execution requires --backup pointing to a verified dump file.");
  }
  if ((execute || executeFiles) && backupPath) {
    const dump = fs.readFileSync(backupPath, "utf8");
    if (!dump.includes("CREATE TABLE") || !dump.includes("Dump completed")) {
      throw new Error("Backup file is not a verified completed dump.");
    }
  }
  if (execute && process.env.NODE_ENV === "production" && arg("production-approved") !== "true") {
    throw new Error("Production execution requires --production-approved=true after explicit owner approval.");
  }

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: requiredEnv("DB_USER"),
    password: requiredEnv("DB_PASSWORD"),
    database,
    multipleStatements: false,
    allowPublicKeyRetrieval: true,
  });

  const [identity] = await connection.query("SELECT DATABASE() AS db, @@hostname AS host");
  const [admins] = await connection.query(
    `SELECT u.id, u.email, u.role, u.account_status, u.is_active, u.first_name, u.last_name, u.phone, u.profile_image, u.password_hash, a.organization_id, o.name AS organization_name, o.storefront_role
     FROM users u
     JOIN administrator_profiles a ON a.user_id = u.id
     JOIN organizations o ON o.id = a.organization_id
     WHERE u.role = 'SUPER_ADMIN' AND LOWER(u.email) = ?`,
    [retainEmail],
  );
  const admin = admins[0];
  if (!admin) throw new Error("Retained Super Admin account was not found.");
  if (!admin.password_hash) throw new Error("Retained Super Admin password hash is missing.");

  const counts = await tableCounts(connection);
  const [users] = await connection.query("SELECT id, email, role FROM users");
  const retainUserIds = [admin.id];
  const deleteUsers = users.filter((row) => !retainUserIds.includes(row.id));
  const [organizations] = await connection.query("SELECT id, name, storefront_role FROM organizations");
  const retainOrgIds = organizations
    .filter((row) => row.id === admin.organization_id || row.storefront_role === "business" || row.name === (process.env.STOREFRONT_ORGANIZATION_NAME || "urban nexus"))
    .map((row) => row.id);
  const deleteOrgs = organizations.filter((row) => !retainOrgIds.includes(row.id));

  const [attachments] = await connection.query("SELECT id, stored_path, owner_user_id FROM attachments");
  const [deliverables] = await connection.query("SELECT id, stored_path FROM deliverables");
  const [payments] = await connection.query("SELECT id, proof_path, amount, amount_received, status FROM payment_records");
  const [contracts] = await connection.query("SELECT id, document_path FROM contracts");
  const [profiles] = await connection.query("SELECT id, email, profile_image FROM users");
  const uploadRoot = path.resolve(process.env.UPLOAD_DIR || "storage/private");
  const publicRoot = path.resolve(process.env.PUBLIC_UPLOAD_DIR || "storage/public");
  const retainFiles = new Set(
    profiles.filter((row) => row.id === admin.id && row.profile_image).map((row) => row.profile_image),
  );
  const fileCandidates = [
    ...attachments.map((row) => row.stored_path),
    ...deliverables.map((row) => row.stored_path),
    ...payments.map((row) => row.proof_path),
    ...contracts.map((row) => row.document_path),
    ...profiles.filter((row) => row.id !== admin.id).map((row) => row.profile_image),
  ].filter(Boolean);

  const deletionManifest = [];
  for (const stored of fileCandidates) {
    if (retainFiles.has(stored)) continue;
    const candidates = [
      path.resolve(stored),
      path.resolve(uploadRoot, stored),
      path.resolve(uploadRoot, String(stored).replace(/^private[\\/]/, "")),
      path.resolve(publicRoot, stored),
    ];
    const allowed = candidates.find((candidate) => (isInside(uploadRoot, candidate) || isInside(publicRoot, candidate)) && fs.existsSync(candidate));
    if (allowed) deletionManifest.push(allowed);
  }

  const genuinePayments = payments.filter((row) => Number(row.amount_received) > 0 && row.status === "paid");
  const report = {
    mode: dryRun ? "dry-run" : executeFiles ? "execute-files" : "execute",
    database: identity[0],
    retainedAdmin: {
      id: admin.id,
      email: admin.email,
      role: admin.role,
      status: admin.account_status,
      organizationId: admin.organization_id,
      organizationName: admin.organization_name,
      passwordHashPresent: true,
    },
    retainOrganizations: organizations.filter((row) => retainOrgIds.includes(row.id)),
    deleteOrganizations: deleteOrgs,
    retainTables: RETAIN_TABLES,
    counts,
    deleteUsers: deleteUsers.map((row) => ({ id: row.id, email: row.email, role: row.role })),
    retainUsers: users.filter((row) => retainUserIds.includes(row.id)).map((row) => ({ id: row.id, email: row.email, role: row.role })),
    genuineAccountingRecordsForReview: genuinePayments.map((row) => ({ id: row.id, amountReceived: row.amount_received, status: row.status })),
    sequenceReset: BUSINESS_PREFIXES,
    fileDeletionManifest: deletionManifest,
    notes: [
      "Prisma migration history is retained.",
      "System authentication roles are enum values and are not deleted.",
      "Internal UUID identifiers for the retained Super Admin are not changed.",
      "ALTER TABLE auto-increment resets are unnecessary because business tables use UUID primary keys.",
      "MySQL DDL is not used during cleanup; the operation stays transactional.",
    ],
  };

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const reportPath = path.join(reportDir, `reset-operational-data-${report.mode}-${stamp}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  if (dryRun) {
    console.log(JSON.stringify({ ok: true, mode: "dry-run", reportPath, deleteUsers: deleteUsers.length, deleteOrganizations: deleteOrgs.length, files: deletionManifest.length }, null, 2));
    await connection.end();
    return;
  }

  if (executeFiles) {
    const manifestPath = arg("manifest");
    if (!manifestPath || !fs.existsSync(manifestPath)) throw new Error("File cleanup requires --manifest from a successful database cleanup.");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    if (!manifest.databaseCleanupSucceeded) throw new Error("Database cleanup has not been verified.");
    for (const file of manifest.fileDeletionManifest || []) {
      if (!isInside(uploadRoot, file) && !isInside(publicRoot, file)) {
        throw new Error(`Refusing to delete a path outside upload roots: ${file}`);
      }
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
    console.log(JSON.stringify({ ok: true, mode: "execute-files", deleted: (manifest.fileDeletionManifest || []).length }));
    await connection.end();
    return;
  }

  const archivePath = path.join(reportDir, `activity-logs-archive-${stamp}.json`);
  const [activity] = await connection.query("SELECT * FROM activity_logs");
  fs.writeFileSync(archivePath, JSON.stringify(activity, null, 2));

  await connection.beginTransaction();
  try {
    await connection.query("DELETE FROM revision_requests");
    await connection.query("DELETE FROM deliverables");
    await connection.query("DELETE FROM attachments");
    await connection.query("DELETE FROM task_comments");
    await connection.query("DELETE FROM task_assignment_history");
    await connection.query("DELETE FROM task_status_history");
    await connection.query("DELETE FROM tasks");
    await connection.query("DELETE FROM order_status_history");
    await connection.query("DELETE FROM time_logs");
    await connection.query("DELETE FROM credit_logs");
    await connection.query("DELETE FROM payment_records");
    await connection.query("DELETE FROM contracts");
    await connection.query("DELETE FROM orders");
    await connection.query("UPDATE subscription_applications SET client_id = NULL, subscription_id = NULL, lead_id = NULL");
    await connection.query("DELETE FROM subscriptions");
    await connection.query("DELETE FROM subscription_applications");
    await connection.query("DELETE FROM leads");
    await connection.query("DELETE FROM in_app_notifications");
    await connection.query("DELETE FROM activity_logs");
    await connection.query("UPDATE employee_profiles SET reporting_manager_id = NULL, department_id = NULL, job_role_id = NULL");
    await connection.query("UPDATE client_profiles SET assigned_account_manager_id = NULL");
    await connection.query("DELETE FROM employee_profiles");
    await connection.query("DELETE FROM client_profiles");
    await connection.query("DELETE FROM job_roles");
    await connection.query("DELETE FROM departments");
    await connection.query("DELETE FROM administrator_profiles WHERE user_id <> ?", [admin.id]);
    if (deleteUsers.length) {
      const ids = deleteUsers.map((row) => row.id);
      await connection.query(`DELETE FROM account_invitations WHERE user_id IN (${ids.map(() => "?").join(",")})`, ids);
      await connection.query(`DELETE FROM password_reset_grants WHERE user_id IN (${ids.map(() => "?").join(",")})`, ids);
      await connection.query(`DELETE FROM otp_challenges WHERE user_id IN (${ids.map(() => "?").join(",")}) OR user_id IS NULL`, ids);
      await connection.query(`DELETE FROM users WHERE id IN (${ids.map(() => "?").join(",")})`, ids);
    }
    await connection.query("DELETE FROM otp_challenges");
    await connection.query("DELETE FROM password_reset_grants WHERE user_id <> ?", [admin.id]);
    await connection.query("DELETE FROM account_invitations WHERE user_id <> ?", [admin.id]);
    await connection.query("DELETE FROM sessions");
    if (deleteOrgs.length) {
      await connection.query(`DELETE FROM organizations WHERE id IN (${deleteOrgs.map(() => "?").join(",")})`, deleteOrgs.map((row) => row.id));
    }
    for (const prefix of BUSINESS_PREFIXES) {
      await connection.query(
        "INSERT INTO sequence_counters (name, value) VALUES (?, 0) ON DUPLICATE KEY UPDATE value = 0",
        [prefix],
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  }

  const [remainingAdmins] = await connection.query("SELECT id, email, role FROM users WHERE role = 'SUPER_ADMIN'");
  const [remainingUsers] = await connection.query("SELECT COUNT(*) AS count FROM users");
  const [remainingEmployees] = await connection.query("SELECT COUNT(*) AS count FROM employee_profiles");
  const [remainingClients] = await connection.query("SELECT COUNT(*) AS count FROM client_profiles");
  const [remainingDepartments] = await connection.query("SELECT COUNT(*) AS count FROM departments");
  const [remainingRoles] = await connection.query("SELECT COUNT(*) AS count FROM job_roles");
  const [remainingOrders] = await connection.query("SELECT COUNT(*) AS count FROM orders");
  const [remainingTasks] = await connection.query("SELECT COUNT(*) AS count FROM tasks");
  const [remainingPackages] = await connection.query("SELECT COUNT(*) AS count FROM packages");
  const [remainingServices] = await connection.query("SELECT COUNT(*) AS count FROM services");
  const [remainingMigrations] = await connection.query("SELECT COUNT(*) AS count FROM _prisma_migrations");
  const [fk] = await connection.query(
    `SELECT COUNT(*) AS count
     FROM employee_profiles e
     LEFT JOIN users u ON u.id = e.user_id
     WHERE u.id IS NULL`,
  );
  if (remainingAdmins.length !== 1 || remainingAdmins[0].email.toLowerCase() !== retainEmail) {
    throw new Error("Cleanup verification failed: retained Super Admin mismatch.");
  }
  if (Number(remainingEmployees[0].count) !== 0 || Number(remainingClients[0].count) !== 0) {
    throw new Error("Cleanup verification failed: operational accounts remain.");
  }
  if (Number(remainingDepartments[0].count) !== 0 || Number(remainingRoles[0].count) !== 0) {
    throw new Error("Cleanup verification failed: departments or job roles remain.");
  }
  if (Number(remainingOrders[0].count) !== 0 || Number(remainingTasks[0].count) !== 0) {
    throw new Error("Cleanup verification failed: orders or tasks remain.");
  }
  if (Number(remainingPackages[0].count) === 0 || Number(remainingServices[0].count) === 0) {
    throw new Error("Cleanup verification failed: catalog records were removed.");
  }
  if (Number(remainingMigrations[0].count) === 0) {
    throw new Error("Cleanup verification failed: Prisma migration history is missing.");
  }
  if (Number(fk[0].count) !== 0) throw new Error("Cleanup verification failed: referential integrity issue.");

  const execution = {
    databaseCleanupSucceeded: true,
    retainedAdmin: { id: admin.id, email: admin.email },
    remainingUsers: Number(remainingUsers[0].count),
    archivePath,
    fileDeletionManifest: deletionManifest,
    reportPath,
  };
  const executionPath = path.join(reportDir, `reset-operational-data-execute-${stamp}.json`);
  fs.writeFileSync(executionPath, JSON.stringify(execution, null, 2));
  console.log(JSON.stringify({ ok: true, mode: "execute", executionPath, archivePath }, null, 2));
  await connection.end();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
