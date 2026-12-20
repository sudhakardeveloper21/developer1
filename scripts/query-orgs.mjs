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
const [users] = await connection.query(`
  SELECT u.email, u.role, o.name AS org
  FROM users u
  LEFT JOIN administrator_profiles a ON a.user_id = u.id
  LEFT JOIN employee_profiles e ON e.user_id = u.id
  LEFT JOIN client_profiles cl ON cl.user_id = u.id
  LEFT JOIN organizations o ON o.id = COALESCE(a.organization_id, e.organization_id, cl.organization_id)
  ORDER BY u.role, u.email
`);
const [apps] = await connection.query("SELECT public_id, status, email FROM subscription_applications ORDER BY created_at DESC LIMIT 10");
const [packages] = await connection.query("SELECT slug, publication_status, homepage_visible FROM packages ORDER BY slug");
console.log(JSON.stringify({ users, apps, packages }, null, 2));
await connection.end();
