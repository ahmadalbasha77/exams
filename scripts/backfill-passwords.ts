// تعبئة النسخة المشفّرة لكلمات سر الطلاب الحاليين من ملف الإكسل، حتى يقدر المعلم يعرضها.
//   npx tsx scripts/backfill-passwords.ts
// بيقرأ .data/students-passwords.xlsx، وبيتأكد إن كل كلمة سر بتطابق المحفوظة (bcrypt) قبل ما يكتبها.
// ما بيطبع ولا كلمة سر.

import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import { createClient } from "@supabase/supabase-js";
import { sealWith } from "../lib/password-box";

process.loadEnvFile?.(".env.local");
const FILE = ".data/students-passwords.xlsx";

async function main() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET مفقود في .env.local");
  const key = new TextEncoder().encode(secret);
  const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

  // الاسم ← كلمة السر من كل أوراق الملف (عمود الاسم وعمود كلمة السر حسب العناوين)
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(FILE);
  const fromFile = new Map<string, string>();
  wb.eachSheet((ws) => {
    let nameCol = 0;
    let passCol = 0;
    ws.eachRow((row) => {
      const cells = (row.values as unknown[]).map((v) => String(v ?? "").trim());
      if (!nameCol) {
        nameCol = cells.indexOf("الاسم");
        passCol = cells.indexOf("كلمة السر");
        if (nameCol <= 0) nameCol = 0;
        return;
      }
      const name = cells[nameCol];
      const pass = cells[passCol];
      if (name && pass) fromFile.set(name, pass);
    });
  });

  const { data: students, error } = await sb.from("students").select("id, full_name, password_hash, password_enc");
  if (error) throw new Error(error.message);

  let done = 0;
  let skipped = 0;
  const mismatch: string[] = [];
  const missing: string[] = [];
  for (const s of students) {
    if (s.password_enc) {
      skipped++;
      continue;
    }
    const pass = fromFile.get(s.full_name);
    if (!pass) {
      missing.push(s.full_name);
      continue;
    }
    if (!bcrypt.compareSync(pass, s.password_hash)) {
      mismatch.push(s.full_name);
      continue;
    }
    const { error: upErr } = await sb.from("students").update({ password_enc: sealWith(key, pass) }).eq("id", s.id);
    if (upErr) throw new Error(upErr.message);
    done++;
  }
  console.log(`انكتبت: ${done}، كانت موجودة: ${skipped}، مش بالملف: ${missing.length}، ما طابقت: ${mismatch.length}`);
  if (missing.length) console.log("مش بالملف:", missing.join("، "));
  if (mismatch.length) console.log("ما طابقت (كلمة السر انغيّرت بعد الملف):", mismatch.join("، "));
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
