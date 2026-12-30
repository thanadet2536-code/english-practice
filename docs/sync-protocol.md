# โปรโตคอลสื่อสาร Muse <-> แอป English Practice

Muse เป็นผู้ส่งข้อมูลเข้าแอปผ่านไฟล์ content pack บน R2 แอปเป็นฝ่ายดึงข้อมูลเมื่อเปิดแอปหรือกดปุ่มซิงก์ ไม่ใช่การ push เข้าเครื่องโดยตรง

## ขาลง: Muse ส่งข้อมูลเข้าแอป

- ที่อยู่ไฟล์: `https://updates.krusabai.com/english-practice/content-pack.json`
- ต้นฉบับใน repo: `content-pack.json` ที่ root Muse แก้ไฟล์นี้ก่อน แล้วอัปขึ้น R2 โฟลเดอร์ `english-practice/` ทับไฟล์เดิม
- แอปดึงไฟล์แบบไม่ติดแคชเมื่อเปิดแอปและเมื่อผู้ใช้กดซิงก์ ตรวจ `schemaVersion` และเทียบ `packVersion` กับที่แคชไว้ ถ้าใหม่กว่าให้ใช้ชุดใหม่และเก็บแคช ถ้าดึงไม่ได้ให้ใช้แคชเดิมหรือข้อมูลตั้งต้นในแอป
- ฟิลด์ที่ Muse ปรับได้โดยไม่ต้องออก APK ใหม่:
  - `coachMessage` ข้อความจากโค้ชแสดงบนหน้าหลัก
  - `ironRules` กฎเหล็กที่แสดงในแอป
  - `weeklyPlan` แผนรายสัปดาห์ แต่ละรายการมี `week`, `focus`, `tasks`
  - `dailyTasks` งานรายวัน แต่ละรายการมี `id`, `title`, `type`, `minutes`, `reviewMinutes`
  - `vocabulary` คำศัพท์เพิ่มเติม แต่ละรายการมี `word`, `meaningTh`, `example`
  - `questions` โจทย์เพิ่มเติมแต่งเอง แต่ละรายการมี `id`, `part`, `prompt`, `choices`, `answerIndex`, `explanationTh`
- ทุกครั้งที่ Muse อัปเดต ต้องเพิ่ม `packVersion` และแก้ `updatedAt` เสมอ
- ห้ามใส่ข้อมูลส่วนตัว คีย์ หรือโทเคนลง content pack เพราะไฟล์บน R2 และ repo เป็นสาธารณะ

## ขาขึ้น: แอปส่งผลกลับให้ Muse

ผู้ใช้ส่งผลสอบและข้อมูลอื่นให้ Muse ทางแชทโดยตรง และแอปต้องมีปุ่มส่งออกข้อมูลชุดเดียวกันเป็น JSON พร้อมสรุปภาษาไทยผ่าน share sheet และคัดลอกได้

สคีมาข้อมูลส่งออกขั้นต่ำ:

```json
{
  "schemaVersion": 1,
  "exportedAt": "ISO-8601",
  "settings": { "targetScore": null, "examDate": null, "dailyMinutes": null },
  "diagnostic": null,
  "sessions": [],
  "errorLog": [],
  "vocabularyState": []
}
```

- `sessions` แต่ละรายการมีวันที่ ประเภท เวลาทำ เวลาตรวจ คะแนน จำนวนข้อถูก/ทั้งหมด และจำนวนข้อที่เดา
- `errorLog` แต่ละรายการมีพาร์ต สาเหตุที่ผิด วันครบกำหนดทวน Day 3/7/14 ผลการทวนแต่ละรอบ และสถานะปิดจุดผิด
- ซิงก์อัตโนมัติผ่าน endpoint เป็นทางเลือกเสริม ผู้ใช้กรอก endpoint และรหัสซิงก์เอง เก็บในเครื่องเท่านั้น ค่าเริ่มต้นปิดไว้

## อัปเดตตัวแอป

แยกจาก content pack ตัวแอปอัปเดตผ่าน `https://updates.krusabai.com/english-practice/latest.json` ดาวน์โหลด APK ตรวจ SHA-256 ก่อนเปิดตัวติดตั้ง ตามใบสั่งงานใน `docs/APP-SPEC-HANDOFF.md`
