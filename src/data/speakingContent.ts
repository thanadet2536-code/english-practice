import type { ShadowingItem, SpeakingScenario } from "../types.ts";

export interface FreeTalkTopic {
  id: string;
  titleTh: string;
  starterEn: string;
  starterTh: string;
  systemContextEn: string;
}

export const SHADOWING_ITEMS: ShadowingItem[] = [
  {
    id: "shadow-01",
    sentenceEn: "I will send you the updated project schedule before three o'clock today.",
    meaningTh: "ฉันจะส่งตารางโครงการที่อัปเดตแล้วให้คุณก่อนบ่ายสามโมงวันนี้",
    focusTh: "เชื่อมเสียง send you และเน้นเสียงหนักที่ UP-dated / SCHED-ule",
    category: "Meeting",
  },
  {
    id: "shadow-02",
    sentenceEn: "Could we move Friday's review meeting to Monday morning instead?",
    meaningTh: "เราขอเลื่อนประชุมทบทวนงานวันศุกร์ไปเป็นเช้าวันจันทร์แทนได้ไหมครับ/คะ",
    focusTh: "ยกน้ำเสียงสูงท้ายประโยคคำถาม Yes/No และออกเสียงตัว v ใน move ให้ชัด",
    category: "Meeting",
  },
  {
    id: "shadow-03",
    sentenceEn: "Thank you for getting back to me so quickly about the invoice.",
    meaningTh: "ขอบคุณที่ตอบกลับฉันอย่างรวดเร็วเรื่องใบแจ้งหนี้นะครับ/คะ",
    focusTh: "เชื่อมคำ getting back to me เป็นจังหวะเดียว และเน้นเสียง IN-voice",
    category: "Email & Follow-up",
  },
  {
    id: "shadow-04",
    sentenceEn: "Please let me know if you need any additional details for the report.",
    meaningTh: "หากคุณต้องการรายละเอียดเพิ่มเติมสำหรับรายงาน กรุณาแจ้งให้ฉันทราบได้เลย",
    focusTh: "พูดกลุ่มคำ Please let me know อย่างลื่นไหล เน้นเสียง ad-DI-tion-al",
    category: "Email & Follow-up",
  },
  {
    id: "shadow-05",
    sentenceEn: "I apologize for the delay and will follow up with our carrier right away.",
    meaningTh: "ต้องขออภัยในความล่าช้าด้วยครับ/ค่ะ และจะรีบติดตามกับบริษัทขนส่งให้ทันที",
    focusTh: "เน้นเสียง a-POL-o-gize และเชื่อมเสียง follow up with / right away",
    category: "Customer Service",
  },
  {
    id: "shadow-06",
    sentenceEn: "Your replacement unit is covered under warranty and ships free of charge.",
    meaningTh: "เครื่องทดแทนของคุณอยู่ในเงื่อนไขการรับประกันและจัดส่งให้ฟรีครับ/ค่ะ",
    focusTh: "เน้นคำสำคัญ re-PLACE-ment / WAR-ran-ty และออกเสียง s ท้ายคำ ships",
    category: "Customer Service",
  },
  {
    id: "shadow-07",
    sentenceEn: "Our warehouse team verified the shipment quantity before loading the truck.",
    meaningTh: "ทีมคลังสินค้าของเราตรวจสอบจำนวนสินค้าเรียบร้อยแล้วก่อนนำขึ้นรถบรรทุก",
    focusTh: "ออกเสียงท้าย -ed ใน verified เป็นเสียง /d/ และออกเสียง th ใน the ให้ชัด",
    category: "Logistics",
  },
  {
    id: "shadow-08",
    sentenceEn: "Could you confirm the estimated arrival time for order forty-eight twenty?",
    meaningTh: "ช่วยยืนยันเวลาที่คาดว่าจะมาถึงของคำสั่งซื้อหมายเลข 4820 ให้หน่อยได้ไหมครับ/คะ",
    focusTh: "เน้นจังหวะคำว่า con-FIRM / ES-ti-ma-ted / ar-RI-val",
    category: "Logistics",
  },
  {
    id: "shadow-09",
    sentenceEn: "One of my key strengths is staying calm and organized under tight deadlines.",
    meaningTh: "หนึ่งในจุดแข็งหลักของฉันคือการมีสติและจัดระบบงานได้ดีภายใต้กำหนดส่งที่กระชั้นชิด",
    focusTh: "ออกเสียงควบกล้ำ str- ใน strengths และเชื่อมคำ calm and organized",
    category: "Interview",
  },
  {
    id: "shadow-10",
    sentenceEn: "I enjoy collaborating with cross-functional teams to resolve complex customer issues.",
    meaningTh: "ฉันชอบทำงานร่วมกับทีมต่างสายงานเพื่อช่วยแก้ปัญหาที่ซับซ้อนให้ลูกค้า",
    focusTh: "เน้นพยางค์ col-LAB-o-ra-ting และออกเสียง /z/ ในคำว่า re-SOLVE",
    category: "Interview",
  },
  {
    id: "shadow-11",
    sentenceEn: "Hello, I have a reservation under my name for two nights starting tonight.",
    meaningTh: "สวัสดีครับ/ค่ะ ฉันมีการจองห้องพักในชื่อของฉันไว้สองคืนเริ่มคืนนี้",
    focusTh: "เชื่อมคำ have a / under my name และเน้นเสียง res-er-VA-tion",
    category: "Business Travel",
  },
  {
    id: "shadow-12",
    sentenceEn: "Excuse me, could you tell me which gate the flight to Singapore departs from?",
    meaningTh: "ขอโทษนะครับ/คะ ช่วยบอกได้ไหมว่าเที่ยวบินไปสิงคโปร์ออกที่ประตูไหน",
    focusTh: "ออกเสียง ch ใน which และเชื่อมเสียง departs from อย่างเป็นธรรมชาติ",
    category: "Business Travel",
  },
];

