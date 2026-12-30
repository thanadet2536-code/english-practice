import type { QuestionItem } from "../types.ts";

const DIAG_PASSAGE_1_TITLE =
  "Internal Memo: Updated Office Supply & Laptop Procurement Process";
const DIAG_PASSAGE_1_TEXT = `MEMORANDUM
To: All Department Heads and Administrative Coordinators
From: Procurement & IT Operations
Date: April 7
Subject: Updated Office Supply and Laptop Procurement Process

Beginning May 1, all requests for office supplies and replacement laptops will be processed through our new online Purchasing Portal rather than by e-mail. This change is designed to reduce approval delays and keep inventory records accurate.

For standard stationery orders under $300, team leads may approve purchases directly in the portal. However, any request for a laptop or specialized monitor must first be reviewed by the IT Helpdesk to verify hardware compatibility. --- [1] ---.

Once final approval is granted, standard supplies will be delivered to each floor every Tuesday and Thursday afternoon. --- [2] ---, laptops require security configuration and usually take five business days to prepare.

To help everyone transition smoothly, IT Operations will host a brief 20-minute portal walkthrough on April 22 at 10:00 A.M. in Training Room 3. Please make sure at least one coordinator from each department --- [3] --- the session.`;

const DIAG_PASSAGE_2_TITLE =
  "Customer Service E-mail: Rescheduled Freight Delivery #FR-4821";
const DIAG_PASSAGE_2_TEXT = `From: customer.care@northstarfreight.com
To: n.wong@brightpathretail.com
Date: June 12, 9:15 A.M.
Subject: Updated Delivery Schedule for Freight Order #FR-4821

Dear Ms. Wong,

We are writing to inform you of a schedule adjustment for your upcoming pallet shipment (Order #FR-4821), originally scheduled to arrive at your Chiang Mai warehouse on Thursday, June 14.

Due to temporary bridge repairs along Highway 11, our heavy-freight carrier has been rerouted, which adds roughly six hours to the transit time. As a result, your shipment is now scheduled to arrive on Friday, June 15, between 9:00 A.M. and 11:30 A.M.

To apologize for any inconvenience this delay may cause your receiving team, Northstar Freight is automatically applying a 10% shipping fee waiver to your June invoice. No action is needed on your part to receive this discount.

If Friday morning does not fit your warehouse unloading schedule, please reply to this e-mail or call our dispatch desk at 555-0194 before 4:00 P.M. today so we can arrange a Saturday morning drop-off instead.

Thank you for your patience and continued partnership.

Warm regards,
Daniel Cho
Senior Client Support Specialist
Northstar Freight Logistics`;

const DIAG_PASSAGE_3_TITLE =
  "Notice & Team Chat: Friday Quarterly Onboarding Workshop";
const DIAG_PASSAGE_3_TEXT = `[INTRANET NOTICE]
Event: Q3 New-Hire Onboarding Workshop
Original Location: Training Room A (2nd Floor)
Updated Location: Conference Room B (4th Floor)
Date & Time: Friday, July 19 | 1:30 P.M. – 4:00 P.M.
Note: Due to higher-than-expected registration (42 attendees), we have moved the workshop to a larger room with dual projectors. Presenters must upload their final slide decks to the shared HR folder by Thursday at 3:00 P.M. so the AV team can test all videos in advance.

[TEAM CHAT — #onboarding-hosts | Thursday, July 18]
10:12 A.M. — Ploy (HR Lead): Morning everyone! Quick reminder that tomorrow's workshop is now in Conference Room B on the 4th floor, not Training Room A.
10:15 A.M. — Kenji (IT Trainer): Got it, thanks Ploy. Does Conference Room B have a wireless clicker and adapters for USB-C laptops?
10:17 A.M. — Ploy (HR Lead): Yes, the AV team placed both in the podium drawer. Also, don't forget to upload your final slides before 3:00 P.M. today!
10:19 A.M. — Hannah (Payroll): I just uploaded my payroll overview deck. By the way, I'll be ten minutes late arriving tomorrow because of a dental appointment, so could Kenji present the IT security module right after Ploy's welcome?
10:21 A.M. — Kenji (IT Trainer): No problem at all. I'm happy to go second so you have plenty of time to settle in.
10:23 A.M. — Ploy (HR Lead): Perfect, I'll update the printed agenda now.`;

