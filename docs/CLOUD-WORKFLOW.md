# คู่มือแก้ไขและอัปเดตแอปผ่านคลาวด์ 100% (ไม่ต้องผ่านคอมพิวเตอร์)

หลังจากตั้งค่า Release Keystore ถาวรไว้ใน GitHub Secrets ของ repo `thanadet2536-code/english-practice` แล้ว ทั้งคุณและ Muse (หรือ AI บนคลาวด์) สามารถแก้ไขเนื้อหา แก้โค้ดแอป และออกอัปเดตเข้ามือถือได้จากคลาวด์ทั้งหมดโดยไม่ต้องเปิดคอมพิวเตอร์อีกเลย

---

## 1. แก้เนื้อหาการเรียน (แผน โจทย์ คำศัพท์ บทพูด ข้อความโค้ช) — ไม่ต้องออก APK ใหม่

1. แก้ไขไฟล์ `content-pack.json` บน GitHub Web / GitHub Mobile / หรือสั่ง Muse แก้บนคลาวด์โดยตรง
2. **ต้องเพิ่ม `packVersion` ขึ้นทีละ 1** และอัปเดต `updatedAt` เสมอ (ห้ามลดเลข `packVersion`)
3. กด Commit ลงสาขา `main`
4. Workflow **`.github/workflows/sync-content-pack.yml`** จะทำงานอัตโนมัติ:
   - รันเทสต์ตรวจสคีมา `content-pack.json` (`content.test.ts` + `sync.test.ts`)
   - หากตั้งค่า `CLOUDFLARE_API_TOKEN` และ `CLOUDFLARE_ACCOUNT_ID` ใน GitHub Secrets ไว้แล้ว ระบบจะอัปไฟล์ขึ้น `https://updates.krusabai.com/english-practice/content-pack.json` อัตโนมัติทันที
   - บนมือถือ เปิดแอปหรือกดปุ่ม **ซิงก์** ก็จะได้รับแผนและโจทย์ชุดใหม่ทันที

---

## 2. แก้โค้ดแอปและปล่อย APK เวอร์ชันใหม่จากคลาวด์ 100%

สามารถแก้โค้ดใน `App.tsx`, `src/**` ผ่าน **GitHub Web (`github.dev`)**, **GitHub Mobile**, **GitHub Codespaces**, หรือ **AI Agent บนคลาวด์** ได้เลย จากนั้นสั่งปล่อยเวอร์ชันใหม่ด้วยวิธีใดวิธีหนึ่ง:

### วิธีที่ A (แนะนำ — อัตโนมัติเมื่อเพิ่มเวอร์ชันใน `app.json`)
1. เปิด `app.json` บน GitHub แล้วเพิ่มค่าแค่ 2 จุด (CI จะซิงก์ค่าเข้า `android/app/build.gradle` ให้อัตโนมัติตอน build):
   - `"version": "0.1.1"` (เพิ่มเลขเวอร์ชัน)
   - `"android": { "versionCode": 2 }` (ต้องสูงกว่าเวอร์ชันก่อนหน้าเสมอ)
2. Commit ลงสาขา `main`
3. Workflow **`.github/workflows/release-apk.yml`** จะตรวจจับว่า `versionCode` เพิ่มขึ้นแล้วรันอัตโนมัติ:
   - รัน `npm test` และ `npm run typecheck`
   - ดึง Release Keystore ถาวรจาก GitHub Secrets (`ENGLISHPRACTICE_UPLOAD_*`) มาเซ็น APK แพ็กเกจ `com.thanadet.englishpractice` เดิม (อัปเดตทับแอปเดิมในมือถือได้ทันทีโดยข้อมูลไม่หาย)
   - ตรวจลายเซ็นด้วย `apksigner verify --print-certs`
   - สร้าง **GitHub Release** (`v0.1.1`) พร้อมแนบ `EnglishPractice-v0.1.1.apk` และ `latest.json`
   - หากตั้งค่า `CLOUDFLARE_API_TOKEN` และ `CLOUDFLARE_ACCOUNT_ID` ใน GitHub Secrets ไว้แล้ว ระบบจะอัป **APK → `content-pack.json` → `latest.json`** ขึ้น Cloudflare R2 อัตโนมัติทันที
4. บนมือถือ เปิดแอป **English Practice** หรือกด **ตั้งค่า → ตรวจการอัปเดตแอป** แอปจะดาวน์โหลด ตรวจ SHA-256 และเปิดตัวติดตั้งอัปเดตทับได้ทันที

### วิธีที่ B (สั่งรันเองจากมือถือผ่าน GitHub Actions)
- เปิดแท็บ **Actions** → เลือก **Build & Release Android APK** → กด **Run workflow** → ใส่คำอธิบายเวอร์ชัน (`notes`) แล้วกดรัน (ค่าเริ่มต้น `upload_r2 = true`) หรือสร้างแท็ก `v0.1.1`

---

## 3. Secrets ที่ต้องมีใน GitHub Settings

ไปที่ **Settings → Secrets and variables → Actions** ของ repo `thanadet2536-code/english-practice`:

| Secret | สถานะ | หน้าที่ |
| --- | --- | --- |
| `ENGLISHPRACTICE_UPLOAD_KEYSTORE_B64` | ตั้งค่าแล้ว | คีย์เซ็น APK ถาวร (Base64) |
| `ENGLISHPRACTICE_UPLOAD_STORE_PASSWORD` | ตั้งค่าแล้ว | รหัสผ่าน keystore |
| `ENGLISHPRACTICE_UPLOAD_KEY_ALIAS` | ตั้งค่าแล้ว | ชื่อ alias (`englishpractice`) |
| `ENGLISHPRACTICE_UPLOAD_KEY_PASSWORD` | ตั้งค่าแล้ว | รหัสผ่าน key |
| `CLOUDFLARE_API_TOKEN` | เสริม (ใส่ครั้งเดียวเพื่อเปิด Auto-R2) | โทเคนอัปโหลดขึ้น R2 `school-apps-updates` |
| `CLOUDFLARE_ACCOUNT_ID` | เสริม (ใส่ครั้งเดียวเพื่อเปิด Auto-R2) | Account ID ของ Cloudflare |

> **ข้อควรระวังเรื่องความปลอดภัย:** ห้าม commit ไฟล์ `.jks`/`.keystore`, รหัสผ่าน, โทเคน หรือ API key ใด ๆ ลง repo สาธารณะเด็ดขาด และให้เก็บไฟล์สำรอง `.jks` + รหัสผ่านนอก repo ไว้อย่างน้อย 2 ที่เสมอ
