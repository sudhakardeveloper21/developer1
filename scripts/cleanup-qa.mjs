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

const [applications] = await connection.query(`
  SELECT id, public_id, lead_id, client_id, subscription_id, email
  FROM subscription_applications
  WHERE email LIKE 'qa.demo.%@demo.contentclub.example'
     OR email LIKE '%+ccqa%@%'
     OR full_name IN ('Demo QA Applicant', 'Owner QA Applicant')
`);

let removed = 0;
for (const application of applications) {
  await connection.query("UPDATE subscription_applications SET client_id = NULL, subscription_id = NULL WHERE id = ?", [application.id]);
  if (application.subscription_id) {
    await connection.query("DELETE FROM payment_records WHERE subscription_id = ?", [application.subscription_id]);
    await connection.query("DELETE FROM subscriptions WHERE id = ?", [application.subscription_id]);
  }
  if (application.client_id) {
    const [clients] = await connection.query("SELECT id, user_id, company_name FROM client_profiles WHERE id = ?", [application.client_id]);
    const client = clients[0];
    if (client && ["Demo QA Co", "Owner QA Co"].includes(client.company_name)) {
      await connection.query("DELETE FROM payment_records WHERE client_id = ?", [client.id]);
      await connection.query("DELETE FROM in_app_notifications WHERE recipient_id = ?", [client.user_id]);
      await connection.query("DELETE FROM account_invitations WHERE user_id = ?", [client.user_id]);
      await connection.query("DELETE FROM client_profiles WHERE id = ?", [client.id]);
      await connection.query("DELETE FROM users WHERE id = ? AND email = ?", [client.user_id, application.email]);
    }
  }
  await connection.query("DELETE FROM in_app_notifications WHERE related_public_id = ?", [application.public_id]);
  await connection.query("DELETE FROM subscription_applications WHERE id = ?", [application.id]);
  if (application.lead_id) {
    await connection.query("DELETE FROM leads WHERE id = ? AND email = ?", [application.lead_id, application.email]);
  }
  removed += 1;
}

await connection.end();
console.log(JSON.stringify({ ok: true, removed }));
