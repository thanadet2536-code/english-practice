import type { ContentPack } from "../types.ts";

export const DEFAULT_CONTENT_PACK: ContentPack = {
  schemaVersion: 1,
  packVersion: 1,
  updatedAt: "2026-12-30T18:30:00+07:00",
  coachMessage:
    "เริ่มจากทำชุด Diagnostic แบบจับเวลาจริงก่อน ตรวจละเอียดทุกข้อที่ผิดหรือเดาด้วยกฎ 1 ต่อ 1 แล้วส่งผลคะแนน พาร์ตที่ตึงมือ เป้าหมายคะแนน และเวลาว่างจริงต่อวันกลับมาให้ Muse จะปรับแผน 8 สัปดาห์ให้เข้ากับตัวคุณทันที",
  ironRules: [
    "ตรวจ 1 ต่อ 1: ทำข้อสอบ 1 ชั่วโมง ต้องตรวจละเอียดอย่างน้อย 1 ชั่วโมง",
    "จับเวลาทุกบล็อก โดยเฉพาะ Reading ห้ามซ้อมแบบไม่จับเวลา",
    "ทวนจุดผิดซ้ำ Day 3 / Day 7 / Day 14 จนกว่าจะปิดจุดผิดได้",
  ],
  weeklyPlan: [
    {
      week: 1,
      focus: "วัดระดับและตั้งฐาน (Diagnostic & Baseline)",
      tasks: [
        "ทำชุด TOEIC Diagnostic 25 ข้อแบบจับเวลาจริงโดยไม่หยุดนาฬิกา",
        "ตรวจละเอียดทุกข้อที่ผิดและทุกข้อที่เดา ใช้เวลาตรวจไม่น้อยกว่าเวลาทำ (1:1)",
        "ส่งออกผล Diagnostic ให้ Muse พร้อมตั้งเป้าหมายคะแนน วันสอบ และเวลาว่างต่อวัน",
      ],
    },
    {
      week: 2,
      focus: "อุดรอยรั่วแกรมมาร์แกนหลัก Part 5 + ศัพท์ทำงานชุดที่ 1",
      tasks: [
        "ซ้อม Timed Part 5 เน้น Word Family, Tenses และ Passive Voice วันละ 1 บล็อก",
        "ทบทวนจุดผิดรอบ Day 3 จาก Diagnostic และคัดคำศัพท์ใหม่เข้าคิวท่องจำ 15 คำ",
        "ฝึก Shadowing วันละ 5 นาทีเพื่อปรับจังหวะเสียงและคำเน้นในประโยคทำงาน",
      ],
    },
    {
      week: 3,
      focus: "เร่งความเร็ว Part 5–6 และฝึกฟังจับประเด็น (Listening MCQ)",
      tasks: [
        "ฝึกแยก Prepositions vs Conjunctions และคำเชื่อมประโยคใน Part 6 แบบจับเวลา",
        "ซ้อม Listening ตอบคำถามสั้นและประกาศสำนักงาน พร้อมจับคำขึ้นต้น Wh- ให้ทัน",
        "ปิดจุดผิดรอบ Day 7 จากสัปดาห์ที่ 1 และทบทวนคำศัพท์ชุดที่ 2 อีก 15 คำ",
      ],
    },
    {
      week: 4,
      focus: "อ่านจับใจความ Part 7 บทความเดี่ยว + พูดโต้ตอบสถานการณ์งาน",
      tasks: [
        "ซ้อม Part 7 อีเมลและประกาศสำนักงานแบบจับเวลา ฝึกสแกนคีย์เวิร์ดและ Paraphrase",
        "ฝึก Roleplay Speaking 2 สถานการณ์ (Standup และตามพัสดุล่าช้า) ให้พูดครบ Key Phrases",
        "ทวนจุดผิดรอบ Day 14 ของชุด Diagnostic ให้ปิดข้อค้างได้อย่างน้อย 80%",
      ],
    },
    {
      week: 5,
      focus: "ประเมินผลกลางทาง (Mid-point Check) + เคลียร์ Error Queue",
      tasks: [
        "ทำบล็อกรวม Part 5 + Part 7 จับเวลาจริงเพื่อเทียบความเร็วและความแม่นยำกับสัปดาห์ที่ 1",
        "เคลียร์คิวทวนซ้ำ Day 3 / Day 7 / Day 14 และตรวจดูสาเหตุผิดซ้ำ (Vocab / Grammar / Time / Careless)",
        "ส่งออกสถิติล่าสุดให้ Muse ปรับน้ำหนักแผนครึ่งหลังตามจุดอ่อนจริง",
      ],
    },
    {
      week: 6,
      focus: "Part 7 บทความคู่/แชตกลุ่ม + Listening Cloze เติมคำ",
      tasks: [
        "ซ้อมอ่านเอกสารคู่ (Notice + Team Chat) ฝึกเชื่อมข้อมูลข้ามเอกสารภายใต้เวลาจำกัด",
        "ฝึก Listening Cloze ฟังเสียงแล้วสะกด/เลือกคำศัพท์ธุรกิจที่ออกเสียงคล้ายกันให้แม่น",
        "ทบทวนคำศัพท์ครบทั้ง 45 คำหลักและจัดการคำที่ยังลืมในคิว Spaced Repetition",
      ],
    },
    {
      week: 7,
      focus: "ซ้อมจับเวลาเข้มข้น + พูดคล่องในงานและสัมภาษณ์ (Roleplay & Free Talk)",
      tasks: [
        "ทำชุด Timed Reading และ Timed Part 5 ต่อเนื่องเพื่อสร้างความอึดทางสายตาและสมาธิ",
        "ซ้อม Roleplay ครบทั้ง 6 สถานการณ์ (เลื่อนนัด ต้อนรับแขก สัมภาษณ์งาน เดินทางธุรกิจ)",
        "ตรวจ 1 ต่อ 1 ทุกครั้งและบันทึกวิธีตัดช้อยส์ (Elimination) ลงทุกข้อที่พลาด",
      ],
    },
    {
      week: 8,
      focus: "ปิดจุดผิดค้างทั้งหมด + จำลองสอบจริงและคุมจังหวะ",
      tasks: [
        "ปิดจุดผิดรอบ Day 14 ทั้งหมดใน Error Queue โดยไม่เดาแม้แต่ข้อเดียว",
        "ทบทวนสรุปกฎเหล็กและคำศัพท์ที่เคยพลาดซ้ำ (Lapses > 0) แทนการอัดโจทย์ใหม่มากเกินไป",
        "ซ้อมจับเวลาจำลองสนามสอบ 1 รอบและพักผ่อนให้เพียงพอก่อนวันสอบจริง",
      ],
    },
  ],
  dailyTasks: [
    {
      id: "task-diagnostic",
      title: "ทำชุด Diagnostic 25 ข้อแบบจับเวลาจริง",
      type: "diagnostic",
      minutes: 25,
      reviewMinutes: 25,
    },
    {
      id: "task-error-review",
      title: "เคลียร์คิวทวนจุดผิด Day 3 / Day 7 / Day 14",
      type: "error_review",
      minutes: 10,
      reviewMinutes: 10,
    },
    {
      id: "task-part5",
      title: "ซ้อม Timed Part 5 (แกรมมาร์ & คำศัพท์)",
      type: "part5",
      minutes: 10,
      reviewMinutes: 10,
    },
    {
      id: "task-vocab",
      title: "ทบทวนคำศัพท์แกนหลัก TOEIC 10 คำ",
      type: "vocab",
      minutes: 8,
      reviewMinutes: 8,
    },
    {
      id: "task-listening",
      title: "ฝึกฟัง TTS (Best-Response & Cloze)",
      type: "listening",
      minutes: 10,
      reviewMinutes: 10,
    },
    {
      id: "task-speaking",
      title: "ฝึกพูด Shadowing & Roleplay สถานการณ์ทำงาน",
      type: "speaking",
      minutes: 10,
      reviewMinutes: 5,
    },
  ],
  vocabulary: [],
  questions: [],
  speakingScenarios: [],
};
