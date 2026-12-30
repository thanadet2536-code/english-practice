# English Practice

repo กลางสำหรับให้ AI วางแผน ติดตาม และปรับการเรียนภาษาอังกฤษให้เก่งขึ้นจริงและวัดผลได้ โดยมีแผนเตรียมสอบ TOEIC แบบเข้ม 8 สัปดาห์เป็นแกนหลัก พร้อมแอป Android (`com.thanadet.englishpractice`) ที่ฝังกฎเหล็ก 3 ข้อ ซิงก์สองทางกับ Muse และอัปเดตผ่าน Cloudflare R2

คำสั่งสำหรับ AI โค้ชอยู่ใน `docs/ai-coach-instructions.md` และโปรโตคอลซิงก์อยู่ใน `docs/sync-protocol.md`

## กฎเหล็ก 3 ข้อของแผนเข้ม

1. **กฎตรวจ 1 ต่อ 1 (Review Ratio)** — ทำข้อสอบ 1 ชั่วโมง ต้องใช้เวลาตรวจละเอียดอย่างน้อย 1 ชั่วโมง การทำโจทย์ใหม่ไปเรื่อย ๆ โดยไม่แกะสาเหตุที่ผิดจะทำให้คะแนนตันไวที่สุด
2. **กฎจับเวลาทุกบล็อก** — ห้ามซ้อม Reading แบบไม่จับเวลา เพราะศัตรูอันดับหนึ่งของ TOEIC ไม่ใช่ความยากของภาษา แต่คือแรงกดดันด้านเวลา
3. **กฎทวนซ้ำ 3 จังหวะ (Day 3 / Day 7 / Day 14)** — ทุกจุดผิดที่จดลงตารางบันทึกจุดผิดจะต้องถูกดึงกลับมาออกโจทย์ทดสอบซ้ำตามรอบ เพื่อให้มั่นใจว่าไม่ตกหลุมพรางเดิมซ้ำสอง

## ขั้นตอนเริ่มแผน

1. ทำชุด TOEIC Deep Diagnostic Test แบบจับเวลาจริง
2. ส่งผลคะแนน พร้อมบอกพาร์ตที่รู้สึกตึงมือ เป้าหมายคะแนนที่ต้องการ และเวลาว่างจริงต่อวัน โดยใช้ปุ่มส่งออกในแอปหรือแบบฟอร์มใน `templates/diagnostic-report-template.txt`
3. วิเคราะห์ผลรายพาร์ต แล้วปรับน้ำหนักแผน 8 สัปดาห์ให้เข้ากับจุดอ่อนและเวลาจริง
4. บันทึกทุกจุดผิดลงตาราง (อัตโนมัติในแอป หรือใช้หัวตารางใน `templates/error-log-template.csv`)
5. ทวนจุดผิดซ้ำใน Day 3, Day 7 และ Day 14 จนกว่าจะปิดจุดผิดได้

## โครงสร้างโฟลเดอร์

- `src/` — ซอร์สโค้ดแอป Android (React Native / Expo TypeScript: ตรรกะฝึก, คลังโจทย์, ซิงก์ Muse, ตัวอัปเดต R2, หน้าจอ UI)
- `assets/` — ฟอนต์ภาษาไทย เสียงเตือน และไอคอน/ภาพเปิดแอป (`icon.png`, `adaptive-icon.png`, `splash-icon.png`)
- `android/` — โปรเจกต์ Android Gradle (`com.thanadet.englishpractice`, ไม่มีไฟล์ keystore ใน repo)
- `scripts/` — สคริปต์สร้างไอคอน (`gen-icons.mjs`) และปล่อยอัปเดตขึ้น R2 (`release-r2.mjs`)
- `.github/workflows/` — GitHub Actions workflows (`release-apk.yml` สำหรับ build/เซ็น/ปล่อย APK และ `sync-content-pack.yml` สำหรับตรวจและซิงก์ `content-pack.json` ขึ้น R2 จากคลาวด์)
- `content-pack.json` — แผน ข้อความโค้ช โจทย์ และคำศัพท์ชุดตั้งต้นสำหรับอัปขึ้น R2 ให้แอปดึง
- `docs/` — คำสั่งสำหรับ AI โค้ช ใบสั่งงานสร้างแอป โปรโตคอลซิงก์สองทาง (`sync-protocol.md`) และคู่มือแก้/อัปเดตผ่านคลาวด์ (`CLOUD-WORKFLOW.md`)
- `diagnostic/` — ผลและบทวิเคราะห์ชุดวัดระดับเริ่มต้น
- `weekly-plan/` — แผนรายสัปดาห์หลังปรับตามผล Diagnostic
- `error-log/` — บันทึกจุดผิดและผลการทวนซ้ำ
- `progress/` — ตารางคะแนนและเวลาฝึกรายครั้ง
- `templates/` — แบบฟอร์มรายงานผลและหัวตารางบันทึกจุดผิด

