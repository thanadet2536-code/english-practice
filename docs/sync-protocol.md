# โปรโตคอลสื่อสาร Muse <-> แอป English Practice

Muse เป็นผู้ส่งข้อมูลเข้าแอปผ่านไฟล์ content pack บน Cloudflare R2 แอปเป็นฝ่ายดึงข้อมูลเมื่อเปิดแอปหรือกดปุ่มซิงก์ ไม่ใช่การ push เข้าเครื่องโดยตรง และผู้ใช้สามารถส่งผลฝึกกลับให้ Muse ได้ทั้งแบบส่งออกเอง (คัดลอก/แชร์สรุปภาษาไทย + JSON) และแบบซิงก์อัตโนมัติผ่าน endpoint ส่วนตัวที่ตั้งค่าเองได้

---

## 1. ขาลง: Muse ส่งข้อมูลเข้าแอป (`content-pack.json`)

- **URL สาธารณะบน R2**: `https://updates.krusabai.com/english-practice/content-pack.json`
- **ต้นฉบับใน repo**: `content-pack.json` ที่ root — Muse แก้ไฟล์นี้ก่อน แล้วอัปขึ้น R2 โฟลเดอร์ `english-practice/` ทับไฟล์เดิม
- **วิธีดึงข้อมูลของแอป**:
  - บังคับ HTTPS เท่านั้น (`https://`)
  - ดึงแบบไม่ติดแคชด้วย cache-buster `?t=<timestamp>` และ header `Cache-Control: no-cache` (timeout 12 วินาที)
  - ตรวจ `schemaVersion === 1` และความถูกต้องของโครงสร้างทั้งหมดก่อนรับเข้าเครื่อง
  - **ซิงก์อัตโนมัติ**: อัปเดตเมื่อ `incoming.packVersion > cachedPackVersion` เท่านั้น
  - **ซิงก์ด้วยตนเอง (กดปุ่มซิงก์)**: สามารถบังคับรับซ้ำได้เมื่อ `incoming.packVersion >= cachedPackVersion` (แต่ไม่ดาวน์เกรดลงเวอร์ชันเก่า)
  - ถ้าดึงไม่ได้หรือออฟไลน์ แอปจะใช้แคชล่าสุดในเครื่องหรือข้อมูลตั้งต้นที่มากับแอป
- **วิธีรวมข้อมูลกับคลังตั้งต้นในแอป (`mergeContentWithPack`)**:
  - `coachMessage`, `ironRules`, `weeklyPlan`, `dailyTasks` แทนที่ของตั้งต้นเมื่อมีค่าไม่ว่าง
  - `questions` และ `speakingScenarios` รวมและตัดซ้ำตาม `id` (ถ้า `id` ซ้ำ ใช้ข้อมูลจาก pack ทับของเดิม ถ้าใหม่ให้ต่อท้าย)
  - `vocabulary` รวมและตัดซ้ำตาม `word` (ไม่สนตัวพิมพ์เล็ก/ใหญ่) และ `id` โดยถ้าไม่ได้ใส่ `id` แอปจะสร้างให้อัตโนมัติเป็น `vocab:<word.toLowerCase()>`
- **กฎสำคัญสำหรับฝั่ง Muse**:
  - ทุกครั้งที่แก้เนื้อหา ต้องเพิ่ม `packVersion` (+1) และอัปเดต `updatedAt` เสมอ
  - **ห้ามใส่ข้อมูลส่วนตัว API key หรือโทเคนใด ๆ ลง `content-pack.json`** เพราะไฟล์บน R2 และ repo เป็นสาธารณะ

### สคีมา `content-pack.json` (`ContentPack`)

