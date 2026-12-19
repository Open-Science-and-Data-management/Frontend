// Creates the e2e accounts on a fresh backend: a researcher and a committee
// member of the same institution. Runs inside the backend container, which
// reaches the backend on localhost and Postgres as "db".
// The committee role can't be signed up for, so it's set in the database,
// as the backend's own e2e tests do.
import pg from "pg";

const base = "http://localhost:3000";
const password = "e2e-passw0rd";
const person = (username, name) => ({
  account_type: "institutional",
  name,
  surname: "E2E",
  email: `${username}@example.edu`,
  organization: "E2E University",
  username,
  password,
  confirm_password: password,
});

for (const [username, name] of [
  ["e2e-researcher", "Researcher"],
  ["e2e-committee", "Committee"],
]) {
  const res = await fetch(`${base}/users`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(person(username, name)),
  });
  if (res.status !== 201) {
    console.error(`sign-up ${username}: ${res.status} ${await res.text()}`);
    process.exit(1);
  }
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rowCount } = await client.query(
  "update users set role = 'committee' where username = 'e2e-committee'",
);
await client.end();
if (rowCount !== 1) {
  console.error("couldn't make e2e-committee a committee member");
  process.exit(1);
}
console.log("e2e accounts ready");