export const DIAGNOSTIC_QUESTIONS: QuestionItem[] = [
  // =========================================================================
  // PART 5 (15 Diagnostic Questions)
  // =========================================================================
  {
    id: "diag-p5-01",
    part: "part5",
    prompt:
      "The operations team reviewed the warehouse safety guidelines _____ before the annual inspection.",
    choices: ["thorough", "thoroughly", "thoroughness", "more thorough"],
    answerIndex: 1,
    explanationTh:
      "ประโยคมีประธาน กริยา (reviewed) และกรรม (the warehouse safety guidelines) ครบแล้ว ช่องว่างต้องการคำวิเศษณ์ (Adverb) เพื่อขยายกริยา reviewed จึงต้องใช้ thoroughly (อย่างละเอียดรอบคอบ)",
    ruleToRememberTh:
      "หลังโครงสร้าง S + V + O ที่สมบูรณ์แล้ว มักเติม Adverb (-ly) เพื่อขยายลักษณะการทำกริยา",
    eliminationHintTh:
      "ตัด thorough / more thorough (Adj) และ thoroughness (Noun) ออก เพราะไม่มีคำนามตามหลังให้ขยาย และไม่ใช่ตำแหน่งกรรม",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-02",
    part: "part5",
    prompt:
      "All department managers must submit their quarterly budget _____ to the finance office by Friday afternoon.",
    choices: ["propose", "proposed", "proposals", "proposing"],
    answerIndex: 2,
    explanationTh:
      "หลังคำแสดงความเป็นเจ้าของ their และคำขยาย quarterly budget ต้องตามด้วยคำนามหลัก (Head Noun) จึงใช้ proposals (ข้อเสนอโครงการ/งบประมาณ) ซึ่งเป็นพหูพจน์สอดคล้องกับ All department managers",
    ruleToRememberTh:
      "Possessive (my/their/our) + (Adj/Noun Modifier) + Head Noun เสมอ",
    eliminationHintTh:
      "ตัด propose (กริยาแท้), proposed (Participle ไม่มีคำนามหลักตามหลัง) และ proposing (ไม่เป็นคำนามที่รับกับ budget)",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-03",
    part: "part5",
    prompt:
      "Our engineering division is looking for a _____ supplier capable of delivering circuit boards on short notice.",
    choices: ["rely", "reliably", "reliability", "reliable"],
    answerIndex: 3,
    explanationTh:
      "ช่องว่างอยู่ระหว่างคำนำหน้านาม (a) และคำนาม (supplier) จึงต้องใช้คำคุณศัพท์ (Adjective) คือ reliable (ที่น่าเชื่อถือ)",
    ruleToRememberTh:
      "โครงสร้าง a/an/the + Adjective + Noun เป็นแพตเทิร์น Word Family ที่ออกทุกชุด",
    eliminationHintTh:
      "ตัด rely (Verb), reliably (Adv) และ reliability (Noun) ออกทันทีเมื่อเห็นตำแหน่งหน้าคำนาม supplier",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-04",
    part: "part5",
    prompt:
      "Ms. Sato _____ as the regional logistics coordinator since the Osaka distribution center opened three years ago.",
    choices: ["has served", "serves", "will serve", "is serving"],
    answerIndex: 0,
    explanationTh:
      "มีคำบอกเวลา since + อดีต (opened three years ago) ซึ่งบอกการกระทำที่เริ่มในอดีตและดำเนินต่อเนื่องมาถึงปัจจุบัน จึงต้องใช้ Present Perfect คือ has served",
    ruleToRememberTh:
      "เห็น since + จุดเวลาในอดีต/Past Simple ให้เช็ก Present Perfect (has/have + V3) เป็นอันดับแรก",
    eliminationHintTh:
      "ตัด will serve (อนาคต) และ serves/is serving (ไม่สื่อความต่อเนื่องตั้งแต่อดีตถึงปัจจุบันร่วมกับ since)",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-05",
    part: "part5",
    prompt:
      "Updated security badges _____ to all newly hired contractors during Monday morning's orientation session.",
    choices: [
      "will issue",
      "will be issued",
      "have issued",
      "are issuing",
    ],
    answerIndex: 1,
    explanationTh:
      "ประธานคือ Updated security badges (บัตรผ่านความปลอดภัย) ซึ่งเป็นสิ่งของ ไม่สามารถออกบัตรเองได้ ต้อง 'ถูกออกให้' จึงต้องใช้รูป Passive Voice คือ will be issued",
    ruleToRememberTh:
      "เช็กประธานก่อนเลือกกริยาทุกครั้ง: ถ้าประธานเป็นสิ่งของ + ไม่มีกรรมตรงตามหลัง มักเป็น Passive (be + V3)",
    eliminationHintTh:
      "ตัวเลือก will issue, have issued และ are issuing ล้วนเป็น Active Voice (บัตรเป็นคนแจกเอง) ซึ่งผิดความหมาย เหลือเพียง will be issued ข้อเดียว",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-06",
    part: "part5",
    prompt:
      "Last Thursday, the procurement committee _____ a three-year maintenance agreement with Harbor Fleet Services.",
    choices: ["finalizes", "will finalize", "finalized", "has finalized"],
    answerIndex: 2,
    explanationTh:
      "ประโยคระบุเวลาในอดีตชัดเจนว่า Last Thursday (พฤหัสบดีที่แล้ว) จึงต้องใช้ Past Simple คือ finalized",
    ruleToRememberTh:
      "คำบอกเวลาอดีตที่จบลงแล้ว เช่น yesterday, last week/Thursday, ago ต้องใช้ Past Simple (V2) ห้ามใช้ Present Perfect",
    eliminationHintTh:
      "ตัด finalizes (ปัจจุบัน), will finalize (อนาคต) และ has finalized (ใช้กับจุดเวลาอดีตที่จบไปแล้วอย่าง Last Thursday ไม่ได้)",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-07",
    part: "part5",
    prompt:
      "_____ the unexpected port congestion, our logistics partners managed to deliver every urgent medical shipment on schedule.",
    choices: ["Although", "Unless", "Whereas", "Despite"],
    answerIndex: 3,
    explanationTh:
      "หลังช่องว่างคือกลุ่มคำนาม the unexpected port congestion (ไม่มีกริยาแท้) จึงต้องใช้บุพบท (Preposition) คือ Despite (แม้จะมี...)",
    ruleToRememberTh:
      "Despite / In spite of + นามหรือวลีนาม | Although / Even though + ประโยค (S + V)",
    eliminationHintTh:
      "Although, Unless และ Whereas เป็นคำสันธาน (Conjunction) ทั้งหมด ต้องตามด้วยประโยค S + V จึงตัดได้พร้อมกัน 3 ข้อ",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-08",
    part: "part5",
    prompt:
      "Visitors are kindly asked to keep their mobile phones on silent mode _____ the product demonstration is in progress.",
    choices: ["during", "while", "within", "throughout"],
    answerIndex: 1,
    explanationTh:
      "หลังช่องว่างเป็นอนุประโยคที่มีประธาน (the product demonstration) และกริยาแท้ (is) ครบถ้วน จึงต้องใช้คำสันธาน while (ในขณะที่)",
    ruleToRememberTh:
      "During / Throughout / Within + นามหรือวลีนาม | While + ประโยค (S + V)",
    eliminationHintTh:
      "เห็นกริยาแท้ is หลังช่องว่าง ให้ตัดบุพบท during, within, throughout ทิ้งทันที",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-09",
    part: "part5",
    prompt:
      "The outdoor corporate retreat was moved to the grand ballroom _____ the severe thunderstorm warning across the coastal region.",
    choices: ["because of", "because", "even though", "so that"],
    answerIndex: 0,
    explanationTh:
      "หลังช่องว่างเป็นนามวลี (the severe thunderstorm warning across the coastal region) ที่ไม่มีกริยาแท้ และแสดงเหตุผลของการย้ายสถานที่ จึงใช้บุพบท because of (เนื่องจาก)",
    ruleToRememberTh:
      "Because of / Due to + Noun Phrase | Because + Clause (S + V)",
    eliminationHintTh:
      "because, even though และ so that ล้วนเป็นคำสันธานที่ต้องมี S + V ตามหลัง จึงตัดออกได้ทั้งหมด",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-10",
    part: "part5",
    prompt:
      "Because the senior technician was away at a trade fair, Mr. Patel assembled the display kiosk _____.",
    choices: ["he", "him", "his", "himself"],
    answerIndex: 3,
    explanationTh:
      "ประโยคหลักมีประธาน (Mr. Patel) กริยา (assembled) และกรรม (the display kiosk) ครบแล้ว ช่องว่างท้ายประโยคใช้เน้นย้ำว่าเขาประกอบ 'ด้วยตัวเอง' จึงใช้ Reflexive Pronoun คือ himself",
    ruleToRememberTh:
      "เมื่อประโยค S + V + O ครบแล้วและต้องการเน้นว่าทำเอง ให้ใช้ Reflexive Pronoun (-self/-selves) เช่น himself, herself, themselves",
    eliminationHintTh:
      "ตัด he (ประธาน), him (กรรมตรงซึ่งมี the display kiosk อยู่แล้ว) และ his (ต้องมีคำนามตามหลัง)",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-11",
    part: "part5",
    prompt:
      "Employees _____ travel expenses exceed five hundred dollars must attach pre-approval forms to their reimbursement claims.",
    choices: ["who", "which", "whose", "whom"],
    answerIndex: 2,
    explanationTh:
      "ช่องว่างเชื่อมระหว่าง Employees กับคำนาม travel expenses โดยแสดงความเป็นเจ้าของ ('พนักงานที่มีค่าเดินทางเกิน 500 ดอลลาร์') จึงต้องใช้ whose",
    ruleToRememberTh:
      "Noun (คนหรือสิ่งของ) + whose + Noun (สิ่งที่เป็นของคำนามข้างหน้า) + Verb",
    eliminationHintTh:
      "หลังช่องว่างเป็นคำนาม travel expenses (ไม่ใช่กริยา และไม่ใช่ประโยคขาดกรรม) จึงตัด who, which, whom ได้เลย",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-12",
    part: "part5",
    prompt:
      "_____ any client request an itemized invoice, the billing clerk should send a PDF copy within one business day.",
    choices: ["Should", "Were", "Had", "Did"],
    answerIndex: 0,
    explanationTh:
      "นี่คือประโยคเงื่อนไขแบบละ If (Conditional Inversion แบบที่ 1): Should + S + V.inf (= If any client should request...) สังเกตว่าคำกริยา request เป็นรูปไม่ผัน (ไม่มี -s แม้ประธาน any client เป็นเอกพจน์)",
    ruleToRememberTh:
      "If Inversion ที่ออกสอบบ่อย: Should + S + V.inf (แบบ 1) | Were + S + to V (แบบ 2) | Had + S + V3 (แบบ 3)",
    eliminationHintTh:
      "สังเกตคำว่า request เป็น V.inf จึงใช้คู่กับ Should เท่านั้น (Had ต้องตามด้วย V3, Were ต้องตามด้วย to V และ Did ไม่ใช้ละ If)",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-13",
    part: "part5",
    prompt:
      "According to the updated aviation policy, passengers _____ present both a boarding pass and a government-issued photo ID at the gate.",
    choices: ["must", "must to", "have", "ought"],
    answerIndex: 0,
    explanationTh:
      "ช่องว่างอยู่หน้ากริยาช่อง 1 ไม่ผัน (present) เพื่อบอกข้อบังคับตามนโยบาย จึงใช้ Modal Verb คือ must (ต้อง) โดยไม่ต้องมี to",
    ruleToRememberTh:
      "Modal Verbs (must, should, can, may, will) + V.inf ทันที ห้ามเติม to | ส่วน have to / ought to ต้องมี to เสมอ",
    eliminationHintTh:
      "ตัด must to (ผิดไวยากรณ์) และตัด have / ought เพราะขาดคำว่า to หน้า present",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-14",
    part: "part5",
    prompt:
      "Every food packaging plant is audited twice a year to verify that it continues to _____ with national hygiene regulations.",
    choices: ["approve", "comply", "attend", "persuade"],
    answerIndex: 1,
    explanationTh:
      "สำนวนที่ถูกต้องคือ comply with + กฎระเบียบ/มาตรฐาน แปลว่า 'ปฏิบัติตามกฎระเบียบด้านสุขอนามัยระดับชาติ'",
    ruleToRememberTh:
      "Collocation ยอดฮิต: comply with (regulations/policies/standards) = ปฏิบัติตาม",
    eliminationHintTh:
      "ดูคำบุพบท with หลังช่องว่างเป็นคีย์หลัก approve, attend และ persuade ไม่ใช้คู่กับ with ในความหมายปฏิบัติตามกฎ",
    suggestedReason: "vocab",
    isDiagnostic: true,
  },
  {
    id: "diag-p5-15",
    part: "part5",
    prompt:
      "The accounting department will _____ staff members for approved rail tickets and hotel charges within ten business days.",
    choices: ["relocate", "postpone", "reimburse", "manufacture"],
    answerIndex: 2,
    explanationTh:
      "reimburse แปลว่า 'จ่ายเงินคืน/ชดเชยค่าใช้จ่าย' ใช้ในโครงสร้าง reimburse + บุคคล + for + ค่าใช้จ่าย ซึ่งเข้ากับบริบทฝ่ายบัญชีคืนค่าตั๋วรถไฟและโรงแรม",
    ruleToRememberTh:
      "จำโครงสร้าง reimburse [someone] for [expenses] = จ่ายเงินชดเชยค่าใช้จ่ายคืนให้ใคร",
    eliminationHintTh:
      "ตัด relocate (ย้ายที่ตั้ง), postpone (เลื่อนเวลา) และ manufacture (ผลิตสินค้า) ซึ่งไม่เกี่ยวกับการคืนค่าใช้จ่าย",
    suggestedReason: "vocab",
    isDiagnostic: true,
  },

  // =========================================================================
  // PART 6 — Passage 1 (3 Diagnostic Questions, passageId: "diag-p1")
  // =========================================================================
  {
    id: "diag-p6-01",
    part: "part6",
    passageId: "diag-p1",
    passageTitle: DIAG_PASSAGE_1_TITLE,
    passageText: DIAG_PASSAGE_1_TEXT,
    prompt:
      "เลือกประโยคที่เหมาะที่สุดเพื่อเติมลงในช่องว่าง [1] ของบันทึกข้อความ",
    choices: [
      "The cafeteria will also introduce a new lunch menu next week.",
      "After IT confirms the specifications, the request is automatically forwarded to Finance for budget sign-off.",
      "Employees should return their parking passes before leaving the building.",
      "Stationery deliveries were previously handled by the reception desk on Fridays.",
    ],
    answerIndex: 1,
    explanationTh:
      "ประโยคก่อนหน้า [1] พูดถึงการให้ IT Helpdesk ตรวจสอบความเข้ากันได้ของแล็ปท็อป และย่อหน้าถัดไปขึ้นต้นว่า 'Once final approval is granted' (เมื่อได้รับอนุมัติขั้นสุดท้าย) ประโยคที่เชื่อมทั้งสองส่วนได้ลงตัวที่สุดคือ หลัง IT ยืนยันสเปกแล้ว คำขอจะถูกส่งต่อไปยังฝ่ายการเงินเพื่ออนุมัติงบ",
    ruleToRememberTh:
      "โจทย์เติมประโยคใน Part 6 ให้เช็กทั้ง 'ประโยคก่อนหน้า' และ 'ประโยคถัดไป' เพื่อหาคำเชื่อมลำดับเหตุการณ์",
    eliminationHintTh:
      "ตัดตัวเลือกเรื่องโรงอาหารและบัตรจอดรถเพราะหลุดประเด็นทันที ส่วนประโยคเรื่องเครื่องเขียนในอดีตไม่ต่อกับขั้นตอนอนุมัติแล็ปท็อป",
    suggestedReason: "time",
    isDiagnostic: true,
  },
  {
    id: "diag-p6-02",
    part: "part6",
    passageId: "diag-p1",
    passageTitle: DIAG_PASSAGE_1_TITLE,
    passageText: DIAG_PASSAGE_1_TEXT,
    prompt:
      'เลือกคำเชื่อมที่เหมาะที่สุดสำหรับช่องว่าง [2]: "_____, laptops require security configuration and usually take five business days to prepare."',
    choices: ["In contrast", "For example", "Therefore", "In addition"],
    answerIndex: 0,
    explanationTh:
      "ประโยคก่อนหน้าบอกว่ารายการเครื่องเขียนทั่วไปส่งให้ทุกวันอังคารและพฤหัสบดี (รวดเร็วตามรอบ) แต่ประโยคหลัง [2] บอกว่าแล็ปท็อปต้องตั้งค่าความปลอดภัยและใช้เวลา 5 วันทำการ เป็นการเปรียบเทียบความแตกต่าง จึงใช้ In contrast (ในทางตรงกันข้าม)",
    ruleToRememberTh:
      "อ่านความสัมพันธ์ระหว่าง 2 ประโยคเสมอ: ขัดแย้ง/เปรียบต่างใช้ In contrast / However, ยกตัวอย่างใช้ For example, ผลลัพธ์ใช้ Therefore",
    eliminationHintTh:
      "แล็ปท็อปไม่ใช่ตัวอย่างของเครื่องเขียน (ตัด For example) และไม่ได้เป็นผลจากรอบส่งอังคาร/พฤหัส (ตัด Therefore)",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },
  {
    id: "diag-p6-03",
    part: "part6",
    passageId: "diag-p1",
    passageTitle: DIAG_PASSAGE_1_TITLE,
    passageText: DIAG_PASSAGE_1_TEXT,
    prompt:
      'เลือกคำที่ถูกต้องสำหรับช่องว่าง [3]: "Please make sure at least one coordinator from each department _____ the session."',
    choices: ["to attend", "attending", "attends", "attendance"],
    answerIndex: 2,
    explanationTh:
      "หลัง make sure (that) ต้องเป็นประโยคที่มีประธานและกริยาแท้ ประธานคือ at least one coordinator (เอกพจน์) จึงต้องใช้กริยาแท้รูป Present Simple เติม -s คือ attends",
    ruleToRememberTh:
      "ระวังคำบุพบทหลอกสายตา (from each department): ประธานตัวจริงคือคำนามหน้าบุพบท (one coordinator = เอกพจน์)",
    eliminationHintTh:
      "ตัด to attend (Infinitive), attending (Participle ไม่มีกริยาช่วย) และ attendance (คำนาม) เพราะอนุประโยคนี้ยังขาดกริยาแท้",
    suggestedReason: "grammar",
    isDiagnostic: true,
  },

  // =========================================================================
  // PART 7 — Passage 2 (3 Diagnostic Questions, passageId: "diag-p2")
  // =========================================================================
  {
    id: "diag-p7-01",
    part: "part7",
    passageId: "diag-p2",
    passageTitle: DIAG_PASSAGE_2_TITLE,
    passageText: DIAG_PASSAGE_2_TEXT,
    prompt: "What is the main purpose of this e-mail?",
    choices: [
      "To request payment for an overdue June invoice",
      "To notify a client of a delayed freight delivery and fee reduction",
      "To confirm that a Saturday warehouse shift has been canceled",
      "To ask Ms. Wong to pick up her pallets at a highway depot",
    ],
    answerIndex: 1,
    explanationTh:
      "อีเมลฉบับนี้ส่งถึง Ms. Wong เพื่อแจ้งปรับกำหนดการส่งพัสดุพาเลต Order #FR-4821 จากวันพฤหัสบดีเป็นวันศุกร์ พร้อมแจ้งมอบส่วนลดค่าขนส่ง 10% เพื่อขออภัยในความล่าช้า",
    ruleToRememberTh:
      "คำถาม Main Purpose ใน Part 7 มักสรุปจากหัวข้อ Subject + ย่อหน้าแรกของอีเมล",
    eliminationHintTh:
      "ไม่มีการทวงหนี้ค้างชำระ ไม่ได้ยกเลิกกะวันเสาร์ และไม่ได้ให้ลูกค้าไปรับพัสดุเองที่สถานีทางหลวง จึงตัดตัวลวงทั้งสามออกได้ทันที",
    suggestedReason: "time",
    isDiagnostic: true,
  },
  {
    id: "diag-p7-02",
    part: "part7",
    passageId: "diag-p2",
    passageTitle: DIAG_PASSAGE_2_TITLE,
    passageText: DIAG_PASSAGE_2_TEXT,
    prompt: "According to the e-mail, why was Order #FR-4821 rescheduled?",
    choices: [
      "The Chiang Mai warehouse closed early on Thursday.",
      "Some pallets were damaged during loading.",
      "The delivery truck had to take a longer route because of bridge repairs.",
      "The client requested a Friday morning delivery window.",
    ],
    answerIndex: 2,
    explanationTh:
      "ย่อหน้า 2 ระบุชัดเจนว่า 'Due to temporary bridge repairs along Highway 11, our heavy-freight carrier has been rerouted, which adds roughly six hours to the transit time.' แปลว่าต้องเลี่ยงเส้นทางเพราะซ่อมสะพานทำให้ใช้เวลาเดินทางเพิ่มขึ้น",
    ruleToRememberTh:
      "TOEIC Part 7 ชอบ Paraphrase คำในบทความ: 'rerouted + adds six hours' = 'take a longer route'",
    eliminationHintTh:
      "หาคีย์เวิร์ด Due to ในบทความจะเจอสาเหตุโดยตรง ตัดตัวเลือกที่บทความไม่ได้พูดถึง (คลังปิดเร็ว/ของเสียหาย/ลูกค้าขอเลื่อนเอง)",
    suggestedReason: "careless",
    isDiagnostic: true,
  },
  {
    id: "diag-p7-03",
    part: "part7",
    passageId: "diag-p2",
    passageTitle: DIAG_PASSAGE_2_TITLE,
    passageText: DIAG_PASSAGE_2_TEXT,
    prompt:
      "What should Ms. Wong do if she wants to receive the 10% shipping fee waiver?",
    choices: [
      "Submit a discount claim form before June 15",
      "Call the dispatch desk at 555-0194 before 4:00 P.M. today",
      "Switch her delivery window to Saturday morning",
      "Nothing, because the discount will be applied automatically",
    ],
    answerIndex: 3,
    explanationTh:
      "ย่อหน้า 3 ระบุว่า 'Northstar Freight is automatically applying a 10% shipping fee waiver to your June invoice. No action is needed on your part to receive this discount.' จึงไม่ต้องทำอะไรเลย ส่วนลดจะถูกหักให้อัตโนมัติ",
    ruleToRememberTh:
      "ระวังกับดักตัวลวงที่เอาเงื่อนไขจากอีกย่อหน้ามาปนกัน: โทรก่อน 16:00 น. ใช้เฉพาะกรณีอยากเปลี่ยนไปส่งวันเสาร์เท่านั้น",
    eliminationHintTh:
      "สแกนหาคำว่า 10% shipping fee waiver แล้วอ่านประโยคถัดไปทันที จะเจอคำว่า No action is needed ตรงกับตัวเลือกที่ระบุว่าไม่ต้องทำอะไรเลย",
    suggestedReason: "careless",
    isDiagnostic: true,
  },

  // =========================================================================
  // PART 7 — Passage 3 (4 Diagnostic Questions, passageId: "diag-p3")
  // =========================================================================
  {
    id: "diag-p7-04",
    part: "part7",
    passageId: "diag-p3",
    passageTitle: DIAG_PASSAGE_3_TITLE,
    passageText: DIAG_PASSAGE_3_TEXT,
    prompt:
      "Why was the Q3 New-Hire Onboarding Workshop moved to Conference Room B?",
    choices: [
      "More people registered for the event than originally expected.",
      "The projectors in Training Room A broke on Thursday morning.",
      "Hannah asked for a room closer to the payroll office.",
      "The AV team needed a smaller room for testing videos.",
    ],
    answerIndex: 0,
    explanationTh:
      "ในส่วน [INTRANET NOTICE] ระบุไว้ว่า 'Due to higher-than-expected registration (42 attendees), we have moved the workshop to a larger room' คือมีผู้ลงทะเบียนมากกว่าที่คาดไว้",
    ruleToRememberTh:
      "โจทย์ที่มี 2 เอกสาร (Notice + Chat) ให้แยกแยะว่าข้อมูลอยู่ที่ส่วนไหนก่อนสแกน จะประหยัดเวลาได้มาก",
    eliminationHintTh:
      "คำว่า higher-than-expected registration ถูกถอดความตรงกับ More people registered ... than originally expected",
    suggestedReason: "time",
    isDiagnostic: true,
  },
  {
    id: "diag-p7-05",
    part: "part7",
    passageId: "diag-p3",
    passageTitle: DIAG_PASSAGE_3_TITLE,
    passageText: DIAG_PASSAGE_3_TEXT,
    prompt:
      "By when must presenters upload their final slide decks to the shared HR folder?",
    choices: [
      "Thursday at 10:17 A.M.",
      "Thursday at 3:00 P.M.",
      "Friday at 1:30 P.M.",
      "Friday at 4:00 P.M.",
    ],
    answerIndex: 1,
    explanationTh:
      "ทั้งในประกาศและในแชตของ Ploy ระบุตรงกันว่าวิทยากรต้องอัปโหลดสไลด์ฉบับสมบูรณ์ภายในวันพฤหัสบดีเวลา 15:00 น. (Thursday at 3:00 P.M.)",
    ruleToRememberTh:
      "โจทย์ถามเวลา/เดดไลน์ (By when) ให้ระวังตัวลวงที่เป็นเวลาส่งข้อความในแชต (10:17 A.M.) หรือเวลาเริ่มงาน (Friday 1:30 P.M.)",
    eliminationHintTh:
      "10:17 A.M. คือเวลาที่ Ploy พิมพ์แชต ส่วน Friday 1:30–4:00 P.M. คือเวลาจัดเวิร์กชอป ไม่ใช่เดดไลน์ส่งสไลด์",
    suggestedReason: "careless",
    isDiagnostic: true,
  },
  {
    id: "diag-p7-06",
    part: "part7",
    passageId: "diag-p3",
    passageTitle: DIAG_PASSAGE_3_TITLE,
    passageText: DIAG_PASSAGE_3_TEXT,
    prompt: "Who will present immediately after Ploy's welcome on Friday?",
    choices: [
      "Hannah",
      "An AV technician",
      "Kenji",
      "A newly hired employee",
    ],
    answerIndex: 2,
    explanationTh:
      "ในแชต Hannah แจ้งว่าจะมาช้า 10 นาทีเพราะนัดหมอฟัน จึงขอให้ Kenji ขึ้นนำเสนอช่วง IT security ต่อจากช่วงกล่าวต้อนรับของ Ploy และ Kenji ตอบตกลง ('I'm happy to go second') พร้อม Ploy ยืนยันว่าจะอัปเดตกำหนดการให้",
    ruleToRememberTh:
      "ในข้อความแชตกลุ่ม ต้องอ่านจนจบการตอบกลับเพื่อยืนยันว่าคำขอได้รับการตกลงจริงหรือไม่",
    eliminationHintTh:
      "Hannah เป็นคนขอสลับคิวเพราะมาสาย 10 นาที และคนที่ตกลงขึ้นเป็นลำดับที่สองต่อจาก Ploy คือ Kenji",
    suggestedReason: "time",
    isDiagnostic: true,
  },
  {
    id: "diag-p7-07",
    part: "part7",
    passageId: "diag-p3",
    passageTitle: DIAG_PASSAGE_3_TITLE,
    passageText: DIAG_PASSAGE_3_TEXT,
    prompt: "What is indicated about Hannah in the team chat?",
    choices: [
      "She still needs to finish creating her payroll slides.",
      "She needs to borrow a USB-C adapter from Kenji.",
      "She will miss the entire afternoon workshop.",
      "She has already submitted her presentation file.",
    ],
    answerIndex: 3,
    explanationTh:
      "เวลา 10:19 A.M. Hannah พิมพ์ว่า 'I just uploaded my payroll overview deck.' ซึ่งหมายความว่าเธอส่งไฟล์นำเสนอเรียบร้อยแล้ว (already submitted)",
    ruleToRememberTh:
      "คำว่า 'just uploaded my deck' ในแชตถูกเปลี่ยนสำนวนเป็น 'already submitted her presentation file' ในตัวเลือก",
    eliminationHintTh:
      "คนที่ถามเรื่อง USB-C adapter คือ Kenji ไม่ใช่ Hannah และเธอมาสายแค่ 10 นาทีไม่ได้ขาดทั้งงาน",
    suggestedReason: "vocab",
    isDiagnostic: true,
  },
];

