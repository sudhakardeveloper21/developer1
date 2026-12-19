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
const [counters] = await connection.query("SELECT name, value FROM sequence_counters");
const [leads] = await connection.query("SELECT public_id FROM leads ORDER BY public_id DESC LIMIT 10");
const [apps] = await connection.query("SELECT public_id FROM subscription_applications ORDER BY public_id DESC LIMIT 10");
console.log(JSON.stringify({ counters, leads, apps }, null, 2));
await connection.end();