```json
{
  "schemaVersion": 1,
  "packVersion": 2,
  "updatedAt": "2026-12-30T17:47:00+07:00",
  "coachMessage": "ข้อความจากโค้ชแสดงบนหน้าหลัก",
  "ironRules": [
    "ตรวจ 1 ต่อ 1: ทำข้อสอบ 1 ชั่วโมง ต้องตรวจละเอียดอย่างน้อย 1 ชั่วโมง",
    "จับเวลาทุกบล็อก โดยเฉพาะ Reading ห้ามซ้อมแบบไม่จับเวลา",
    "ทวนจุดผิดซ้ำ Day 3 / Day 7 / Day 14 จนกว่าจะปิดจุดผิดได้"
  ],
  "weeklyPlan": [
    {
      "week": 1,
      "focus": "วัดระดับและตั้งฐาน",
      "tasks": [
        "ทำ TOEIC Deep Diagnostic Test แบบจับเวลาจริง",
        "ตรวจละเอียดทุกข้อที่ผิดหรือเดา ใช้เวลาตรวจไม่น้อยกว่าเวลาทำ"
      ]
    }
  ],
  "dailyTasks": [
    {
      "id": "diagnostic-001",
      "title": "ทำชุด Diagnostic จับเวลาจริง",
      "type": "diagnostic",
      "minutes": 60,
      "reviewMinutes": 60
    }
  ],
  "vocabulary": [
    {
      "id": "vocab:allocate",
      "word": "allocate",
      "partOfSpeech": "v.",
      "meaningTh": "จัดสรร (งบประมาณ/ทรัพยากร)",
      "example": "Management will allocate additional funds to the training program.",
      "exampleTh": "ฝ่ายบริหารจะจัดสรรงบเพิ่มเติมให้โครงการอบรม",
      "toeicTipTh": "มักใช้คู่กับ funds, budget, resources"
    }
  ],
  "questions": [
    {
      "id": "pack-p5-001",
      "part": "part5",
      "prompt": "The regional manager asked all teams to submit their quarterly reports _____ Friday.",
      "choices": ["by", "until", "during", "between"],
      "answerIndex": 0,
      "explanationTh": "ใช้ by + กำหนดเส้นตาย (ภายในวันศุกร์)",
      "suggestedReason": "grammar",
      "ruleToRememberTh": "by = ภายในกำหนดส่ง, until = ทำต่อเนื่องจนถึง",
      "eliminationHintTh": "between ต้องมี 2 สิ่ง, during ใช้กับช่วงเหตุการณ์"
    }
  ],
  "speakingScenarios": [
    {
      "id": "pack-spk-001",
      "titleTh": "เลื่อนนัดประชุมกับลูกค้า",
      "contextTh": "ลูกค้าขอเลื่อนประชุมพรุ่งนี้ช่วงเช้า ให้เสนอเวลาใหม่ที่ชัดเจน",
      "category": "work",
      "turns": [
        {
          "id": "turn-1",
          "coachEn": "Could we move tomorrow's meeting to the afternoon?",
          "coachTh": "เราขอเลื่อนประชุมพรุ่งนี้ไปช่วงบ่ายได้ไหมครับ",
          "hintTh": "ตอบรับอย่างสุภาพและเสนอเวลา 2:00 PM",
          "sampleAnswerEn": "Sure, we can reschedule it to 2:00 PM tomorrow if that works for you.",
          "sampleAnswerTh": "ได้เลยครับ เราเลื่อนไปเป็นพรุ่งนี้บ่ายสองโมงได้ถ้าคุณสะดวก",
          "keyPhrases": ["reschedule", "2:00 PM", "works for you"],
          "timeLimitSec": 30
        }
      ]
    }
  ]
}
```

ฟิลด์บังคับ / ทางเลือกของแต่ละรายการ:
- `vocabulary[]`: บังคับ `word`, `meaningTh`, `example` | ทางเลือก `id` (หากเว้นไว้จะ normalize เป็น `vocab:<word.toLowerCase()>`), `partOfSpeech`, `exampleTh`, `toeicTipTh`
- `questions[]`: บังคับ `id`, `part` (`"part5" | "part6" | "part7" | "listening"`), `prompt`, `choices` (อย่างน้อย 2 ตัวเลือก), `answerIndex` (จำนวนเต็มภายในช่วง `choices`), `explanationTh` | ทางเลือก `passageId`, `passageTitle`, `passageText`, `audioScript`, `clozeAnswer`, `suggestedReason` (`"vocab" | "grammar" | "time" | "careless"`), `ruleToRememberTh`, `eliminationHintTh`, `isDiagnostic`
- `speakingScenarios[]` (ทางเลือก): บังคับ `id`, `titleTh`, `contextTh`, `category` (`"work" | "toeic" | "travel" | "daily"`), `turns[]` (อย่างน้อย 1 turn ที่มี `id`, `coachEn`, `coachTh`, `hintTh`, `sampleAnswerEn`, `sampleAnswerTh`, `keyPhrases`, `timeLimitSec > 0`)

---

## 2. ขาขึ้น: แอปส่งผลกลับให้ Muse (`MuseExportPayload`)

ผู้ใช้สามารถกดปุ่มส่งออกข้อมูลเพื่อคัดลอกหรือส่งผ่าน Android Share Sheet ได้ในรูปแบบข้อความรวม:
1. **สรุปภาษาไทยกระชับ** (เป้าหมายคะแนน, วันสอบ, เวลาว่างต่อวัน, ผล Diagnostic แยกพาร์ต, สถิติ 5 รอบล่าสุดพร้อมสถานะตรวจ 1:1, จำนวนจุดผิดค้างทวน/ปิดแล้วและสาเหตุที่ผิดบ่อยสุด, สถานะคำศัพท์, และสรุปการฝึกพูด)
2. คั่นด้วยบรรทัด `--- JSON สำหรับ Muse ---`
3. ตามด้วย JSON ตามสคีมา `MuseExportPayload`