// ===========================================================================
// EXTRA PRACTICE QUESTIONS (14 items: 8 Part 5 + 6 Part 7 across 2 passages)
// ===========================================================================
const PRAC_PASSAGE_1_TITLE =
  "Internal Career Posting: Bilingual Customer Success Coordinator";
const PRAC_PASSAGE_1_TEXT = `LOTUS CLOUD SYSTEMS — INTERNAL TRANSFER OPPORTUNITY
Position: Bilingual Customer Success Coordinator (Thai / English)
Location: Bangkok Head Office (Hybrid: 3 days in office, 2 days remote)
Application Deadline: September 20

About the Role:
Our Enterprise Support team is expanding and seeks a full-time employee who has been with Lotus Cloud Systems for at least twelve months. The selected candidate will guide corporate clients through software onboarding, lead monthly check-in calls, and collaborate with engineers to resolve technical tickets quickly.

Key Qualifications:
- Strong written and spoken communication in both Thai and English
- Experience preparing client status reports or training materials
- Ability to manage multiple accounts under tight deadlines

How to Apply:
Interested staff should log in to the HR Career Portal, attach an updated internal résumé, and notify their current manager prior to submitting an application. Shortlisted applicants will be invited for a 30-minute roleplay interview during the final week of September.`;

const PRAC_PASSAGE_2_TITLE =
  "Building Notice: Weekend Elevator Inspection at Riverview Business Tower";