## สถานะปัจจุบัน

- [x] ตั้งกฎเหล็ก 3 ข้อ
- [x] สร้าง repo สาธารณะและเอกสารตั้งต้น
- [x] สร้างแอป Android v0.1.0 ตามใบสั่งงานใน `docs/APP-SPEC-HANDOFF.md`:
  - ชุด Diagnostic 25 ข้อแต่งเอง (Part 5 15 ข้อ + Part 6/7 อ่านสั้น 10 ข้อ) จับเวลาจริง ทำเครื่องหมายข้อที่เดาได้ และมีช่วงตรวจ 1 ต่อ 1
  - บล็อกฝึกจับเวลาจริง (Timed Part 5 / Reading) ตัวจับเวลาเดินต่อแม้สลับแอป
  - ฝึกฟังด้วย TTS (Listening TTS) แบบเลือกความหมายและเติมคำ
  - บัตรคำศัพท์แกน TOEIC 45 คำ พร้อมระบบทวนซ้ำรอบ Day 3 / Day 7 / Day 14
  - โหมดฝึกพูดแบบ Hybrid (Mode A): On-Device Shadowing + Roleplay + Optional BYOK Gemini (ผู้ใช้กรอก API key เองเก็บในเครื่อง ไม่ฝังในแอป)
  - บันทึกจุดผิดอัตโนมัติ (Error Log) + คิวทวนซ้ำ Day 3 / Day 7 / Day 14
  - สื่อสารสองทางกับ Muse (ดึง `content-pack.json` จาก R2 + ส่งออก 1 แตะ + Optional Auto-Sync Endpoint)
  - ระบบตรวจและอัปเดต APK ในแอปผ่าน R2 (`latest.json` + ตรวจ SHA-256)
- [ ] ติดตั้งและทดสอบบนเครื่องมือถือจริง (**ยังไม่ได้ทดสอบบนมือถือจริง**)
- [ ] ทำ TOEIC Deep Diagnostic Test
- [ ] ส่งผลคะแนน พาร์ตที่ตึงมือ เป้าหมายคะแนน และเวลาว่างจริงต่อวัน
- [ ] ปรับแผน 8 สัปดาห์ตามผล Diagnostic

## วิธีส่งผลกลับให้ Muse และรับแผนใหม่ (2-Way Sync)

ดูรายละเอียดสคีมาครบถ้วนใน `docs/sync-protocol.md`

### 1. ส่งผลจากแอปให้ Muse แบบ 1 แตะ (1-Tap Export)

1. หลังทำ Diagnostic หรือจบบล็อกฝึก เปิดหน้า **ซิงก์ / ส่งผลให้ Muse** ในแอป
2. กดปุ่ม **ส่งออกให้ Muse** แล้วเลือก **แชร์ (Share Sheet)** หรือ **คัดลอก**
3. แอปจะสร้างชุดข้อมูลพร้อม **สรุปภาษาไทยสั้น ๆ** (เป้าหมายคะแนน, ผล Diagnostic แยกพาร์ต, 5 รอบล่าสุดเทียบเวลาทำกับเวลาตรวจ 1:1, สรุปจุดผิด/สาเหตุ/คิว Day 3-7-14, สถานะคำศัพท์และการพูด) แนบด้วย **JSON (`schemaVersion: 1`)**
4. นำไปวางในแชทให้ Muse วิเคราะห์ได้ทันที (หมายเหตุ: ข้อมูลลับในเครื่อง เช่น Auto-Sync endpoint, auth token และ Gemini API key จะ **ไม่** ถูกรวมในข้อมูลส่งออกเด็ดขาด)

### 2. ซิงก์อัตโนมัติผ่าน Endpoint ส่วนตัว (ทางเลือกเสริม — ปิดเป็นค่าเริ่มต้น)

1. หากตั้ง webhook/endpoint ส่วนตัวไว้ ให้เปิดหน้า **ตั้งค่า** ในแอปแล้วกรอก **Sync Endpoint URL** (ต้องเป็น `https://`) และ **รหัสซิงก์ (Sync Token)** ซึ่งจะเก็บในเครื่องเท่านั้น ไม่ถูก commit ลง repo
2. เมื่อเปิดใช้งาน แอปจะ `POST` payload ส่งออกไปยัง endpoint หลังฝึกจบหรือเมื่อกดซิงก์เอง พร้อมส่งหัวข้อ `X-Idempotency-Key` และ `Authorization: Bearer <token>`
3. หากไม่มีเน็ต รายการจะเข้าคิวออฟไลน์และลองส่งซ้ำให้อัตโนมัติเมื่อกลับมาออนไลน์

