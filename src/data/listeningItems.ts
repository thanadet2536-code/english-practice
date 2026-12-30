import type { QuestionItem } from "../types.ts";

export const LISTENING_QUESTIONS: QuestionItem[] = [
  // =========================================================================
  // 10 COMPREHENSION / BEST-RESPONSE MCQ ITEMS
  // =========================================================================
  {
    id: "list-mcq-01",
    part: "listening",
    audioScript:
      "When will the revised quarterly sales forecast be ready for the board meeting?",
    prompt: "ฟังคำถามแล้วเลือกคำตอบที่เหมาะสมและเป็นธรรมชาติที่สุด",
    choices: [
      "In the main conference room on the third floor.",
      "I should have the updated figures finished by Thursday noon.",
      "Yes, the board members enjoyed the dinner.",
      "About twenty-five regional managers attended.",
    ],
    answerIndex: 1,
    explanationTh:
      "คำถามขึ้นต้นด้วย When (เมื่อไร) คำตอบที่ตรงประเด็นที่สุดคือการบอกเวลาที่จะทำเสร็จ ('by Thursday noon')",
    ruleToRememberTh:
      "จับคำขึ้นต้นคำถาม Wh- ให้ทันใน 1 วินาทีแรก: When = เวลา, Where = สถานที่, Who = บุคคล",
    eliminationHintTh:
      "ตัดตัวเลือกที่บอกสถานที่ (conference room), ตัวเลือกที่ตอบ Yes/No (ไม่เข้ากับ When) และตัวเลือกที่บอกจำนวนคน",
    suggestedReason: "careless",
  },
  {
    id: "list-mcq-02",
    part: "listening",
    audioScript:
      "Where did you put the signed supplier invoices from this morning?",
    prompt: "ฟังคำถามแล้วเลือกคำตอบที่เหมาะสมที่สุด",
    choices: [
      "I placed them in the blue folder on Priya's desk.",
      "They arrived by courier at nine o'clock.",
      "No, I haven't signed the lease yet.",
      "The supplier offered a five percent discount.",
    ],
    answerIndex: 0,
    explanationTh:
      "คำถามขึ้นต้นด้วย Where (ที่ไหน) คำตอบจึงต้องระบุตำแหน่งที่วางเอกสาร คือ 'in the blue folder on Priya's desk'",
    ruleToRememberTh:
      "ฟัง Where แล้วมองหาคำบุพบทบอกสถานที่ เช่น in, on, next to, upstairs",
    eliminationHintTh:
      "ระวังตัวลวงที่พูดซ้ำคำว่า signed หรือ supplier เพื่อดึงความสนใจทั้งที่ไม่ตอบเรื่องสถานที่วางเอกสาร",
    suggestedReason: "careless",
  },
  {
    id: "list-mcq-03",
    part: "listening",
    audioScript:
      "Would you prefer to hold the client kickoff call on Tuesday morning or Wednesday afternoon?",
    prompt: "ฟังคำถามแบบเลือกทางเลือกแล้วเลือกคำตอบที่เหมาะสมที่สุด",
    choices: [
      "Yes, I called the client yesterday.",
      "Wednesday afternoon works much better for my schedule.",
      "It lasted nearly forty-five minutes.",
      "In the marketing department downstairs.",
    ],
    answerIndex: 1,
    explanationTh:
      "คำถามเป็น Alternative Question (A or B: อังคารเช้าหรือพุธบ่าย) จึงต้องเลือกทางใดทางหนึ่ง ไม่ใช่ตอบ Yes/No",
    ruleToRememberTh:
      "คำถามที่มี 'or' (A or B) ห้ามตอบ Yes/No — ให้เลือกอย่างใดอย่างหนึ่ง หรือตอบว่า Either is fine",
    eliminationHintTh:
      "ตัดตัวเลือกที่ขึ้นต้นว่า Yes ทันที และตัดตัวเลือกที่พูดถึงระยะเวลาในอดีตกับสถานที่ในแผนกการตลาด",
    suggestedReason: "grammar",
  },
  {
    id: "list-mcq-04",
    part: "listening",
    audioScript:
      "Who is in charge of ordering refreshments for Friday's orientation session?",
    prompt: "ฟังคำถามแล้วเลือกคำตอบที่เหมาะสมที่สุด",
    choices: [
      "Coffee, tea, and assorted pastries.",
      "It starts promptly at nine-thirty.",
      "Narin from the office administration team is handling it.",
      "Because thirty new employees are joining us.",
    ],
    answerIndex: 2,
    explanationTh:
      "คำถามขึ้นต้นด้วย Who (ใครเป็นผู้รับผิดชอบ) จึงต้องตอบเป็นชื่อคนหรือแผนก คือ 'Narin from the office administration team'",
    ruleToRememberTh:
      "คำถาม Who มักตอบเป็นชื่อบุคคล ตำแหน่ง หรือชื่อแผนก (เช่น HR, Administration)",
    eliminationHintTh:
      "ตัวเลือกที่บอกรายการอาหาร (What), เวลาเริ่ม (When) และเหตุผล (Why) ไม่ตอบคำถาม Who จึงตัดออกได้ทั้งหมด",
    suggestedReason: "vocab",
  },
  {
    id: "list-mcq-05",
    part: "listening",
    audioScript:
      "Why was the maintenance check on the printing press moved to Sunday night?",
    prompt: "ฟังคำถามแล้วเลือกคำตอบที่เหมาะสมที่สุด",
    choices: [
      "So it wouldn't interrupt our daytime production runs.",
      "The technician arrives from Singapore.",
      "About three hundred brochures per hour.",
      "Yes, the printer needs black ink.",
    ],
    answerIndex: 0,
    explanationTh:
      "คำถาม Why (ทำไม) ไม่จำเป็นต้องตอบขึ้นต้นด้วย Because เสมอไป สามารถตอบด้วย 'So (that)...' หรือ 'To...' เพื่อบอกเหตุผลและจุดประสงค์ได้",
    ruleToRememberTh:
      "คำตอบของ Why ใน TOEIC มักใช้ So..., To..., หรือประโยคบอกเหตุผลตรง ๆ โดยไม่พูดคำว่า Because",
    eliminationHintTh:
      "ตัดคำตอบ Yes/No และตัวเลือกเรื่องช่างจากสิงคโปร์หรือความเร็วเครื่องพิมพ์ที่ไม่ได้อธิบายเหตุผลการย้ายวันตรวจเช็ก",
    suggestedReason: "vocab",
  },
  {
    id: "list-mcq-06",
    part: "listening",
    audioScript:
      "Could you double-check the seating chart before we send it to the hotel coordinator?",
    prompt: "ฟังคำขอร้องแล้วเลือกคำตอบที่เหมาะสมที่สุด",
    choices: [
      "Sure, I'll review it right after lunch.",
      "The hotel has a rooftop swimming pool.",
      "No, I already checked out this morning.",
      "We seated two hundred guests last year.",
    ],
    answerIndex: 0,
    explanationTh:
      "ประโยค Could you...? เป็นการขอร้องให้ช่วยทำบางอย่าง คำตอบที่สุภาพและตรงบริบทที่สุดคือการตอบรับ 'Sure, I'll review it right after lunch.'",
    ruleToRememberTh:
      "ระวังคำพ้องเสียง/คำซ้ำหลอก (Sound-alike trap): double-check ≠ checked out (เช็กเอาต์โรงแรม)",
    eliminationHintTh:
      "ระวังตัวลวงที่เล่นคำซ้ำ check/checked out และตัดประโยคเรื่องสระว่ายน้ำหรือจำนวนแขกปีก่อนที่ไม่ได้ตอบรับคำขอ",
    suggestedReason: "vocab",
  },
  {
    id: "list-mcq-07",
    part: "listening",
    audioScript:
      "Good afternoon, Ms. Lim. This is Marco from Apex Dental Clinic calling to remind you that your routine cleaning is scheduled for tomorrow at 10:30 A.M. If you need to reschedule, please call our front desk before 5:00 P.M. today to avoid a cancellation fee.",
    prompt: "ฟังข้อความฝากเสียง: ทำไม Marco จึงโทรหา Ms. Lim?",
    choices: [
      "เพื่อแจ้งว่าคลินิกปิดปรับปรุงในวันพรุ่งนี้",
      "เพื่อเตือนนัดหมายทำความสะอาดฟันวันพรุ่งนี้เวลา 10:30 น.",
      "เพื่อขอให้เธอชำระค่าปรับการยกเลิกนัดทันที",
      "เพื่อยืนยันคำสั่งซื้ออุปกรณ์ทางการแพทย์",
    ],
    answerIndex: 1,
    explanationTh:
      "Marco บอกชัดเจนว่า 'calling to remind you that your routine cleaning is scheduled for tomorrow at 10:30 A.M.' คือโทรมาเตือนนัดหมายวันพรุ่งนี้",
    ruleToRememberTh:
      "ในข้อความฝากเสียง (Voicemail) จุดประสงค์หลักมักอยู่ในประโยคที่ 1–2 หลังคำว่า calling to...",
    eliminationHintTh:
      "ค่าธรรมเนียมยกเลิกจะเกิดเฉพาะกรณีไม่โทรเลื่อนก่อน 17:00 น. ไม่ได้โทรมาเรียกเก็บค่าปรับทันที",
    suggestedReason: "time",
  },
  {
    id: "list-mcq-08",
    part: "listening",
    audioScript:
      "Attention, passengers traveling on Express Train 408 to Chiang Mai. Boarding will begin in ten minutes at Platform 6 instead of Platform 4. Please have your mobile ticket and photo identification ready as you approach the gate.",
    prompt: "ฟังประกาศสถานีรถไฟ: มีการเปลี่ยนแปลงเรื่องใดสำหรับขบวน Express Train 408?",
    choices: [
      "รถไฟออกเดินทางล่าช้าไปหนึ่งชั่วโมง",
      "ต้องพิมพ์ตั๋วกระดาษที่เคาน์เตอร์เท่านั้น",
      "เปลี่ยนชานชาลาขึ้นรถไฟจากชานชาลา 4 เป็นชานชาลา 6",
      "รถไฟเปลี่ยนปลายทางไปลงที่สถานีอื่น",
    ],
    answerIndex: 2,
    explanationTh:
      "ประกาศระบุว่า 'at Platform 6 instead of Platform 4' แปลว่าเปลี่ยนชานชาลาขึ้นรถเป็นชานชาลา 6 แทนชานชาลา 4",
    ruleToRememberTh:
      "จับคำว่า instead of (แทนที่) ให้แม่น: A instead of B = ใช้ A ไม่ใช่ B",
    eliminationHintTh:
      "ประกาศบอกให้เตรียม mobile ticket (ไม่ใช่ตั๋วกระดาษ) และจะเริ่มขึ้นรถในอีก 10 นาที (ไม่ได้ล่าช้าหนึ่งชั่วโมง)",
    suggestedReason: "careless",
  },
  {
    id: "list-mcq-09",
    part: "listening",
    audioScript:
      "Hello everyone. Just a quick announcement before we wrap up today's staff meeting. Our building security office is upgrading the keycard readers on the fifth floor tomorrow morning. Your current badges will still work at the main entrance, so you won't need to pick up a temporary pass.",
    prompt: "ฟังประกาศท้ายการประชุม: พนักงานต้องทำอย่างไรเกี่ยวกับบัตรผ่านเข้าอาคารในวันพรุ่งนี้?",
    choices: [
      "ต้องไปรับบัตรผ่านชั่วคราวที่โต๊ะรักษาความปลอดภัย",
      "ต้องทำงานจากที่บ้านตลอดทั้งวัน",
      "ไม่ต้องรับบัตรชั่วคราว เพราะบัตรเดิมยังใช้เข้าประตูหลักได้",
      "ต้องลงทะเบียนบัตรใหม่ที่ชั้นหนึ่งก่อนเที่ยง",
    ],
    answerIndex: 2,
    explanationTh:
      "ผู้พูดอธิบายว่า 'Your current badges will still work at the main entrance, so you won't need to pick up a temporary pass.' จึงยังใช้บัตรเดิมได้โดยไม่ต้องขอบัตรชั่วคราว",
    ruleToRememberTh:
      "ตั้งใจฟังรูปปฏิเสธ (won't need to / don't have to) เพราะข้อสอบชอบออกตัวลวงความหมายตรงข้าม",
    eliminationHintTh:
      "ตัวเลือกที่ให้ไปรับบัตรผ่านชั่วคราวมีความหมายตรงข้ามกับคำว่า won't need to pick up a temporary pass",
    suggestedReason: "careless",
  },
  {
    id: "list-mcq-10",
    part: "listening",
    audioScript:
      "Thank you for calling Greenleaf Office Supplies. Our customer service lines are currently closed for a national holiday. To track an existing delivery or download a copy of your invoice, please visit our website at any time. Live representatives will return tomorrow at 8:00 A.M.",
    prompt: "ฟังระบบตอบรับอัตโนมัติ: ลูกค้าสามารถทำอะไรได้ทันทีบนเว็บไซต์ของบริษัท?",
    choices: [
      "คุยกับเจ้าหน้าที่สดได้ตลอด 24 ชั่วโมง",
      "ติดตามสถานะการจัดส่งหรือดาวน์โหลดสำเนาใบแจ้งหนี้",
      "ขอคืนเงินสดที่หน้าร้านสาขาใกล้บ้าน",
      "เปลี่ยนวันหยุดนักขัตฤกษ์ของพนักงานจัดส่ง",
    ],
    answerIndex: 1,
    explanationTh:
      "เสียงประกาศระบุว่า 'To track an existing delivery or download a copy of your invoice, please visit our website at any time.'",
    ruleToRememberTh:
      "ประกาศตอบรับอัตโนมัติ (Recorded Message) มักถาม 2 อย่าง: ทำไมปิดทำการ และลูกค้าทำอะไรได้บนเว็บไซต์",
    eliminationHintTh:
      "เจ้าหน้าที่สด (Live representatives) จะกลับมาพรุ่งนี้ 8:00 น. จึงตัดตัวเลือกที่บอกว่าคุยได้ตลอด 24 ชั่วโมงออกทันที",
    suggestedReason: "vocab",
  },

  // =========================================================================
  // 6 LISTENING CLOZE ITEMS (Type or Select — clozeAnswer matches choices[answerIndex])
  // =========================================================================
  {
    id: "list-cloze-01",
    part: "listening",
    audioScript:
      "Please submit your signed expense report before the Friday deadline.",
    prompt:
      'ฟังเสียงแล้วเติมคำที่หายไป: "Please submit your signed expense report before the Friday _____."',
    choices: ["deadline", "airline", "outline", "guideline"],
    answerIndex: 0,
    clozeAnswer: "deadline",
    explanationTh:
      "ประโยคเต็มคือ 'Please submit your signed expense report before the Friday deadline.' คำที่หายไปคือ deadline (กำหนดส่ง/เส้นตาย)",
    ruleToRememberTh:
      "แยกเสียงพยางค์หน้าให้ชัด: DEAD-line (เส้นตาย) ต่างจาก GUIDE-line (แนวทางปฏิบัติ)",
    eliminationHintTh:
      "บริบท submit ... before the Friday ชี้ชัดถึงคำว่า deadline",
    suggestedReason: "vocab",
  },
  {
    id: "list-cloze-02",
    part: "listening",
    audioScript:
      "We need to confirm the hotel reservation before booking the return flights.",
    prompt:
      'ฟังเสียงแล้วเติมคำที่หายไป: "We need to _____ the hotel reservation before booking the return flights."',
    choices: ["perform", "confirm", "inform", "transform"],
    answerIndex: 1,
    clozeAnswer: "confirm",
    explanationTh:
      "ประโยคเต็มคือ 'We need to confirm the hotel reservation before booking the return flights.' คำว่า confirm (ยืนยัน) ใช้คู่กับ reservation เป็นประจำ",
    ruleToRememberTh:
      "confirm a reservation / booking / appointment = ยืนยันการจองหรือนัดหมาย",
    eliminationHintTh:
      "เสียงขึ้นต้นด้วย /kən-/ คือ confirm ไม่ใช่ perform หรือ inform",
    suggestedReason: "vocab",
  },
  {
    id: "list-cloze-03",
    part: "listening",
    audioScript:
      "The logistics manager promised to notify us as soon as the container clears customs.",
    prompt:
      'ฟังเสียงแล้วเติมคำที่หายไป: "The logistics manager promised to _____ us as soon as the container clears customs."',
    choices: ["verify", "specify", "notify", "qualify"],
    answerIndex: 2,
    clozeAnswer: "notify",
    explanationTh:
      "ประโยคเต็มคือ 'The logistics manager promised to notify us as soon as the container clears customs.' คำว่า notify + us แปลว่าแจ้งให้พวกเราทราบ",
    ruleToRememberTh:
      "กลุ่มกริยาลงท้าย -fy ออกเสียงใกล้กัน: NO-ti-fy (แจ้ง), VER-i-fy (ตรวจยืนยัน), SPEC-i-fy (ระบุ)",
    eliminationHintTh:
      "มีกรรมบุคคล us ตามหลังทันที มีเพียง notify us ที่สื่อความหมาย 'แจ้งเรา' ได้ตรงตัว",
    suggestedReason: "vocab",
  },
  {
    id: "list-cloze-04",
    part: "listening",
    audioScript:
      "Our accounting team will attach the revised invoice to tomorrow's confirmation e-mail.",
    prompt:
      'ฟังเสียงแล้วเติมคำที่หายไป: "Our accounting team will attach the revised _____ to tomorrow\'s confirmation e-mail."',
    choices: ["advice", "device", "service", "invoice"],
    answerIndex: 3,
    clozeAnswer: "invoice",
    explanationTh:
      "ประโยคเต็มคือ 'Our accounting team will attach the revised invoice to tomorrow's confirmation e-mail.' invoice แปลว่าใบแจ้งหนี้ ซึ่งเข้ากับฝ่ายบัญชี",
    ruleToRememberTh:
      "ฟังเสียงพยางค์แรกให้ชัด: IN-voice (ใบแจ้งหนี้) vs AD-vice (คำแนะนำ) vs DE-vice (อุปกรณ์)",
    eliminationHintTh:
      "บริบท accounting team + attach the revised ชี้ตรงไปที่ invoice",
    suggestedReason: "vocab",
  },
  {
    id: "list-cloze-05",
    part: "listening",
    audioScript:
      "Because the conference room is being painted, we decided to postpone the training until Monday.",
    prompt:
      'ฟังเสียงแล้วเติมคำที่หายไป: "Because the conference room is being painted, we decided to _____ the training until Monday."',
    choices: ["postpone", "propose", "compose", "expose"],
    answerIndex: 0,
    clozeAnswer: "postpone",
    explanationTh:
      "ประโยคเต็มคือ 'we decided to postpone the training until Monday.' คำว่า postpone แปลว่าเลื่อนออกไป (จนถึงวันจันทร์)",
    ruleToRememberTh:
      "จำโครงสร้าง postpone [event] until [new time] = เลื่อนกิจกรรมไปจนถึง...",
    eliminationHintTh:
      "สังเกตเสียง /t/ และ /n/ ในคำว่า post-pone พร้อมคำใบ้ until Monday",
    suggestedReason: "vocab",
  },
  {
    id: "list-cloze-06",
    part: "listening",
    audioScript:
      "Every commercial printer comes with a two-year warranty covering parts and labor.",
    prompt:
      'ฟังเสียงแล้วเติมคำที่หายไป: "Every commercial printer comes with a two-year _____ covering parts and labor."',
    choices: ["salary", "warranty", "summary", "delivery"],
    answerIndex: 1,
    clozeAnswer: "warranty",
    explanationTh:
      "ประโยคเต็มคือ 'Every commercial printer comes with a two-year warranty covering parts and labor.' warranty แปลว่าการรับประกันสินค้า",
    ruleToRememberTh:
      "a [number]-year warranty covering parts and labor = การรับประกันอะไหล่และค่าแรง",
    eliminationHintTh:
      "คำว่า covering parts and labor เป็นวลีคู่กับ warranty โดยตรง",
    suggestedReason: "vocab",
  },
];