const PRAC_PASSAGE_2_TEXT = `RIVERVIEW BUSINESS TOWER — PROPERTY MANAGEMENT NOTICE
Date: October 4
To: All Commercial Tenants and Office Managers

Please be advised that certified technicians from Crestline Lift Services will perform a mandatory annual safety inspection on all four main passenger elevators this Saturday, October 6, from 8:00 A.M. to 2:00 P.M.

During this six-hour window, passenger elevators #1 through #4 will be temporarily out of service. Tenants working over the weekend may use the service elevator located behind the north security desk to reach floors 2 through 18. Security personnel will be stationed in the lobby to assist visitors and control access.

Normal passenger elevator operation is expected to resume promptly at 2:00 P.M. If your company expects a large equipment delivery on Saturday, please reschedule it for Monday morning, as the service elevator will be reserved for passenger movement during the inspection.

For urgent questions, contact Property Management at ext. 4100 or management@riverviewtower.example.`;

export const PRACTICE_EXTRA_QUESTIONS: QuestionItem[] = [
  {
    id: "prac-p5-01",
    part: "part5",
    prompt:
      "The new inventory barcode scanner processes incoming shipments much _____ than the model we replaced last spring.",
    choices: ["fast", "faster", "fastest", "fastness"],
    answerIndex: 1,
    explanationTh:
      "มีคำบอกการเปรียบเทียบขั้นกว่าคือ much _____ than จึงต้องใช้ Comparative Adverb คือ faster (เร็วกว่ามาก)",
    ruleToRememberTh:
      "much / far / significantly + Comparative (-er / more ...) + than",
    eliminationHintTh:
      "เห็นคำว่า than ชัดเจน ให้ตัดขั้นปกติ (fast), ขั้นสูงสุด (fastest) และคำนาม (fastness) ออกทันที",
    suggestedReason: "grammar",
    isDiagnostic: false,
  },
  {
    id: "prac-p5-02",
    part: "part5",
    prompt:
      "Our legal counsel recommended _____ the vendor contract carefully before signing the renewal addendum.",
    choices: ["review", "to review", "reviewing", "reviewed"],
    answerIndex: 2,
    explanationTh:
      "กริยา recommend เมื่อไม่มีกรรมคนคั่น จะตามด้วย Gerund (V-ing) เสมอ จึงต้องใช้ reviewing",
    ruleToRememberTh:
      "กริยาที่ตามด้วย V-ing ใน TOEIC: recommend, suggest, consider, avoid, postpone, finish, enjoy",
    eliminationHintTh:
      "ระวังกับดัก to review! หลัง recommend ห้ามตามด้วย to V.inf ตรง ๆ ต้องใช้ V-ing",
    suggestedReason: "grammar",
    isDiagnostic: false,
  },
  {
    id: "prac-p5-03",
    part: "part5",
    prompt:
      "A summary of the regional customer survey results _____ attached to the bottom of this e-mail.",
    choices: ["is", "are", "were", "have been"],
    answerIndex: 0,
    explanationTh:
      "ประธานตัวจริงของประโยคคือ A summary (เอกพจน์) ไม่ใช่ results ที่อยู่ในวลีบุพบท of the regional customer survey results และเป็นข้อความแจ้งสถานะปัจจุบันของอีเมลนี้ จึงใช้ is",
    ruleToRememberTh:
      "A [Singular Noun] + of + [Plural Noun] -> กริยาต้องผันตามคำนามตัวหน้า (เอกพจน์)",
    eliminationHintTh:
      "ขีดฆ่าส่วนขยาย of the regional customer survey results ในใจ จะเห็นชัดว่า A summary ใช้กับ is เท่านั้น",
    suggestedReason: "grammar",
    isDiagnostic: false,
  },
  {
    id: "prac-p5-04",
    part: "part5",
    prompt:
      "All seasonal staff must complete the online data-privacy course _____ the end of next Wednesday.",
    choices: ["until", "by", "during", "while"],
    answerIndex: 1,
    explanationTh:
      "กริยา complete (ทำให้เสร็จสมบูรณ์) เป็นเหตุการณ์ที่ต้องเสร็จภายในเส้นตาย จึงต้องใช้ by (ภายใน/ไม่เกิน...) ไม่ใช่ until ที่ใช้กับกริยาต่อเนื่อง",
    ruleToRememberTh:
      "by + เดดไลน์ (ทำเสร็จภายใน...) | until + จุดสิ้นสุด (ทำต่อเนื่องไปจนถึง... เช่น open until 9 P.M.)",
    eliminationHintTh:
      "complete ไม่ใช่การกระทำที่ทำค้างไว้ต่อเนื่อง จึงตัด until ส่วน during/while ไม่เข้ากับ the end of",
    suggestedReason: "grammar",
    isDiagnostic: false,
  },
  {
    id: "prac-p5-05",
    part: "part5",
    prompt:
      "Please review the _____ brochure for detailed warranty terms and authorized repair centers.",
    choices: ["enclose", "enclosing", "enclosed", "enclosure"],
    answerIndex: 2,
    explanationTh:
      "โบรชัวร์ 'ถูกแนบมาด้วย' (Passive meaning) จึงต้องใช้ Past Participle (V3) ทำหน้าที่เป็น Adjective หน้าคำนาม brochure คือ enclosed",
    ruleToRememberTh:
      "enclosed / attached + Noun = เอกสารที่ถูกแนบมา (เช่น enclosed brochure, attached invoice)",
    eliminationHintTh:
      "โบรชัวร์ไม่ได้เป็นฝ่ายแนบสิ่งอื่นเอง จึงตัด enclosing และตัด enclose (V) กับ enclosure (N) ออก",
    suggestedReason: "grammar",
    isDiagnostic: false,
  },
  {
    id: "prac-p5-06",
    part: "part5",
    prompt:
      "The hotel will hold your corporate group rate _____ you confirm the final guest list by May 15.",
    choices: ["provided that", "despite", "unless", "otherwise"],
    answerIndex: 0,
    explanationTh:
      "provided that แปลว่า 'โดยมีเงื่อนไขว่า / หากว่า' (= on the condition that / if) เข้ากับความหมายว่าโรงแรมจะคงราคาพิเศษให้หากยืนยันรายชื่อแขกภายใน 15 พ.ค.",
    ruleToRememberTh:
      "provided (that) / as long as + S + V = โดยมีเงื่อนไขว่า (ใช้แทน if ในภาษาธุรกิจทางการ)",
    eliminationHintTh:
      "ตัด unless (เว้นแต่ว่า ความหมายกลับด้าน), despite (บุพบทใช้กับ S+V ไม่ได้) และ otherwise (ไม่เชื่อมสองประโยคโดยไม่มีเครื่องหมายวรรคตอน)",
    suggestedReason: "vocab",
    isDiagnostic: false,
  },
  {
    id: "prac-p5-07",
    part: "part5",
    prompt:
      "Starting next quarter, our retail branches will _____ a contactless payment system to shorten checkout queues.",
    choices: ["implement", "hesitate", "reside", "overhear"],
    answerIndex: 0,
    explanationTh:
      "implement แปลว่า 'นำมาใช้จริง / ดำเนินการตามระบบหรือนโยบาย' ใช้คู่กับ a system / a policy / a plan บ่อยมากในข้อสอบ TOEIC",
    ruleToRememberTh:
      "Collocation สำคัญ: implement a system / policy / strategy / procedure",
    eliminationHintTh:
      "hesitate (ลังเล), reside (พักอาศัย) และ overhear (บังเอิญได้ยิน) ล้วนไม่เข้ากับบริบทการติดตั้งระบบชำระเงิน",
    suggestedReason: "vocab",
    isDiagnostic: false,
  },
  {
    id: "prac-p5-08",
    part: "part5",
    prompt:
      "Wearing reflective safety vests is strictly _____ for all personnel entering the loading dock area.",
    choices: ["optional", "mandatory", "frequent", "portable"],
    answerIndex: 1,
    explanationTh:
      "คำวิเศษณ์ strictly (อย่างเคร่งครัด) ร่วมกับบริบทความปลอดภัยในเขตขนถ่ายสินค้า ชี้ชัดว่าต้องใช้ mandatory (บังคับ/จำเป็นต้องทำ)",
    ruleToRememberTh:
      "strictly mandatory / required = เป็นข้อบังคับอย่างเคร่งครัด (ตรงข้ามกับ optional = เลือกได้)",
    eliminationHintTh:
      "คำว่า strictly ขัดแย้งกับ optional (ไม่บังคับ) ส่วน frequent (บ่อย) และ portable (พกพาได้) ไม่เข้าความหมาย",
    suggestedReason: "vocab",
    isDiagnostic: false,
  },

  // Extra Passage 1 (3 Part 7 questions)
  {
    id: "prac-p7-01",
    part: "part7",
    passageId: "prac-p1",
    passageTitle: PRAC_PASSAGE_1_TITLE,
    passageText: PRAC_PASSAGE_1_TEXT,
    prompt: "Who is eligible to apply for this position?",
    choices: [
      "External contractors seeking a fully remote job",
      "Full-time Lotus Cloud Systems employees with at least one year of service",
      "Part-time interns who joined the Bangkok office last month",
      "Software engineers who speak only English",
    ],
    answerIndex: 1,
    explanationTh:
      "ประกาศระบุว่า 'seeks a full-time employee who has been with Lotus Cloud Systems for at least twelve months' ซึ่ง twelve months เท่ากับ one year และต้องสื่อสารได้ทั้งไทยและอังกฤษ",
    ruleToRememberTh:
      "ระวังการแปลงหน่วยเวลาใน Part 7: twelve months = one year, two weeks = a fortnight",
    eliminationHintTh:
      "หัวเรื่องบอกชัดว่า Internal Transfer Opportunity (ย้ายภายใน) จึงตัด External contractors และผู้ที่เพิ่งเข้าทำงานเดือนที่แล้วออกทันที",
    suggestedReason: "careless",
    isDiagnostic: false,
  },
  {
    id: "prac-p7-02",
    part: "part7",
    passageId: "prac-p1",
    passageTitle: PRAC_PASSAGE_1_TITLE,
    passageText: PRAC_PASSAGE_1_TEXT,
    prompt:
      "What must applicants do BEFORE submitting their application on the HR Career Portal?",
    choices: [
      "Complete a 30-minute roleplay interview",
      "Lead a monthly check-in call with corporate clients",
      "Inform their current manager",
      "Relocate to a branch outside Bangkok",
    ],
    answerIndex: 2,
    explanationTh:
      "ส่วน How to Apply ระบุว่า '...and notify their current manager prior to submitting an application.' โดย prior to = before และ notify = inform",
    ruleToRememberTh:
      "จำคำพ้องความหมายยอดฮิต: notify = inform (แจ้งให้ทราบ) | prior to = before (ก่อน)",
    eliminationHintTh:
      "Roleplay interview เกิดขึ้นหลังจากผ่านการคัดเลือกรอบแรกแล้ว (Shortlisted applicants) จึงไม่ใช่สิ่งที่ต้องทำก่อนยื่นใบสมัคร",
    suggestedReason: "vocab",
    isDiagnostic: false,
  },
  {
    id: "prac-p7-03",
    part: "part7",
    passageId: "prac-p1",
    passageTitle: PRAC_PASSAGE_1_TITLE,
    passageText: PRAC_PASSAGE_1_TEXT,
    prompt: "How many days per week is the employee expected to work remotely?",
    choices: ["One day", "Two days", "Three days", "Five days"],
    answerIndex: 1,
    explanationTh:
      "บรรทัด Location ระบุว่า '(Hybrid: 3 days in office, 2 days remote)' จึงทำงานจากทางไกล (remote) สัปดาห์ละ 2 วัน",
    ruleToRememberTh:
      "อ่านโจทย์ให้ชัดว่าถาม 'in office' หรือ 'remote' เพื่อป้องกันความสะเพร่า",
    eliminationHintTh:
      "ระวังอย่าเผลอเลือก 3 days เพราะนั่นคือจำนวนวันเข้าออฟฟิศ ไม่ใช่วัน remote",
    suggestedReason: "careless",
    isDiagnostic: false,
  },

  // Extra Passage 2 (3 Part 7 questions)
  {
    id: "prac-p7-04",
    part: "part7",
    passageId: "prac-p2",
    passageTitle: PRAC_PASSAGE_2_TITLE,
    passageText: PRAC_PASSAGE_2_TEXT,
    prompt:
      "How long will the four main passenger elevators be out of service on Saturday?",
    choices: ["Two hours", "Four hours", "Six hours", "Eight hours"],
    answerIndex: 2,
    explanationTh:
      "ประกาศระบุเวลาตั้งแต่ 8:00 A.M. ถึง 2:00 P.M. และย้ำในย่อหน้าสองว่า 'During this six-hour window'",
    ruleToRememberTh:
      "โจทย์ถามระยะเวลา ให้ตรวจสอบทั้งช่วงเวลาเริ่มต้น-สิ้นสุดและคำระบุระยะเวลาในย่อหน้าถัดไป",
    eliminationHintTh:
      "8:00 A.M. ถึง 2:00 P.M. (14:00) คือ 6 ชั่วโมง ระวังอย่าสับสนกับจำนวนลิฟต์ 4 ตัว",
    suggestedReason: "careless",
    isDiagnostic: false,
  },
  {
    id: "prac-p7-05",
    part: "part7",
    passageId: "prac-p2",
    passageTitle: PRAC_PASSAGE_2_TITLE,
    passageText: PRAC_PASSAGE_2_TEXT,
    prompt:
      "How can employees reach upper floors on Saturday morning during the inspection?",
    choices: [
      "By taking passenger elevator #1",
      "By using the service elevator behind the north security desk",
      "By entering through an adjacent building",
      "By booking a technician escort at ext. 4100",
    ],
    answerIndex: 1,
    explanationTh:
      "ย่อหน้า 2 ระบุว่า 'Tenants working over the weekend may use the service elevator located behind the north security desk to reach floors 2 through 18.'",
    ruleToRememberTh:
      "สแกนหาคำว่า may use / alternative เพื่อหาทางเลือกชั่วคราวในประกาศซ่อมบำรุง",
    eliminationHintTh:
      "ลิฟต์โดยสาร #1 ถึง #4 หยุดให้บริการทั้งหมด และเบอร์ภายใน ext. 4100 มีไว้สำหรับคำถามเร่งด่วน ไม่ใช่การจองช่างนำทาง",
    suggestedReason: "time",
    isDiagnostic: false,
  },
  {
    id: "prac-p7-06",
    part: "part7",
    passageId: "prac-p2",
    passageTitle: PRAC_PASSAGE_2_TITLE,
    passageText: PRAC_PASSAGE_2_TEXT,
    prompt:
      "What are companies advised to do if they expect a large equipment delivery on Saturday?",
    choices: [
      "Move the delivery to Monday morning",
      "Drop the equipment at the north security desk",
      "Deliver the items between 8:00 A.M. and 2:00 P.M.",
      "Ask Crestline Lift Services to unload the truck",
    ],
    answerIndex: 0,
    explanationTh:
      "ย่อหน้า 3 ระบุชัดเจนว่า 'If your company expects a large equipment delivery on Saturday, please reschedule it for Monday morning'",
    ruleToRememberTh:
      "reschedule for [day] = move [the event/delivery] to [day]",
    eliminationHintTh:
      "ลิฟต์ขนของถูกสงวนไว้ให้คนโดยสารในช่วงตรวจซ่อม จึงห้ามขนของชิ้นใหญ่วันเสาร์และให้เลื่อนไปเช้าวันจันทร์",
    suggestedReason: "vocab",
    isDiagnostic: false,
  },
];

export const ALL_BUNDLED_QUESTIONS: QuestionItem[] = [
  ...DIAGNOSTIC_QUESTIONS,
  ...PRACTICE_EXTRA_QUESTIONS,
];