### 3. รับแผน โจทย์ คำศัพท์ และข้อความโค้ชใหม่จาก Muse (ขาลง R2)

1. เมื่อ Muse วิเคราะห์ผลแล้ว Muse จะแก้ไขไฟล์ `content-pack.json` ที่ root ของ repo โดย **เพิ่ม `packVersion` ขึ้นทีละ 1** และอัปเดต `updatedAt`
2. อัปโหลด `content-pack.json` ขึ้น Cloudflare R2 ที่ `school-apps-updates/english-practice/content-pack.json` โดยไม่กระทบ `latest.json`:
   ```powershell
   # ตรวจแบบ dry-run ก่อน (ค่าเริ่มต้น)
   node scripts/release-r2.mjs --content-pack-only ./content-pack.json

   # อัปโหลดจริงขึ้น R2
   node scripts/release-r2.mjs --content-pack-only ./content-pack.json --upload
   ```
3. เมื่อเปิดแอปหรือกดปุ่มซิงก์ แอปจะดึง `https://updates.krusabai.com/english-practice/content-pack.json` แบบไม่ติดแคช อัปเดตแผนรายสัปดาห์ งานรายวัน โจทย์ คำศัพท์ และข้อความโค้ชทันทีโดยไม่ต้องติดตั้ง APK ใหม่ และเก็บแคชไว้ใช้ตอนออฟไลน์

## การสร้างและเก็บ Keystore + ตั้งค่า GitHub Actions Secrets (ห้าม commit keystore ลง repo!)

> **คำเตือนสำคัญ:** ห้าม commit ไฟล์ `.keystore` หรือ `.jks` ลง repo สาธารณะเด็ดขาด (repo นี้ตั้ง `.gitignore` กันไว้แล้ว) ทุกเวอร์ชันอัปเดตของแอปต้องใช้ชื่อแพ็กเกจ **`com.thanadet.englishpractice`** และ **upload keystore เดิมเสมอ** หากเปลี่ยนชื่อแพ็กเกจหรือเปลี่ยนคีย์เซ็น Android จะปฏิเสธการติดตั้งทับ (signature mismatch) และต้องลบแอปเก่าทิ้งก่อน ซึ่งจะทำให้ข้อมูลฝึกและตารางจุดผิดในเครื่องหายหากไม่ได้สำรอง JSON ไว้

### 1. ที่เก็บ Keystore ที่แนะนำ (อยู่นอก repo)

- เก็บไฟล์ไว้ที่โฟลเดอร์ส่วนตัวนอก repo:
  `C:\Users\<username>\.android-keys\english-practice-upload.jks`
- สำรองไฟล์ `.jks` พร้อม alias และรหัสผ่านไว้ใน Password Manager หรือพื้นที่คลาวด์ที่เข้ารหัสอีกอย่างน้อย 1 ชุด (หากทำหายจะอัปเดตทับแอปเดิมไม่ได้)

### 2. คำสั่งสร้าง Keystore และแปลงเป็น Base64 (Windows PowerShell)

```powershell
# 1) สร้างโฟลเดอร์นอก repo และสร้าง upload keystore ใหม่ (กรอกรหัสผ่านให้จำ/จดเก็บไว้ให้ปลอดภัย)
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.android-keys" | Out-Null
keytool -genkeypair -v -storetype PKCS12 `
  -keystore "$env:USERPROFILE\.android-keys\english-practice-upload.jks" `
  -alias english-practice-upload `
  -keyalg RSA -keysize 2048 -validity 10000

# 2) แปลงไฟล์ keystore เป็นข้อความ Base64 (คัดลอกลงคลิปบอร์ดเพื่อวางใน GitHub Secrets)
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.android-keys\english-practice-upload.jks")) | Set-Clipboard