### สคีมา `MuseExportPayload`

```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-12-30T18:00:00.000Z",
  "settings": {
    "targetScore": 750,
    "examDate": "2027-03-15",
    "dailyMinutes": 90
  },
  "diagnostic": {
    "completedAt": "2026-12-30T17:30:00.000Z",
    "sessionId": "sess-001",
    "totalCorrect": 18,
    "totalQuestions": 25,
    "estimatedToeicReading": 345,
    "part5Correct": 11,
    "part5Total": 15,
    "readingCorrect": 7,
    "readingTotal": 10,
    "guessedCount": 4,
    "examSeconds": 1500,
    "reviewSeconds": 1620,
    "hardestPart": "part7",
    "mostGuessedPart": "part5"
  },
  "sessions": [
    {
      "id": "sess-001",
      "date": "2026-12-30",
      "startedAt": "2026-12-30T16:30:00.000Z",
      "finishedAt": "2026-12-30T17:30:00.000Z",
      "type": "diagnostic",
      "titleTh": "Diagnostic Test",
      "examSeconds": 1500,
      "reviewSeconds": 1620,
      "reviewRatioMet": true,
      "correctCount": 18,
      "totalCount": 25,
      "scorePercent": 72,
      "guessedCount": 4,
      "partBreakdown": {
        "part5": { "correct": 11, "total": 15, "guessed": 3 },
        "part7": { "correct": 7, "total": 10, "guessed": 1 }
      },
      "hardestPart": "part7",
      "notesTh": "อ่าน Part 7 ช่วงท้ายเกือบไม่ทัน"
    }
  ],
  "errorLog": [
    {
      "id": "err-001",
      "questionId": "diag-p5-03",
      "createdDate": "2026-12-30",
      "sourceSet": "diagnostic",
      "part": "part5",
      "wasGuessed": false,
      "wasWrong": true,
      "selectedIndex": 2,
      "reason": "grammar",
      "causeNoteTh": "สับสน preposition",
      "ruleToRememberTh": "by ใช้กับ deadline",
      "eliminationStrategyTh": "ตัดตัวเลือกที่ใช้กับช่วงเวลาออกก่อน",
      "spentSeconds": 42,
      "stage": "day3",
      "day3Date": "2027-01-02",
      "day3Result": "pending",
      "day7Date": "2027-01-06",
      "day7Result": "pending",
      "day14Date": "2027-01-13",
      "day14Result": "pending",
      "nextDueDate": "2027-01-02",
      "closed": false,
      "closedAt": null,
      "lapses": 0
    }
  ],
  "vocabularyState": [
    {
      "word": "allocate",
      "status": "reviewing",
      "stage": "day3",
      "day3Date": "2027-01-02",
      "day7Date": "2027-01-06",
      "day14Date": "2027-01-13",
      "nextDueDate": "2027-01-02",
      "lastReviewedAt": "2026-12-30T17:45:00.000Z",
      "lapses": 1
    }
  ],
  "speakingSummary": {
    "totalPracticed": 6,
    "avgAccuracyPercent": 84,
    "lastPracticedAt": "2026-12-30T17:50:00.000Z",
    "weakPhrases": ["reschedule", "follow up"]
  }
}
```

### ข้อกำหนดด้านความปลอดภัยของข้อมูลส่งออก

- แอปสร้าง `MuseExportPayload` แบบ whitelist เฉพาะฟิลด์ด้านบนเท่านั้น
- **ห้ามและไม่มีทางรวมข้อมูลความลับในเครื่อง (`LocalSecrets`)** ได้แก่ `syncEndpointUrl`, `syncAuthToken`, `geminiApiKey` รวมถึง `cachedContentPack` หรือการตั้งค่า UI ส่วนตัว (`themeMode`, `ttsRate`) ลงใน JSON ที่ส่งออกหรือส่งขึ้น endpoint

---

## 3. ซิงก์อัตโนมัติผ่าน Custom Endpoint (ทางเลือกเสริม)

ผู้ใช้สามารถตั้งค่า endpoint ของตัวเองได้ในหน้าตั้งค่า (ค่าเริ่มต้นว่าง = ปิดไว้ ส่งออกเองผ่านแชท/Share Sheet เท่านั้น) โดยข้อมูล `syncEndpointUrl` และ `syncAuthToken` เก็บแยกในเครื่องเท่านั้น (`LocalSecrets`)

### สัญญา HTTP

- **Method & URL**: `POST <syncEndpointUrl>` — บังคับเป็น `https://` เท่านั้น (ค่าว่างถือว่าปิดการใช้งาน)
- **Request Headers**:
  - `Content-Type: application/json`
  - `X-Idempotency-Key: <unique-idempotency-key>` — ใช้ป้องกันการบันทึกซ้ำฝั่งเซิร์ฟเวอร์เมื่อแอปส่งซ้ำจากคิวออฟไลน์
  - `Authorization: Bearer <syncAuthToken>` — ส่งเฉพาะเมื่อผู้ใช้ตั้งค่า `syncAuthToken` ไม่ว่าง
