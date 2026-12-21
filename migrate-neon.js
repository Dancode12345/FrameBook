const { DatabaseSync } = require("node:sqlite");
const assert = require("node:assert/strict");

function readSource(file) {
  const sql = new DatabaseSync(file, { readOnly: true });
  try {
    sql.exec("BEGIN");
    assert.equal(
      sql.prepare("PRAGMA integrity_check").get().integrity_check,
      "ok",
    );
    const data = JSON.parse(
      sql.prepare("SELECT data FROM state WHERE id=1").get().data,
    );
    const accounts = sql
      .prepare("SELECT uid,email,salt,hash FROM accounts ORDER BY uid")
      .all();
    const owner = sql
      .prepare("SELECT uid FROM site_owner WHERE id=1")
      .get()?.uid;
    assert.equal(data.users.length, accounts.length);
    for (const [i, a] of accounts.entries()) {
      const user = data.users[i];
      assert.equal(a.uid, i);
      assert.equal(user.id, i);
      assert.equal(user.login, a.email);
      assert.equal(a.hash.length, 64);
      if (/^demo[0-7]@frame\.test$/i.test(a.email)) user.locked = true;
    }
    assert.ok(data.users[owner] && !data.users[owner].locked);
    const covers = sql.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='fb_covers'").get()
      ? sql.prepare("SELECT * FROM fb_covers").all() : [];
    return { data, accounts, owner, covers };
  } finally {
    sql.close();
  }
}

async function transfer(client, src, commit = false) {
  const { data, accounts, owner } = src;
  await client.query("BEGIN");
  try {
    // Never replace an existing installation.
    for (const ddl of `
      CREATE TABLE fb_accounts(uid integer PRIMARY KEY,email text UNIQUE NOT NULL,salt text NOT NULL,hash bytea NOT NULL);
      CREATE TABLE fb_state(id integer PRIMARY KEY CHECK(id=1),data jsonb NOT NULL,owner_uid integer NOT NULL REFERENCES fb_accounts(uid));
      CREATE TABLE fb_sessions(token text PRIMARY KEY,uid integer NOT NULL REFERENCES fb_accounts(uid),expires timestamptz NOT NULL);
    `
      .split(";")
      .filter((s) => s.trim()))
      await client.query(ddl);
    for (const image of src.covers || [])
      await require("./offer-images").saveCover(client, [image.offer_id, image.token, Buffer.from(image.image)]);
    for (const a of accounts)
      await client.query("INSERT INTO fb_accounts VALUES($1,$2,$3,$4)", [
        a.uid,
        a.email,
        a.salt,
        Buffer.from(a.hash),
      ]);
    await client.query("INSERT INTO fb_state VALUES(1,$1,$2)", [
      JSON.stringify(data),
      owner,
    ]);
    const result = (
      await client.query("SELECT data,owner_uid FROM fb_state WHERE id=1")
    ).rows[0];
    assert.deepEqual(result.data, data);
    assert.equal(result.owner_uid, owner);
    const rows = (await client.query("SELECT * FROM fb_accounts ORDER BY uid"))
      .rows;
    assert.equal(rows.length, accounts.length);
    rows.forEach((row, i) => {
      const a = accounts[i];
      assert.deepEqual(
        { ...row, hash: Buffer.from(row.hash) },
        { ...a, hash: Buffer.from(a.hash) },
      );
    });
    await client.query(commit ? "COMMIT" : "ROLLBACK");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  }
}
function pool() {
  require("dotenv").config({ quiet: true });
  const url = new URL(process.env.DATABASE_URL);
  if (
    !url.hostname.endsWith(".neon.tech") ||
    url.searchParams.get("sslmode") !== "verify-full"
  )
    throw Error("DATABASE_URL");
  return new (require("pg").Pool)({
    connectionString: url.href,
    max: 5,
    connectionTimeoutMillis: 15000,
  });
}
async function main() {
  const src = readSource("framebook.db");
  const write = process.argv[2] === "--apply";
  console.log(
    "Tài khoản:",
    src.accounts.length,
    "Lịch:",
    src.data.jobs.length,
    "Thu chi:",
    src.data.cash.length,
    "Admin: OK",
  );
  const db = pool();
  try {
    const client = await db.connect();
    try {
      console.log(
        "Máy chủ:",
        new URL(process.env.DATABASE_URL).hostname,
        "Database:",
        (await client.query("SELECT current_database() AS name")).rows[0].name,
      );
      await transfer(client, src, write);
      console.log(
        write ? "ĐÃ LƯU VÀ ĐỐI CHIẾU" : "CHẠY THỬ THÀNH CÔNG — ĐÃ HOÀN TÁC",
      );
    } finally {
      client.release();
    }
  } finally {
    await db.end();
  }
}
if (require.main === module)
  main().catch((e) => {
    console.error(
      e.code === "42P07"
        ? "Bảng đã tồn tại. Dừng để tránh ghi đè."
        : "Lỗi chuyển dữ liệu: " +
            (e.code || "Kiểm tra cấu hình và dữ liệu SQLite"),
    );
    process.exitCode = 1;
  });
module.exports = { readSource, transfer, pool };