export const SPEAKING_SCENARIOS: SpeakingScenario[] = [
  // =========================================================================
  // SCENARIO 1: Daily Work Standup
  // =========================================================================
  {
    id: "scenario-standup",
    titleTh: "อัปเดตงานประจำวันในทีม (Daily Work Standup)",
    contextTh:
      "คุณกำลังประชุมสแตนด์อัปตอนเช้า 15 นาทีกับหัวหน้าทีม เพื่อรายงานงานที่ทำเสร็จแล้ว แผนวันนี้ และจุดที่ติดขัด",
    category: "work",
    turns: [
      {
        id: "turn-standup-1",
        coachEn:
          "Good morning! Let's start with your update. What did you finish yesterday?",
        coachTh: "สวัสดีตอนเช้า! เริ่มจากอัปเดตของคุณก่อนเลย เมื่อวานทำอะไรเสร็จไปบ้าง?",
        hintTh: "บอกงานที่เสร็จแล้วอย่างสั้นกระชับ (เช่น รายงาน ใบแจ้งหนี้ หรือส่งให้ลูกค้าตรวจ)",
        sampleAnswerEn:
          "Good morning. Yesterday I finished the monthly sales report and sent it to the finance team for review.",
        sampleAnswerTh:
          "สวัสดีตอนเช้าครับ เมื่อวานผมทำรายงานยอดขายประจำเดือนเสร็จแล้ว และส่งให้ทีมการเงินตรวจเรียบร้อยครับ",
        keyPhrases: ["yesterday", "finished", "report"],
        timeLimitSec: 25,
      },
      {
        id: "turn-standup-2",
        coachEn:
          "Great progress. What is your top priority for today?",
        coachTh: "คืบหน้าดีมาก แล้วงานสำคัญอันดับหนึ่งของวันนี้คืออะไร?",
        hintTh: "ใช้คำว่า today / priority / prepare หรือ follow up เพื่อบอกเป้าหมายหลักวันนี้",
        sampleAnswerEn:
          "My top priority today is to prepare the slides for tomorrow's client presentation and confirm the meeting agenda.",
        sampleAnswerTh:
          "งานสำคัญอันดับหนึ่งวันนี้คือเตรียมสไลด์สำหรับนำเสนอลูกค้าพรุ่งนี้ และยืนยันวาระการประชุมครับ",
        keyPhrases: ["priority", "today", "prepare"],
        timeLimitSec: 25,
      },
      {
        id: "turn-standup-3",
        coachEn:
          "Are there any blockers or anything you need support with from the team?",
        coachTh: "มีจุดไหนติดขัด หรืออยากให้ทีมช่วยซัพพอร์ตเรื่องอะไรไหม?",
        hintTh: "บอกจุดที่กำลังรอ (waiting for / need approval) หรือบอกเวลาที่คาดว่าจะเสร็จ",
        sampleAnswerEn:
          "I am still waiting for final approval on the pricing sheet, so I would appreciate a quick follow-up before noon.",
        sampleAnswerTh:
          "ผมยังรออนุมัติขั้นสุดท้ายสำหรับตารางราคาอยู่ครับ ถ้าช่วยเร่งติดตามให้ก่อนเที่ยงจะขอบคุณมากเลย",
        keyPhrases: ["waiting for", "approval", "before noon"],
        timeLimitSec: 30,
      },
    ],
  },

  // =========================================================================
  // SCENARIO 2: Following Up on a Delayed Order
  // =========================================================================
  {
    id: "scenario-delayed-order",
    titleTh: "ตามพัสดุล่าช้ากับซัพพลายเออร์ (Following Up on a Delayed Order)",
    contextTh:
      "พัสดุอุปกรณ์สำนักงานที่บริษัทสั่งซื้อมาช้ากว่ากำหนด 2 วัน คุณโทรไปตามสถานะกับฝ่ายบริการลูกค้าของซัพพลายเออร์",
    category: "toeic",
    turns: [
      {
        id: "turn-order-1",
        coachEn:
          "Thank you for calling Pacific Office Supply. How may I help you today?",
        coachTh: "ขอบคุณที่โทรหา Pacific Office Supply วันนี้ให้ช่วยดูแลเรื่องอะไรดีคะ?",
        hintTh: "บอกจุดประสงค์ชัดเจนว่าโทรมาตามพัสดุล่าช้า พร้อมระบุเลขคำสั่งซื้อ",
        sampleAnswerEn:
          "Hello, I am calling to follow up on a delayed shipment for order number four-eight-two-one.",
        sampleAnswerTh:
          "สวัสดีครับ ผมโทรมาติดตามพัสดุที่จัดส่งล่าช้าของคำสั่งซื้อหมายเลข 4821 ครับ",
        keyPhrases: ["follow up", "delayed", "order"],
        timeLimitSec: 25,
      },
      {
        id: "turn-order-2",
        coachEn:
          "I see your order in our system. It was held up at the regional hub due to weather. When do you need it delivered by?",
        coachTh:
          "เห็นข้อมูลคำสั่งซื้อในระบบแล้วค่ะ พัสดุค้างอยู่ที่ศูนย์กระจายสินค้าเพราะสภาพอากาศ คุณจำเป็นต้องได้รับภายในเมื่อไรคะ?",
        hintTh: "ระบุวันเวลาที่ต้องการรับของอย่างชัดเจน (เช่น by Thursday afternoon) และบอกเหตุผลสั้น ๆ",
        sampleAnswerEn:
          "We really need the shipment by Thursday afternoon because our new staff orientation starts on Friday morning.",
        sampleAnswerTh:
          "เราจำเป็นต้องได้รับสินค้าภายในบ่ายวันพฤหัสบดีครับ เพราะงานปฐมนิเทศพนักงานใหม่เริ่มเช้าวันศุกร์",
        keyPhrases: ["need", "by Thursday", "shipment"],
        timeLimitSec: 30,
      },
      {
        id: "turn-order-3",
        coachEn:
          "Understood. I will upgrade your parcel to express courier at no extra cost. Is there anything else I can assist you with?",
        coachTh:
          "รับทราบค่ะ ดิฉันจะอัปเกรดพัสดุเป็นส่งด่วนให้โดยไม่มีค่าใช้จ่ายเพิ่มเติม มีเรื่องอื่นให้ช่วยอีกไหมคะ?",
        hintTh: "กล่าวขอบคุณ และขอให้ส่งเลขติดตามพัสดุ (tracking number) ทางอีเมลเพื่อยืนยัน",
        sampleAnswerEn:
          "Thank you so much. Could you please send me the updated tracking number by e-mail to confirm?",
        sampleAnswerTh:
          "ขอบคุณมากครับ รบกวนช่วยส่งหมายเลขติดตามพัสดุอันใหม่มาทางอีเมลเพื่อยืนยันด้วยได้ไหมครับ",
        keyPhrases: ["thank you", "tracking number", "confirm"],
        timeLimitSec: 25,
      },
    ],
  },

  // =========================================================================
  // SCENARIO 3: Rescheduling a Client Meeting
  // =========================================================================
  {
    id: "scenario-reschedule",
    titleTh: "ขอเลื่อนนัดประชุมกับลูกค้า (Rescheduling a Client Meeting)",
    contextTh:
      "ตารางประชุมของคุณเกิดชนกับงานเร่งด่วน จึงต้องโทรไปขออภัยลูกค้าและเสนอเวลาประชุมใหม่ที่สุภาพและมืออาชีพ",
    category: "work",
    turns: [
      {
        id: "turn-reschedule-1",
        coachEn:
          "Hi there, thanks for calling. Are we still all set for our project review tomorrow at two?",
        coachTh: "สวัสดีครับ ขอบคุณที่โทรมา พรุ่งนี้บ่ายสองเรายังประชุมรีวิวโปรเจกต์ตามเดิมใช่ไหม?",
        hintTh: "ขอโทษอย่างสุภาพ แจ้งว่ามีตารางชนกัน และขอเลื่อนนัดประชุม (reschedule)",
        sampleAnswerEn:
          "I sincerely apologize for the short notice, but I have an urgent scheduling conflict and need to reschedule our meeting.",
        sampleAnswerTh:
          "ต้องขออภัยอย่างสูงที่แจ้งกระชั้นชิดนะครับ พอดีผมติดภารกิจด่วนเวลาชนกัน จึงขอเลื่อนนัดประชุมของเราออกไปหน่อยได้ไหมครับ",
        keyPhrases: ["apologize", "conflict", "reschedule"],
        timeLimitSec: 30,
      },
      {
        id: "turn-reschedule-2",
        coachEn:
          "No problem, these things happen. What alternative times work best for you this week?",
        coachTh: "ไม่เป็นไรเลยครับ เรื่องแบบนี้เกิดขึ้นได้ แล้วสัปดาห์นี้คุณสะดวกช่วงเวลาไหนแทนดี?",
        hintTh: "เสนอเวลาสำรองให้ลูกค้าเลือก 2 ตัวเลือก เช่น Thursday morning หรือ Friday afternoon",
        sampleAnswerEn:
          "Would Thursday at ten in the morning or Friday at two in the afternoon work better for your team?",
        sampleAnswerTh:
          "ไม่ทราบว่าวันพฤหัสบดีสิบโมงเช้า หรือวันศุกร์บ่ายสองโมง ช่วงไหนสะดวกสำหรับทีมคุณมากกว่าครับ?",
        keyPhrases: ["Thursday", "Friday", "work better"],
        timeLimitSec: 25,
      },
      {
        id: "turn-reschedule-3",
        coachEn:
          "Thursday at ten sounds great. I will adjust my calendar on my side.",
        coachTh: "วันพฤหัสบดีสิบโมงเหมาะเลยครับ เดี๋ยวผมปรับปฏิทินฝั่งผมไว้ให้",
        hintTh: "ขอบคุณที่เข้าใจ และบอกว่าจะส่งปฏิทินนัดหมายใหม่พร้อมวาระประชุมให้ทันที",
        sampleAnswerEn:
          "Thank you for understanding. I will send an updated calendar invite and the meeting agenda right after this call.",
        sampleAnswerTh:
          "ขอบคุณมากครับที่เข้าใจ เดี๋ยวผมจะส่งคำเชิญในปฏิทินฉบับอัปเดตพร้อมวาระประชุมให้ทันทีหลังวางสายครับ",
        keyPhrases: ["thank you", "calendar invite", "agenda"],
        timeLimitSec: 25,
      },
    ],
  },

  // =========================================================================
  // SCENARIO 4: Welcoming an Office Visitor
  // =========================================================================
  {
    id: "scenario-visitor",
    titleTh: "ต้อนรับผู้มาติดต่อที่สำนักงาน (Welcoming an Office Visitor)",
    contextTh:
      "ลูกค้าชาวต่างชาติเดินทางมาที่สำนักงานของคุณเป็นครั้งแรก คุณออกไปต้อนรับที่ล็อบบี้และพาไปยังห้องประชุม",
    category: "daily",
    turns: [
      {
        id: "turn-visitor-1",
        coachEn:
          "Hello! I'm David Grant from Horizon Retail. I have an eleven o'clock appointment with your operations manager.",
        coachTh:
          "สวัสดีครับ ผมเดวิด แกรนต์ จาก Horizon Retail มีนัดเวลา 11 โมงกับผู้จัดการฝ่ายปฏิบัติการครับ",
        hintTh: "กล่าวต้อนรับอย่างอบอุ่น แนะนำชื่อตัวเอง และถามไถ่การเดินทางสั้น ๆ",
        sampleAnswerEn:
          "Welcome to our office, Mr. Grant. I am glad you made it safely. How was your trip here today?",
        sampleAnswerTh:
          "ยินดีต้อนรับสู่สำนักงานของเราครับคุณแกรนต์ ยินดีที่เดินทางมาถึงโดยสวัสดิภาพ การเดินทางมาที่นี่วันนี้เป็นอย่างไรบ้างครับ?",
        keyPhrases: ["welcome", "office", "trip"],
        timeLimitSec: 25,
      },
      {
        id: "turn-visitor-2",
        coachEn:
          "The traffic was surprisingly light, so I arrived ten minutes early. Where should I wait?",
        coachTh: "รถไม่ค่อยติดอย่างที่คิดครับ เลยมาถึงก่อนเวลาสิบนาที ผมควรไปรอที่ไหนดีครับ?",
        hintTh: "เชิญไปรอที่ห้องประชุม (conference room) และเสนอน้ำดื่ม กาแฟ หรือชา",
        sampleAnswerEn:
          "Please follow me to the conference room on the fourth floor. Can I get you some water, tea, or coffee while you wait?",
        sampleAnswerTh:
          "เชิญตามผมไปที่ห้องประชุมชั้น 4 ได้เลยครับ ระหว่างรอรับน้ำเปล่า ชา หรือกาแฟดีไหมครับ?",
        keyPhrases: ["follow me", "conference room", "coffee"],
        timeLimitSec: 30,
      },
      {
        id: "turn-visitor-3",
        coachEn:
          "A glass of water would be lovely, thank you. Do you have guest Wi-Fi I could connect to?",
        coachTh: "ขอน้ำเปล่าสักแก้วก็ดีครับ ขอบคุณมาก ที่นี่มี Wi-Fi สำหรับแขกให้เชื่อมต่อไหมครับ?",
        hintTh: "บอกว่าจะเอาน้ำมาให้ พร้อมแจ้งข้อมูล Guest Wi-Fi และบอกว่าผู้จัดการจะมาในอีกไม่กี่นาที",
        sampleAnswerEn:
          "Certainly. The guest Wi-Fi password is printed on the card on the table, and our manager will join you in just a few minutes.",
        sampleAnswerTh:
          "ได้เลยครับ รหัส Guest Wi-Fi พิมพ์อยู่บนการ์ดบนโต๊ะ และผู้จัดการของเราจะเข้ามาพบคุณในอีกไม่กี่นาทีครับ",
        keyPhrases: ["certainly", "password", "few minutes"],
        timeLimitSec: 30,
      },
    ],
  },

  // =========================================================================
  // SCENARIO 5: Job Interview
  // =========================================================================
  {
    id: "scenario-interview",
    titleTh: "สัมภาษณ์งาน — จุดแข็งและการแก้ปัญหา (Job Interview)",
    contextTh:
      "คุณกำลังสัมภาษณ์งานตำแหน่งผู้ประสานงานธุรกิจเป็นภาษาอังกฤษ ผู้สัมภาษณ์ถามถึงจุดแข็ง ประสบการณ์แก้ปัญหา และคำถามปิดท้าย",
    category: "toeic",
    turns: [
      {
        id: "turn-interview-1",
        coachEn:
          "Thanks for coming in today. To start, what would you say is your strongest workplace skill?",
        coachTh:
          "ขอบคุณที่มาวันนี้ครับ เริ่มต้นเลย คุณคิดว่าทักษะการทำงานที่เป็นจุดแข็งที่สุดของคุณคืออะไร?",
        hintTh: "ระบุจุดแข็งชัดเจน 1–2 อย่าง (เช่น communication / time management) พร้อมยกผลลัพธ์สั้น ๆ",
        sampleAnswerEn:
          "My strongest skill is clear communication and time management, which helps me meet tight deadlines without sacrificing quality.",
        sampleAnswerTh:
          "จุดแข็งที่สุดของผมคือการสื่อสารที่ชัดเจนและการบริหารเวลา ซึ่งช่วยให้ส่งงานทันเส้นตายโดยไม่ลดคุณภาพครับ",
        keyPhrases: ["strongest", "communication", "deadlines"],
        timeLimitSec: 35,
      },
      {
        id: "turn-interview-2",
        coachEn:
          "Can you tell me about a time you resolved an unexpected problem at work?",
        coachTh: "ช่วยเล่าเหตุการณ์ที่คุณเคยแก้ไขปัญหาเฉพาะหน้าที่ไม่คาดคิดในที่ทำงานให้ฟังหน่อยได้ไหม?",
        hintTh: "ใช้โครงสร้างสั้น ๆ: เกิดปัญหาอะไร -> คุณทำอะไร (contacted / reorganized) -> ผลลัพธ์ (resolved on time)",
        sampleAnswerEn:
          "When a key supplier delayed a delivery last year, I quickly contacted a backup vendor and resolved the shortage before our launch date.",
        sampleAnswerTh:
          "ปีที่แล้วตอนซัพพลายเออร์หลักส่งของล่าช้า ผมรีบติดต่อผู้จัดหาสำรองและแก้ปัญหาของขาดได้ทันก่อนวันเปิดตัวครับ",
        keyPhrases: ["delayed", "vendor", "resolved"],
        timeLimitSec: 35,
      },
      {
        id: "turn-interview-3",
        coachEn:
          "That is a solid example. Before we finish, do you have any questions for me about the team or role?",
        coachTh: "เป็นตัวอย่างที่ดีมากครับ ก่อนจบการสัมภาษณ์ คุณมีคำถามอะไรเกี่ยวกับทีมหรือตำแหน่งนี้ไหม?",
        hintTh: "ถามคำถามที่แสดงความตั้งใจจริง เช่น เป้าหมายสำคัญในช่วง 3 เดือนแรก หรือการทำงานร่วมกันในทีม",
        sampleAnswerEn:
          "Yes, thank you. What would be the main priority for the person in this role during the first ninety days?",
        sampleAnswerTh:
          "มีครับ ขอบคุณครับ อยากทราบว่าเป้าหมายสำคัญอันดับแรกของตำแหน่งนี้ในช่วง 90 วันแรกคืออะไรครับ?",
        keyPhrases: ["priority", "role", "first ninety days"],
        timeLimitSec: 30,
      },
    ],
  },

  // =========================================================================
  // SCENARIO 6: Business Travel
  // =========================================================================
  {
    id: "scenario-travel",
    titleTh: "เดินทางทำงาน — เช็กอินโรงแรมและเวลาขึ้นเครื่อง (Business Travel)",
    contextTh:
      "คุณเดินทางไปประชุมธุรกิจที่ต่างประเทศ กำลังเช็กอินเข้าโรงแรม สอบถามเรื่องอาหารเช้าและรถรับส่งไปสนามบิน",
    category: "travel",
    turns: [
      {
        id: "turn-travel-1",
        coachEn:
          "Good evening and welcome to Harbor View Hotel. Are you checking in tonight?",
        coachTh: "สวัสดีตอนเย็นและยินดีต้อนรับสู่โรงแรม Harbor View ค่ะ วันนี้มาเช็กอินใช่ไหมคะ?",
        hintTh: "บอกว่ามาเช็กอิน แจ้งว่าจองไว้กี่คืน และยื่นพาสปอร์ต/หลักฐานการจอง",
        sampleAnswerEn:
          "Good evening. Yes, I have a reservation for three nights under my company account, and here is my passport.",
        sampleAnswerTh:
          "สวัสดีตอนเย็นครับ ใช่ครับ ผมจองไว้สามคืนในนามบริษัท และนี่พาสปอร์ตของผมครับ",
        keyPhrases: ["reservation", "nights", "passport"],
        timeLimitSec: 25,
      },
      {
        id: "turn-travel-2",
        coachEn:
          "Everything looks confirmed, and your room is on the twelfth floor. Would you like any information about our hotel facilities?",
        coachTh: "ข้อมูลยืนยันเรียบร้อยค่ะ ห้องของคุณอยู่ชั้น 12 ต้องการทราบข้อมูลสิ่งอำนวยความสะดวกของโรงแรมเพิ่มเติมไหมคะ?",
        hintTh: "ถามเรื่องเวลาอาหารเช้า (breakfast) และขอใบเสร็จเต็มรูปแบบ (receipt / invoice) สำหรับเบิกบริษัท",
        sampleAnswerEn:
          "Yes, please. What time does breakfast start tomorrow, and can I receive an itemized invoice for my company expense report?",
        sampleAnswerTh:
          "ขอสอบถามหน่อยครับ พรุ่งนี้อาหารเช้าเริ่มกี่โมง และผมสามารถขอใบแจ้งหนี้แบบแยกรายการเพื่อเบิกค่าใช้จ่ายบริษัทได้ไหมครับ?",
        keyPhrases: ["breakfast", "invoice", "expense"],
        timeLimitSec: 30,
      },
      {
        id: "turn-travel-3",
        coachEn:
          "Breakfast opens at six-thirty, and we will prepare your itemized invoice at checkout. Do you need an airport shuttle on Friday?",
        coachTh:
          "อาหารเช้าเปิด 6:30 น. ค่ะ และเราจะเตรียมใบแจ้งหนี้ให้ตอนเช็กเอาต์ วันศุกร์ต้องการจองรถรับส่งสนามบินไหมคะ?",
        hintTh: "แจ้งเวลาเที่ยวบิน (flight departs) และขอจองรถรับส่งสนามบิน (airport shuttle) ล่วงหน้า",
        sampleAnswerEn:
          "Yes, please book me on the airport shuttle at seven in the morning because my flight departs at ten o'clock.",
        sampleAnswerTh:
          "ต้องการครับ รบกวนจองรถรับส่งสนามบินรอบเจ็ดโมงเช้าให้ผมด้วย เพราะเที่ยวบินออกสิบโมงครับ",
        keyPhrases: ["airport shuttle", "flight", "morning"],
        timeLimitSec: 25,
      },
    ],
  },
];