- **Request Body**: JSON ของ `MuseExportPayload` ตามสคีมาในหัวข้อ 2
- **Expected Response**: HTTP `2xx` (`200`, `201`, `202`, `204`) ถือว่าส่งสำเร็จ
- **Timeout**: 12 วินาทีต่อรายการ

### นโยบายคิวออฟไลน์และการส่งซ้ำ (Offline Retry Queue)

- เมื่อฝึกจบรอบหรือผู้ใช้กดซิงก์ แอปจะเพิ่มรายการเข้าคิว (`UplinkQueueItem`) พร้อม `idempotencyKey`, `createdAt`, `payload`, `attempts`
- จำกัดขนาดคิวสูงสุด **10 รายการล่าสุด** (`maxItems = 10`) เพื่อไม่ให้พื้นที่เครื่องโตเกินจำเป็น
- ส่งตามลำดับ FIFO (`flushUplinkQueue`):
  - รายการที่ได้รับ `2xx` จะถูกลบออกจากคิวและบันทึก `lastSyncedAt`
  - หากเน็ตหลุด timeout หรือได้รหัสไม่ใช่ `2xx` แอปจะคงรายการนั้น (พร้อมเพิ่ม `attempts + 1`) และรายการถัดไปทั้งหมดไว้ในคิว เพื่อลองส่งซ้ำเมื่อเชื่อมต่อได้ใหม่
  - หาก `syncEndpointUrl` ว่างอยู่ คิวจะไม่ถูกส่งและไม่เกิด error

---

## 4. โหมดฝึกพูด AI Free-Talk แบบ BYOK (ทางเลือกเสริม)

- ไม่มี API key ฝังในโค้ดหรือ APK เด็ดขาด
- ผู้ใช้สามารถกรอก Gemini API Key ของตนเองได้ในหน้าตั้งค่า (เก็บเฉพาะในเครื่องภายใต้ `LocalSecrets.geminiApiKey`)
- แอปเรียก `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent` โดยส่งคีย์ผ่าน header `x-goog-api-key` เท่านั้น และร้องขอผลลัพธ์ JSON (`replyEn`, `replyTh`, `recastEn`, `tipTh`)

---

## 5. อัปเดตตัวแอปแยกผ่าน R2 (`latest.json`)

การอัปเดตตัวแอปแยกจาก `content-pack.json` โดยสมบูรณ์ เพื่อไม่ต้องออก APK ใหม่เมื่อแก้เฉพาะแผนหรือโจทย์

- **URL Manifest**: `https://updates.krusabai.com/english-practice/latest.json`
- **APK Cache ในเครื่อง**: `EnglishPractice-v<versionName>.apk`
- **ขั้นตอนตรวจสอบความปลอดภัย**:
  1. ดึง `latest.json` แบบไม่ติดแคช (`?t=<timestamp>`, `Cache-Control: no-cache`) และตรวจ HTTPS + สคีมา
  2. เทียบ `versionCode` กับเวอร์ชันที่ติดตั้ง (`manifest.versionCode > installed.versionCode` จึงถือว่ามีอัปเดต; บังคับอัปเดตเมื่อ `forceUpdate === true` หรือ `installed.versionCode < minSupportedVersionCode`)
  3. ดาวน์โหลด APK พร้อมรายงานความคืบหน้า และตรวจสอบ `sizeBytes` ให้ตรงทุกไบต์
  4. คำนวณ **SHA-256 แบบอ่านทีละชิ้น (incremental chunked)** เทียบกับ `manifest.sha256` หากไม่ตรงจะลบทิ้งทันทีและยกเลิกการติดตั้ง
  5. เปิดตัวติดตั้ง Android ผ่าน FileProvider content URI (`application/vnd.android.package-archive`) ซึ่ง Android จะตรวจชื่อแพ็กเกจ (`com.thanadet.englishpractice`) และลายเซ็น keystore ซ้ำอีกครั้ง

### สคีมา `latest.json` (`UpdateManifest`)

```json
{
  "versionName": "0.2.0",
  "versionCode": 2,
  "apkUrl": "https://updates.krusabai.com/english-practice/EnglishPractice-v0.2.0.apk",
  "sha256": "64-hex-lowercase-sha256-digest-of-the-apk-file-00000000000000000",
  "sizeBytes": 42150000,
  "releaseNotesTh": "เพิ่มคลังโจทย์และปรับปรุงโหมดฝึกพูด",
  "minSupportedVersionCode": 1,
  "forceUpdate": false,
  "publishedAt": "2026-12-30T19:00:00.000Z"
}
```
