#!/usr/bin/env node
// 初始化数据库并打印计数，方便第一次部署前自检。
import { openDatabase, DATABASE_PATH, SCHEMA_VERSION } from "../lib/db.js";

const db = openDatabase();
const runs = db.prepare("SELECT COUNT(*) AS n FROM runs").get().n;
const finished = db.prepare("SELECT COUNT(*) AS n FROM runs WHERE status = 'finished'").get().n;
const events = db.prepare("SELECT COUNT(*) AS n FROM events").get().n;
console.log(
  JSON.stringify({ database: DATABASE_PATH, schemaVersion: SCHEMA_VERSION, runs, finished, events }, null, 2)
);
db.close();