export const FREE_TALK_TOPICS: FreeTalkTopic[] = [
  {
    id: "freetalk-workday",
    titleTh: "คุยเรื่องงานประจำวันและการจัดลำดับความสำคัญ",
    starterEn:
      "Hi! Tell me a little about what you are working on this week and which task feels most challenging.",
    starterTh:
      "สวัสดี! เล่าให้ฟังหน่อยว่าสัปดาห์นี้คุณกำลังทำโปรเจกต์หรืองานอะไรอยู่ และชิ้นไหนท้าทายที่สุด?",
    systemContextEn:
      "Act as a friendly bilingual English workplace coach. Keep turns concise (2-3 sentences), ask natural follow-up questions about daily tasks and priorities, and gently suggest one clearer business English phrase after each user reply.",
  },
  {
    id: "freetalk-client-service",
    titleTh: "รับมือคำร้องเรียนลูกค้าอย่างสุภาพและมืออาชีพ",
    starterEn:
      "Hello, I ordered ten wireless headsets from your company last week, but two of them arrived damaged. How can you help me?",
    starterTh:
      "สวัสดี ผมสั่งซื้อหูฟังไร้สาย 10 อันจากบริษัทคุณเมื่อสัปดาห์ก่อน แต่มี 2 อันชำรุด คุณจะช่วยจัดการให้ผมอย่างไรได้บ้าง?",
    systemContextEn:
      "Roleplay as a polite but concerned corporate customer reporting two damaged items in an order. Respond realistically to the user's empathy, replacement/refund offer, and delivery timeline, then give one brief English phrasing tip.",
  },
  {
    id: "freetalk-pitch-idea",
    titleTh: "เสนอไอเดียปรับปรุงการทำงานกับหัวหน้า",
    starterEn:
      "I have ten minutes before my next call. You mentioned an idea to speed up our weekly workflow—what do you have in mind?",
    starterTh:
      "พี่มีเวลาสิบนาทีก่อนสายถัดไป เห็นคุณบอกว่ามีไอเดียช่วยให้ขั้นตอนงานรายสัปดาห์เร็วขึ้น ลองเล่าให้ฟังหน่อยสิ",
    systemContextEn:
      "Roleplay as a supportive team manager listening to an employee pitch a small workflow improvement. Ask practical questions about time savings, cost, and next steps, and offer one natural business English upgrade.",
  },
  {
    id: "freetalk-interview",
    titleTh: "ซ้อมสัมภาษณ์งานภาษาอังกฤษแบบอิสระ",
    starterEn:
      "Welcome! Thanks for taking the time to speak with us today. Could you briefly introduce your background and why this role interests you?",
    starterTh:
      "ยินดีต้อนรับครับ ขอบคุณที่สละเวลามาคุยกับเราวันนี้ ช่วยแนะนำประวัติย่อ ๆ และเหตุผลที่สนใจตำแหน่งนี้หน่อยครับ",
    systemContextEn:
      "Roleplay as a hiring manager conducting a structured English job interview. Ask one focused behavioral or career question per turn, keep responses encouraging and realistic, and give brief feedback on clarity.",
  },
  {
    id: "freetalk-travel",
    titleTh: "สื่อสารระหว่างเดินทางทำงาน (สนามบิน โรงแรม ร้านอาหาร)",
    starterEn:
      "Good afternoon, welcome to the check-in counter. Where are you flying today, and will you be checking any bags?",
    starterTh:
      "สวัสดีตอนบ่าย ยินดีต้อนรับสู่เคาน์เตอร์เช็กอินครับ วันนี้เดินทางไปที่ไหน และมีกระเป๋าโหลดใต้ท้องเครื่องไหมครับ?",
    systemContextEn:
      "Roleplay as an airline or hotel staff member assisting a business traveler. Keep dialogue practical, natural, and clear, introducing realistic travel details like seat preference, boarding time, or invoices.",
  },
];
