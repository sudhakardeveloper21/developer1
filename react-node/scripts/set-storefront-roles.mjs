import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config({ quiet: true });
const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  allowPublicKeyRetrieval: true,
});
const business = process.env.STOREFRONT_ORGANIZATION_NAME || "urban nexus";
const demo = process.env.DEMO_ORGANIZATION_NAME || "Content Club Demo";
await connection.query("UPDATE organizations SET storefront_role = 'none'");
const [businessResult] = await connection.query("UPDATE organizations SET storefront_role = 'business' WHERE name = ?", [business]);
const [demoResult] = await connection.query("UPDATE organizations SET storefront_role = 'demo' WHERE name = ?", [demo]);
const [rows] = await connection.query("SELECT name, storefront_role, status FROM organizations ORDER BY name");
console.log(JSON.stringify({
  businessUpdated: businessResult.affectedRows,
  demoUpdated: demoResult.affectedRows,
  organizations: rows,
}, null, 2));
await connection.end();
