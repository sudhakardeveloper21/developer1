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
const [services] = await connection.query("SELECT slug, name, publication_status, homepage_visible FROM services ORDER BY sort_order");
const [orgs] = await connection.query("SELECT id, name, created_at FROM organizations ORDER BY created_at");
const [apps] = await connection.query(`
  SELECT a.public_id, a.status, o.name AS org
  FROM subscription_applications a
  JOIN organizations o ON o.id = a.organization_id
  ORDER BY a.created_at DESC
  LIMIT 15
`);
console.log(JSON.stringify({ services, orgs, apps }, null, 2));
await connection.end();