# หรือแสดงข้อความ Base64 บนหน้าจอ (แทนที่ <username> ด้วยชื่อผู้ใช้ Windows ของคุณ)
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\Users\<username>\.android-keys\english-practice-upload.jks"))
```

### 3. ตั้งค่า GitHub Actions Secrets

ไปที่ GitHub repo -> **Settings** -> **Secrets and variables** -> **Actions** -> **New repository secret** แล้วเพิ่ม:

**จำเป็นสำหรับการเซ็น Release APK (4 ตัว):**
1. `ENGLISHPRACTICE_UPLOAD_KEYSTORE_B64` — ข้อความ Base64 จากคำสั่งด้านบน
2. `ENGLISHPRACTICE_UPLOAD_STORE_PASSWORD` — รหัสผ่าน keystore
3. `ENGLISHPRACTICE_UPLOAD_KEY_ALIAS` — ชื่อ alias (เช่น `english-practice-upload`)
4. `ENGLISHPRACTICE_UPLOAD_KEY_PASSWORD` — รหัสผ่าน key (สำหรับ PKCS12 ใช้รหัสเดียวกับ store password)

**เสริมสำหรับให้อัตโนมัติอัปโหลดขึ้น Cloudflare R2 จาก GitHub Actions (2 ตัว):**
5. `CLOUDFLARE_API_TOKEN` — API Token ที่มีสิทธิ์เขียน R2 bucket `school-apps-updates`
6. `CLOUDFLARE_ACCOUNT_ID` — Cloudflare Account ID ของคุณ

หมายเหตุการทำงานของ CI (`.github/workflows/release-apk.yml`):
- หากติดแท็ก `v*` โดยยังไม่ได้ตั้งค่า keystore secrets workflow จะ **หยุดและแจ้ง error ทันที** เพื่อกันการปล่อย APK ที่เซ็นด้วยคีย์ชั่วคราว
- หากกดรันเอง (`workflow_dispatch`) โดยยังไม่มี keystore secrets workflow จะสร้าง APK แบบ `ephemeral-debug-ci-test` เพื่อตรวจว่า build ผ่านเท่านั้น และจะ **ข้ามการอัปขึ้น R2 และข้ามการสร้าง GitHub Release อัตโนมัติ**

## แก้ไขและอัปเดตผ่านคลาวด์ 100% (ไม่ต้องผ่านคอมพิวเตอร์)

ดูขั้นตอนเต็มใน `docs/CLOUD-WORKFLOW.md`

- **แก้เนื้อหาการเรียนผ่านคลาวด์ (`content-pack.json`):** แก้ไขและเพิ่ม `packVersion` บน GitHub Web / มือถือ / ให้ Muse commit ลง `main` → workflow `sync-content-pack.yml` จะตรวจสคีมาและอัปขึ้น R2 อัตโนมัติ (เมื่อใส่ `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` ใน GitHub Secrets)
- **แก้โค้ดแอปและปล่อย APK เวอร์ชันใหม่ผ่านคลาวด์:** แก้โค้ดบน GitHub Web (`github.dev`) / AI บนคลาวด์ แล้วเพิ่ม `expo.version` + `expo.android.versionCode` ใน `app.json` (CI ซิงก์เข้า `android/app/build.gradle` ให้อัตโนมัติ) แล้ว commit ลง `main` หรือกด **Run workflow** ในแท็บ Actions → GitHub Actions จะรันเทสต์ เซ็น APK ด้วย Release Keystore ถาวรใน GitHub Secrets ออก GitHub Release และอัปขึ้น R2 อัตโนมัติ

## คำสั่งพัฒนา ตรวจงาน และปล่อยอัปเดต R2 (`scripts/release-r2.mjs`)

```powershell
# ติดตั้ง dependencies
npm install

# รันเทสต์หน่วยและตรวจ TypeScript
npm test
npm run typecheck

# สร้างไอคอนและ splash screen ใหม่ทั้งหมด (PNG ล้วน ไม่ใช้ native deps)
node scripts/gen-icons.mjs

# ตรวจสร้าง dist-release/latest.json แบบ dry-run (ค่าเริ่มต้น: ไม่อัปโหลดจริง)
node scripts/release-r2.mjs `
  --apk .\EnglishPractice-v0.1.0.apk `
  --version 0.1.0 --version-code 1 `
  --notes "เปิดตัว English Practice v0.1.0"

# อัปโหลด APK + latest.json ขึ้น R2 จริง (อัป APK ก่อน -> content-pack -> latest.json สุดท้ายเสมอ)
node scripts/release-r2.mjs `
  --apk .\EnglishPractice-v0.1.0.apk `
  --version 0.1.0 --version-code 1 `
  --notes "เปิดตัว English Practice v0.1.0" `
  --content-pack .\content-pack.json `
  --upload

# อัปโหลดเฉพาะ content-pack.json (ไม่แตะ latest.json)
node scripts/release-r2.mjs --content-pack-only .\content-pack.json --upload
```

ปลายทางบน Cloudflare R2 (bucket `school-apps-updates`, public base `https://updates.krusabai.com`):
- APK: `english-practice/EnglishPractice-v<version>.apk` (`Cache-Control: public, max-age=31536000, immutable` — อัปไฟล์แรกเสมอ)
- Content Pack: `english-practice/content-pack.json` (`Cache-Control: no-cache`)
- Update Manifest: `english-practice/latest.json` (`Cache-Control: no-cache` — อัปไฟล์สุดท้ายเสมอ)
