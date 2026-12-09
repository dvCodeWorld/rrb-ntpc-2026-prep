import type { Question } from '../types/exam';

/**
 * Exam shortcuts ("tricks") shown under "Show answer" for Maths and Reasoning questions asked in
 * 2025 or 2026. Written by hand and checked on real 2025/2026 questions.
 *
 * A trick is picked by what the question says (English or Hindi wording), so "train crosses a
 * bridge" gets the train trick even when its 2026 topic tag is wrong. When nothing matches, the
 * question's 2026 topic, and then its section, gives a general trick.
 */

/** [English, Hindi] */
type Bi = readonly [string, string];

export interface Trick {
  id: string;
  title: Bi;
  steps: Bi[];
  /** A worked example from a real paper (numbers only, so it reads the same in both languages). */
  example?: Bi;
  /** Wording that picks this trick (tested on the question in both languages). */
  match?: RegExp;
  /** Also needs this (both must match). */
  also?: RegExp;
}

const MATHS = 'Mathematics';
const REASONING = 'General Intelligence & Reasoning';
/** Tricks are shown for questions asked in these years. */
export const TRICK_YEARS = [2025, 2026];
const MAX_TRICKS = 2;

// ------------------------------------------------------------------ Maths
const MATHS_TRICKS: Trick[] = [
  {
    id: 'cubes-sum-zero',
    title: ['a³ + b³ + c³ when a + b + c = 0', 'a³ + b³ + c³ जब a + b + c = 0'],
    steps: [
      ['First add the three bases. If a + b + c = 0, then a³ + b³ + c³ = 3abc.', 'पहले तीनों आधार जोड़ें। अगर a + b + c = 0 है, तो a³ + b³ + c³ = 3abc।'],
      ['So just multiply 3 × a × b × c, with the signs. You never have to cube anything.', 'बस चिह्नों के साथ 3 × a × b × c गुणा करें। किसी का घन निकालने की ज़रूरत नहीं।'],
    ],
    example: ['22³ + (−18)³ + (−4)³: 22 − 18 − 4 = 0 → 3 × 22 × (−18) × (−4) = 4752', '22³ + (−18)³ + (−4)³: 22 − 18 − 4 = 0 → 3 × 22 × (−18) × (−4) = 4752'],
    match: /\(\s*[-−–]\s*\d+\s*\)\s*(?:[³3]|\^\s*3)/,
  },
  {
    id: 'sum-product',
    title: ['Sum and product given → difference', 'योग और गुणनफल दिए हों → अंतर'],
    steps: [
      ['Use (a − b)² = (a + b)² − 4ab, then take the square root.', '(a − b)² = (a + b)² − 4ab लगाएँ, फिर वर्गमूल लें।'],
      ['For a² + b², use (a + b)² − 2ab.', 'a² + b² के लिए (a + b)² − 2ab लगाएँ।'],
    ],
    example: ['Sum 36, product 180: 36² − 4 × 180 = 1296 − 720 = 576 → difference = 24', 'योग 36, गुणनफल 180: 36² − 4 × 180 = 576 → अंतर = 24'],
    match: /(sum|योग|योगफल)[\s\S]{0,80}(product|गुणनफल)|(product|गुणनफल)[\s\S]{0,80}(sum|योग|योगफल)/i,
    also: /two|दो/i,
  },
  {
    id: 'consecutive-product',
    title: ['Product of consecutive numbers', 'क्रमागत संख्याओं का गुणनफल'],
    steps: [
      ['Take the square root of the product roughly. The two numbers sit on either side of it.', 'गुणनफल का लगभग वर्गमूल लें। दोनों संख्याएँ उसके ठीक आस-पास होंगी।'],
      ['Check with the last digit: the two last digits must multiply to the product’s last digit.', 'इकाई अंक से जाँचें: दोनों इकाई अंकों का गुणा, गुणनफल के इकाई अंक जैसा होना चाहिए।'],
    ],
    example: ['Product 462: √462 ≈ 21.5 → 21 × 22 = 462, greater number = 22', 'गुणनफल 462: √462 ≈ 21.5 → 21 × 22 = 462, बड़ी संख्या = 22'],
    match: /consecutive|क्रमागत|लगातार/i,
    also: /product|गुणनफल/i,
  },
  {
    id: 'hcf-lcm-product',
    title: ['HCF × LCM = product of the two numbers', 'HCF × LCM = दोनों संख्याओं का गुणनफल'],
    steps: [
      ['For two numbers: other number = (HCF × LCM) ÷ the given number.', 'दो संख्याओं के लिए: दूसरी संख्या = (HCF × LCM) ÷ दी गई संख्या।'],
      ['Greatest number that divides a and b leaving remainders r₁, r₂ = HCF(a − r₁, b − r₂).', 'वह सबसे बड़ी संख्या जो a और b को भाग देकर r₁, r₂ शेष छोड़े = HCF(a − r₁, b − r₂)।'],
      ['Smallest number leaving remainders that are each k less than the divisor = LCM − k.', 'सबसे छोटी संख्या जो हर भाजक से k कम शेष छोड़े = LCM − k।'],
      ['For fractions: LCM = LCM of numerators ÷ HCF of denominators; HCF = HCF of numerators ÷ LCM of denominators.', 'भिन्नों के लिए: LCM = अंशों का LCM ÷ हरों का HCF; HCF = अंशों का HCF ÷ हरों का LCM।'],
    ],
    example: ['HCF 28, LCM 840, one number 168 → other = 28 × 840 ÷ 168 = 140', 'HCF 28, LCM 840, एक संख्या 168 → दूसरी = 28 × 840 ÷ 168 = 140'],
    match: /\bH\.?\s?C\.?\s?F\b|\bL\.?\s?C\.?\s?M\b|highest common|least common|lowest common|greatest number[\s\S]{0,60}divid|smallest[\s\S]{0,40}number[\s\S]{0,80}remainder|म\.?\s?स\.?\s?प|ल\.?\s?स\.?\s?प|महत्तम|लघुत्तम/i,
  },
  {
    id: 'divisibility',
    title: ['Divisibility rules', 'विभाज्यता के नियम'],
    steps: [
      ['3 / 9: digit sum divisible by 3 / 9. 4 / 8: last two / three digits. 11: (sum of odd-place digits) − (sum of even-place digits) is 0 or a multiple of 11.', '3 / 9: अंकों का योग 3 / 9 से विभाज्य। 4 / 8: अंतिम दो / तीन अंक। 11: (विषम स्थान के अंकों का योग) − (सम स्थान के अंकों का योग) = 0 या 11 का गुणज।'],
      ['7: double the last digit and subtract it from the rest; repeat until small.', '7: अंतिम अंक का दोगुना बाकी संख्या से घटाएँ; छोटी होने तक दोहराएँ।'],
      ['Composite divisor: split it into co-prime factors and check both (88 = 8 × 11, 72 = 8 × 9).', 'भाज्य संख्या: उसे सह-अभाज्य गुणनखंडों में तोड़कर दोनों जाँचें (88 = 8 × 11, 72 = 8 × 9)।'],
    ],
    match: /divisible|divides|विभाज्य|विभाजित/i,
  },
  {
    id: 'avg-speed-same-distance',
    title: ['Average speed for the same distance both ways', 'एक ही दूरी आने-जाने की औसत चाल'],
    steps: [
      ['Same distance at x and y: average speed = 2xy ÷ (x + y). Never take (x + y) ÷ 2.', 'एक ही दूरी x और y चाल से: औसत चाल = 2xy ÷ (x + y)। (x + y) ÷ 2 कभी न लें।'],
      ['Different distances: find each time (distance ÷ speed) first, then total distance ÷ total time.', 'अलग दूरियाँ: पहले हर हिस्से का समय (दूरी ÷ चाल), फिर कुल दूरी ÷ कुल समय।'],
    ],
    example: ['Goes at 24, returns at 40 → 2 × 24 × 40 ÷ 64 = 30 km/h', '24 से जाता है, 40 से लौटता है → 2 × 24 × 40 ÷ 64 = 30 km/h'],
    match: /average speed|औसत (चाल|गति)/i,
  },
  {
    id: 'trains',
    title: ['Trains crossing', 'ट्रेन का पार करना'],
    steps: [
      ['km/h → m/s: × 5/18. m/s → km/h: × 18/5.', 'km/h → m/s: × 5/18। m/s → km/h: × 18/5।'],
      ['Distance = train length + whatever it crosses (bridge / platform / other train). A pole or a man adds 0.', 'दूरी = ट्रेन की लंबाई + जिसे पार कर रही है (पुल / प्लेटफॉर्म / दूसरी ट्रेन)। खंभा या आदमी = 0।'],
      ['Same direction: subtract the speeds. Opposite direction: add them. Time = total length ÷ relative speed.', 'एक ही दिशा: चालें घटाएँ। विपरीत दिशा: जोड़ें। समय = कुल लंबाई ÷ सापेक्ष चाल।'],
    ],
    example: ['90 m at 54 km/h overtakes 75 m at 36 km/h: (90 + 75) ÷ (18 × 5/18) = 165 ÷ 5 = 33 s', '90 m, 54 km/h वाली ट्रेन 75 m, 36 km/h वाली को पार करे: (90 + 75) ÷ (18 × 5/18) = 165 ÷ 5 = 33 s'],
    match: /\btrains?\b|रेलगाड़ी|ट्रेन|रेल/i,
  },
  {
    id: 'boats',
    title: ['Boat and stream', 'नाव और धारा'],
    steps: [
      ['Downstream = B + S, upstream = B − S. So B = (down + up) ÷ 2 and S = (down − up) ÷ 2.', 'अनुप्रवाह = B + S, ऊर्ध्वप्रवाह = B − S। तो B = (अनु + ऊर्ध्व) ÷ 2, S = (अनु − ऊर्ध्व) ÷ 2।'],
      ['Same distance taking t₁ down and t₂ up: B : S = (t₂ + t₁) : (t₂ − t₁).', 'एक ही दूरी अनुप्रवाह में t₁ और ऊर्ध्वप्रवाह में t₂ समय: B : S = (t₂ + t₁) : (t₂ − t₁)।'],
    ],
    example: ['6 h down, 8 h up, stream 4 km/h → B : S = 14 : 2 = 7 : 1 → B = 28 km/h', 'अनुप्रवाह 6 h, ऊर्ध्वप्रवाह 8 h, धारा 4 km/h → B : S = 14 : 2 = 7 : 1 → B = 28 km/h'],
    match: /\bboat|stream|downstream|upstream|नाव|धारा|अनुप्रवाह|ऊर्ध्वप्रवाह/i,
  },
  {
    id: 'speed-basics',
    title: ['Speed, time and distance basics', 'चाल, समय और दूरी की मूल बातें'],
    steps: [
      ['Distance = speed × time. For the same distance, speed and time are in inverse ratio.', 'दूरी = चाल × समय। एक ही दूरी के लिए चाल और समय उल्टे अनुपात में होते हैं।'],
      ['Moving towards each other (or opposite ways on a circle): add speeds. Same direction: subtract.', 'एक-दूसरे की ओर (या वृत्त पर विपरीत दिशा में): चालें जोड़ें। एक ही दिशा: घटाएँ।'],
      ['km/h × 5/18 = m/s. Keep units the same before you calculate.', 'km/h × 5/18 = m/s। गणना से पहले इकाइयाँ एक जैसी कर लें।'],
    ],
    match: /speed|km\/h|m\/s|चाल|गति/i,
  },
  {
    id: 'pipes',
    title: ['Pipes and cisterns (LCM method)', 'नल और टंकी (LCM विधि)'],
    steps: [
      ['Tank = LCM of all the times. Each pipe’s units per hour = tank ÷ its time; an emptying pipe counts as minus.', 'टंकी = सभी समयों का LCM। हर नल की प्रति घंटा इकाई = टंकी ÷ उसका समय; खाली करने वाला नल ऋणात्मक।'],
      ['Time = (part of tank asked × tank) ÷ (net units per hour).', 'समय = (पूछा गया टंकी का भाग × टंकी) ÷ (कुल प्रति घंटा इकाई)।'],
    ],
    example: ['Fill 15 h, empty 40 h: tank 120, net 8 − 3 = 5 per hour → ⅓ tank = 40 ÷ 5 = 8 h', 'भरे 15 h, खाली करे 40 h: टंकी 120, कुल 8 − 3 = 5 प्रति घंटा → ⅓ टंकी = 40 ÷ 5 = 8 h'],
    match: /\bpipes?\b|\btaps?\b|cistern|tank|पाइप|नल|टंकी|हौज/i,
    also: /fill|empt|भर|खाली/i,
  },
  {
    id: 'work',
    title: ['Time and work (LCM method)', 'समय और कार्य (LCM विधि)'],
    steps: [
      ['Total work = LCM of the days. Daily work of each = total ÷ their days.', 'कुल कार्य = दिनों का LCM। हर व्यक्ति का एक दिन का काम = कुल ÷ उसके दिन।'],
      ['Together: total ÷ (sum of daily works). If A + B take x days and A alone y days, B alone = xy ÷ (y − x).', 'साथ में: कुल ÷ (एक दिन के काम का योग)। अगर A + B, x दिन और A अकेला y दिन लें, तो B अकेला = xy ÷ (y − x)।'],
    ],
    example: ['A + B in 12, A in 21 → B = 12 × 21 ÷ 9 = 28 days', 'A + B 12 दिन, A 21 दिन → B = 12 × 21 ÷ 9 = 28 दिन'],
    match: /\bwork\b|\bjob\b|कार्य|काम/i,
    also: /days?|hours?|दिन|घंट/i,
  },
  {
    id: 'cp-sp-count',
    title: ['CP of x articles = SP of y articles', 'x वस्तुओं का क्रय मूल्य = y वस्तुओं का विक्रय मूल्य'],
    steps: [
      ['Profit % = (x − y) ÷ y × 100. If y > x it is a loss of (y − x) ÷ y × 100.', 'लाभ % = (x − y) ÷ y × 100। अगर y > x है तो हानि = (y − x) ÷ y × 100।'],
      ['Bought at one rate, sold at another (e.g. per dozen vs each): bring both to the price of one article first.', 'एक दर पर खरीदा, दूसरी पर बेचा (जैसे दर्जन बनाम एक): पहले दोनों को एक वस्तु के मूल्य में बदलें।'],
    ],
    example: ['CP of 25 = SP of x, profit 25% → (25 − x) ÷ x = 1/4 → x = 20', '25 का क्रय मूल्य = x का विक्रय मूल्य, लाभ 25% → (25 − x) ÷ x = 1/4 → x = 20'],
    match: /cost price of \d+[\s\S]{0,40}selling price of|\d+\s*(वस्तुओं|वस्तुएं|वस्तुएँ)[\s\S]{0,60}(क्रय|विक्रय) मूल्य[\s\S]{0,80}\d+\s*(वस्तुओं|वस्तुएं|वस्तुएँ)|dozen|दर्जन/i,
  },
  {
    id: 'false-weight',
    title: ['Dishonest dealer / false weight', 'बेईमान दुकानदार / गलत बाट'],
    steps: [
      ['Gain from the weight = (true − used) ÷ used × 100. A weight 15% less means 850 g given for 1000 g.', 'बाट से लाभ = (सही − दिया गया) ÷ दिया गया × 100। 15% कम बाट = 1000 g के बदले 850 g।'],
      ['Add the stated profit as a successive change: total = (1 + p) × true ÷ used − 1.', 'बताए गए लाभ को क्रमिक बदलाव की तरह जोड़ें: कुल = (1 + p) × सही ÷ दिया गया − 1।'],
    ],
    example: ['3% profit, weight 15% less → 1.03 × 1000 ÷ 850 = 1.2118 → 21.18% profit', '3% लाभ, बाट 15% कम → 1.03 × 1000 ÷ 850 = 1.2118 → 21.18% लाभ'],
    match: /dishonest|false weight|faulty|weighs? \d+ ?g|बेईमान|गलत बाट|कम तौल|झूठ/i,
  },
  {
    id: 'successive-percent',
    title: ['Two changes one after another', 'एक के बाद एक दो प्रतिशत बदलाव'],
    steps: [
      ['Net change = a + b + ab ÷ 100. Use minus for a fall or a discount.', 'कुल बदलाव = a + b + ab ÷ 100। कमी या छूट को ऋण लें।'],
      ['Three changes: do two first, then combine the result with the third.', 'तीन बदलाव: पहले दो को मिलाएँ, फिर उसका तीसरे से।'],
      ['Price × quantity (sale receipts, expenditure) works the same way.', 'मूल्य × मात्रा (बिक्री, खर्च) में भी यही नियम।'],
    ],
    example: ['Price −24%, sales +33% → −24 + 33 − 7.92 = +1.08%', 'मूल्य −24%, बिक्री +33% → −24 + 33 − 7.92 = +1.08%'],
    match: /successive|two discounts|discounts of|net effect|क्रमागत|क्रमिक|उत्तरोत्तर|शुद्ध प्रभाव/i,
  },
  {
    id: 'marked-price',
    title: ['Marked price and discount', 'अंकित मूल्य और छूट'],
    steps: [
      ['MP ÷ CP = (100 + profit%) ÷ (100 − discount%).', 'अंकित मूल्य ÷ क्रय मूल्य = (100 + लाभ%) ÷ (100 − छूट%)।'],
      ['SP = MP × (100 − d) ÷ 100; for two discounts multiply both factors.', 'विक्रय मूल्य = अंकित मूल्य × (100 − d) ÷ 100; दो छूटों पर दोनों गुणक गुणा करें।'],
    ],
    example: ['MP 1400, first discount 12%, pays 1133.44 → 1400 × 0.88 = 1232 → 1133.44 ÷ 1232 = 0.92 → 8%', 'अंकित 1400, पहली छूट 12%, चुकाए 1133.44 → 1400 × 0.88 = 1232 → 1133.44 ÷ 1232 = 0.92 → 8%'],
    match: /marked|discount|अंकित|छूट|बट्टा/i,
  },
  {
    id: 'chain-profit',
    title: ['Profit through a chain of sellers', 'कई विक्रेताओं की शृंखला में लाभ'],
    steps: [
      ['Final price = cost × (1 + p₁) × (1 + p₂) × (1 + p₃). Work backwards by dividing.', 'अंतिम मूल्य = लागत × (1 + p₁) × (1 + p₂) × (1 + p₃)। उल्टा निकालने के लिए भाग दें।'],
    ],
    example: ['Cost 20,000 with 10%, 15%, 25% → 20000 × 1.1 × 1.15 × 1.25 = 31,625', 'लागत 20,000, लाभ 10%, 15%, 25% → 20000 × 1.1 × 1.15 × 1.25 = 31,625'],
    match: /wholesale|retailer|manufacturer|थोक|खुदरा|निर्माता/i,
  },
  {
    id: 'si-equal-parts',
    title: ['Simple interest', 'साधारण ब्याज'],
    steps: [
      ['SI = P × R × T ÷ 100. Amount = P + SI.', 'साधारण ब्याज = P × R × T ÷ 100। मिश्रधन = P + ब्याज।'],
      ['A sum split into two parts giving equal interest at r₁ and r₂ (same time): parts are in the ratio r₂ : r₁.', 'एक राशि दो भागों में r₁ और r₂ पर बराबर ब्याज दे (समान समय): भाग r₂ : r₁ के अनुपात में।'],
      ['Sum becomes n times in T years → R = (n − 1) × 100 ÷ T.', 'राशि T वर्ष में n गुनी → R = (n − 1) × 100 ÷ T।'],
    ],
    example: ['20,900 split at 10% and 9%, equal interest → 9 : 10 → part at 10% = 9/19 × 20900 = 9,900', '20,900 को 10% और 9% पर, बराबर ब्याज → 9 : 10 → 10% वाला भाग = 9/19 × 20900 = 9,900'],
    match: /simple interest|साधारण ब्याज/i,
  },
  {
    id: 'ci',
    title: ['Compound interest shortcuts', 'चक्रवृद्धि ब्याज के शॉर्टकट'],
    steps: [
      ['2 years at r%: CI = P × (2r + r²/100) ÷ 100. CI − SI (2 years) = P × (r/100)².', '2 वर्ष, r%: CI = P × (2r + r²/100) ÷ 100। CI − SI (2 वर्ष) = P × (r/100)²।'],
      ['Becomes n times in T years → n² times in 2T, n³ times in 3T years.', 'T वर्ष में n गुना → 2T में n² गुना, 3T में n³ गुना।'],
      ['Half-yearly: halve the rate, double the time. Quarterly: rate ÷ 4, time × 4.', 'अर्धवार्षिक: दर आधी, समय दोगुना। त्रैमासिक: दर ÷ 4, समय × 4।'],
    ],
    example: ['3,000 for 2 years at 20%: 2 × 20 + 400/100 = 44% → CI = 1,320', '3,000, 2 वर्ष, 20%: 2 × 20 + 400/100 = 44% → CI = 1,320'],
    match: /compound|compounded|चक्रवृद्धि|संयोजित/i,
  },
  {
    id: 'partnership',
    title: ['Partnership: share ∝ money × time', 'साझेदारी: हिस्सा ∝ पूँजी × समय'],
    steps: [
      ['Profit is shared in the ratio of (investment × months) of each partner.', 'लाभ हर साझेदार के (निवेश × महीने) के अनुपात में बँटता है।'],
      ['If everyone stays the full year, share = ratio of investments.', 'अगर सब पूरे साल रहें, तो हिस्सा = निवेश का अनुपात।'],
    ],
    example: ['A : B = 5 : 7 for 12 months, C = A for 8 months → 60 : 84 : 40 = 15 : 21 : 10', 'A : B = 5 : 7, 12 महीने; C = A, 8 महीने → 60 : 84 : 40 = 15 : 21 : 10'],
    match: /invest|partner|business|निवेश|साझेदार|साझेदारी|व्यापार|व्यवसाय/i,
  },
  {
    id: 'population',
    title: ['Population / value changing every year', 'हर साल बदलती जनसंख्या / मूल्य'],
    steps: [
      ['Turn each % into a fraction: +10% = × 11/10, −15% = × 17/20, +25% = × 5/4. Multiply them.', 'हर % को भिन्न में बदलें: +10% = × 11/10, −15% = × 17/20, +25% = × 5/4। सबको गुणा करें।'],
      ['Going back in time: divide by the same fractions.', 'पीछे का मान निकालना हो तो इन्हीं भिन्नों से भाग दें।'],
    ],
    example: ['+10% then −15%, end 1,87,000 → 187000 ÷ (11/10 × 17/20) = 2,00,000', '+10% फिर −15%, अंत में 1,87,000 → 187000 ÷ (11/10 × 17/20) = 2,00,000'],
    match: /population|depreciat|जनसंख्या|आबादी|मूल्यह्रास/i,
  },
  {
    id: 'election',
    title: ['Election: margin as a % of valid votes', 'चुनाव: वैध मतों का % अंतर'],
    steps: [
      ['Valid votes = registered × % cast × (100 − % invalid) ÷ 100².', 'वैध मत = पंजीकृत × डाले गए % × (100 − अवैध %) ÷ 100²।'],
      ['Winning margin = (winner % − loser %) of valid votes. Set that equal to the margin given.', 'जीत का अंतर = वैध मतों का (विजेता % − हारने वाले का %)। इसे दिए गए अंतर के बराबर रखें।'],
    ],
    match: /election|\bvot(e|es|ers|ing)\b|candidate|चुनाव|मतदा|मतों|वोट|उम्मीदवार|प्रत्याशी/i,
  },
  {
    id: 'percent-fractions',
    title: ['Percent ↔ fraction table', 'प्रतिशत ↔ भिन्न सारणी'],
    steps: [
      ['50% = 1/2, 33⅓% = 1/3, 25% = 1/4, 20% = 1/5, 16⅔% = 1/6, 14 2/7% = 1/7, 12½% = 1/8, 11 1/9% = 1/9, 9 1/11% = 1/11, 8⅓% = 1/12, 6¼% = 1/16.', '50% = 1/2, 33⅓% = 1/3, 25% = 1/4, 20% = 1/5, 16⅔% = 1/6, 14 2/7% = 1/7, 12½% = 1/8, 11 1/9% = 1/9, 9 1/11% = 1/11, 8⅓% = 1/12, 6¼% = 1/16।'],
      ['"x% of A = y% of B" → A : B = y : x.', '"A का x% = B का y%" → A : B = y : x।'],
    ],
    match: /%|percent|प्रतिशत/i,
  },
  {
    id: 'average',
    title: ['Average without long addition', 'लंबा जोड़ किए बिना औसत'],
    steps: [
      ['Assume a middle value, average the differences, add back.', 'बीच का कोई मान मान लें, अंतरों का औसत निकालें, फिर जोड़ दें।'],
      ['Groups: overall average = Σ(count × average) ÷ total count, or use the weighted gap (alligation).', 'समूह: कुल औसत = Σ(संख्या × औसत) ÷ कुल संख्या, या एलिगेशन से।'],
      ['Average of first n multiples of k = k(n + 1) ÷ 2. Average of an evenly spaced list = (first + last) ÷ 2.', 'k के पहले n गुणजों का औसत = k(n + 1) ÷ 2। समान अंतर वाली सूची का औसत = (पहला + अंतिम) ÷ 2।'],
    ],
    example: ['First 13 multiples of 8: 8 × 14 ÷ 2 = 56', '8 के पहले 13 गुणज: 8 × 14 ÷ 2 = 56'],
    match: /average|\bmean\b|औसत|माध्य\b/i,
  },
  {
    id: 'median-mode',
    title: ['Median and mode', 'माध्यिका और बहुलक'],
    steps: [
      ['Median: sort first. Odd count → middle value; even count → average of the two middle values.', 'माध्यिका: पहले क्रम में लगाएँ। विषम संख्या → बीच वाला मान; सम संख्या → बीच के दो मानों का औसत।'],
      ['Mode = most frequent value. Empirical rule: Mode = 3 × Median − 2 × Mean.', 'बहुलक = सबसे अधिक बार आने वाला मान। अनुभवजन्य नियम: बहुलक = 3 × माध्यिका − 2 × माध्य।'],
      ['Grouped mode = l + (f₁ − f₀) ÷ (2f₁ − f₀ − f₂) × h (f₁ = highest frequency).', 'वर्गीकृत बहुलक = l + (f₁ − f₀) ÷ (2f₁ − f₀ − f₂) × h (f₁ = सबसे बड़ी बारंबारता)।'],
    ],
    example: ['Mean 41, median 50 → mode = 150 − 82 = 68', 'माध्य 41, माध्यिका 50 → बहुलक = 150 − 82 = 68'],
    match: /median|\bmode\b|माध्यिका|बहुलक/i,
  },
  {
    id: 'proportional',
    title: ['Mean, third and fourth proportional', 'मध्यानुपाती, तृतीयानुपाती, चतुर्थानुपाती'],
    steps: [
      ['Mean proportional of a, b = √(ab). Third proportional of a, b = b² ÷ a. Fourth proportional of a, b, c = bc ÷ a.', 'a, b का मध्यानुपाती = √(ab)। a, b का तृतीयानुपाती = b² ÷ a। a, b, c का चतुर्थानुपाती = bc ÷ a।'],
      ['"In continued proportion" a, x, b → x = √(ab).', '"वितत अनुपात" a, x, b → x = √(ab)।'],
    ],
    example: ['Fourth proportional to 5, 15, 25 = 15 × 25 ÷ 5 = 75', '5, 15, 25 का चतुर्थानुपाती = 15 × 25 ÷ 5 = 75'],
    match: /proportional|continued proportion|समानुपाती|अनुपाती|वितत/i,
  },
  {
    id: 'ages',
    title: ['Ages: the difference never changes', 'आयु: अंतर कभी नहीं बदलता'],
    steps: [
      ['The age gap stays the same forever. Write ratio parts so that the gap matches.', 'आयु का अंतर हमेशा एक जैसा रहता है। अनुपात के भाग ऐसे लिखें कि अंतर मेल खाए।'],
      ['Fastest: put each option back into the conditions; the right one fits all of them.', 'सबसे तेज़: हर विकल्प को शर्तों में रखकर देखें; सही विकल्प सब पर खरा उतरेगा।'],
    ],
    match: /\bages?\b|years? (ago|hence)|older|younger|आयु|उम्र|वर्ष पहले|वर्ष बाद/i,
  },
  {
    id: 'ratio-parts',
    title: ['Ratio: find one part first', 'अनुपात: पहले एक भाग निकालें'],
    steps: [
      ['One part = total ÷ (sum of the ratio terms). Then multiply by the terms you need.', 'एक भाग = कुल ÷ (अनुपात के पदों का योग)। फिर ज़रूरी पदों से गुणा करें।'],
      ['Ratio with LCM: numbers = HCF × ratio terms, so HCF = LCM ÷ LCM of the ratio terms.', 'अनुपात और LCM: संख्याएँ = HCF × अनुपात के पद, तो HCF = LCM ÷ (पदों का LCM)।'],
    ],
    example: ['16 : 10 : 9 : 17, sum 6292 → 6292 ÷ 52 = 121 → first + third = 25 × 121 = 3025', '16 : 10 : 9 : 17, योग 6292 → 6292 ÷ 52 = 121 → पहला + तीसरा = 25 × 121 = 3025'],
    match: /ratio|अनुपात/i,
  },
  {
    id: 'triplets',
    title: ['Right triangles: spot the triplet', 'समकोण त्रिभुज: त्रिक पहचानें'],
    steps: [
      ['Learn: 3-4-5, 5-12-13, 7-24-25, 8-15-17, 9-40-41, 20-21-29 (and their multiples).', 'याद रखें: 3-4-5, 5-12-13, 7-24-25, 8-15-17, 9-40-41, 20-21-29 (और इनके गुणज)।'],
      ['If the sides form a triplet, the triangle is right-angled: area = ½ × the two shorter sides.', 'अगर भुजाएँ त्रिक बनाएँ, तो त्रिभुज समकोण है: क्षेत्रफल = ½ × दोनों छोटी भुजाएँ।'],
      ['45-45-90: sides 1 : 1 : √2. 30-60-90: sides 1 : √3 : 2.', '45-45-90: भुजाएँ 1 : 1 : √2। 30-60-90: भुजाएँ 1 : √3 : 2।'],
    ],
    example: ['Sides 21, 72, 75 = 3 × (7, 24, 25) → right-angled → altitude on 21 is 72', 'भुजाएँ 21, 72, 75 = 3 × (7, 24, 25) → समकोण → 21 पर शीर्षलंब = 72'],
    match: /triangle|hypotenuse|altitude|त्रिभुज|(?<!वि)कर्ण|शीर्षलंब/i,
  },
  {
    id: 'angles',
    title: ['Angles and polygons', 'कोण और बहुभुज'],
    steps: [
      ['Triangle angles add to 180°. Isosceles: base angles are equal = (180° − vertex) ÷ 2.', 'त्रिभुज के कोणों का योग 180°। समद्विबाहु: आधार कोण बराबर = (180° − शीर्ष कोण) ÷ 2।'],
      ['Regular polygon with n sides: each exterior angle = 360° ÷ n, interior = 180° − exterior.', 'n भुजाओं वाला समबहुभुज: हर बाह्य कोण = 360° ÷ n, अंतः कोण = 180° − बाह्य।'],
      ['Complementary angles add to 90°, supplementary to 180°. Parallel lines: alternate angles equal, co-interior angles add to 180°.', 'पूरक कोणों का योग 90°, संपूरक का 180°। समानांतर रेखाएँ: एकांतर कोण बराबर, सह-अंतः कोणों का योग 180°।'],
    ],
    example: ['Interior − exterior = 120° → 180 − 2e = 120 → e = 30° → n = 360 ÷ 30 = 12', 'अंतः − बाह्य = 120° → 180 − 2e = 120 → e = 30° → n = 360 ÷ 30 = 12'],
    match: /polygon|angle|∠|बहुभुज|कोण/i,
  },
  {
    id: 'solids',
    title: ['Solids: let π = 22/7 cancel', 'ठोस आकृतियाँ: π = 22/7 को कटने दें'],
    steps: [
      ['Cylinder V = πr²h, CSA = 2πrh. Cone V = ⅓πr²h, CSA = πrl. Sphere V = 4/3 πr³, SA = 4πr². Hemisphere TSA = 3πr².', 'बेलन V = πr²h, वक्र पृष्ठ = 2πrh। शंकु V = ⅓πr²h, वक्र पृष्ठ = πrl। गोला V = 4/3 πr³, पृष्ठ = 4πr²। अर्धगोला कुल पृष्ठ = 3πr²।'],
      ['Cuboid diagonal = √(l² + b² + h²); TSA = 2(lb + bh + hl). Cube diagonal = a√3.', 'घनाभ विकर्ण = √(l² + b² + h²); कुल पृष्ठ = 2(lb + bh + hl)। घन विकर्ण = a√3।'],
      ['With π = 22/7 the answer is usually a multiple of 11 or 22: use that to drop options.', 'π = 22/7 हो तो उत्तर अक्सर 11 या 22 का गुणज होता है: इससे विकल्प हटाएँ।'],
    ],
    match: /cylinder|cone|sphere|cuboid|\bcube\b|prism|बेलन|शंकु|गोला|गोले|घनाभ|घन\b|प्रिज्म/i,
  },
  {
    id: 'trig',
    title: ['Trigonometry: complementary angles', 'त्रिकोणमिति: पूरक कोण'],
    steps: [
      ['sin θ = cos(90° − θ), tan θ = cot(90° − θ), sec θ = cosec(90° − θ). Pairs adding to 90° cancel.', 'sin θ = cos(90° − θ), tan θ = cot(90° − θ), sec θ = cosec(90° − θ)। 90° जोड़ने वाले जोड़े कट जाते हैं।'],
      ['sin²θ + cos²θ = 1, sec²θ − tan²θ = 1, cosec²θ − cot²θ = 1.', 'sin²θ + cos²θ = 1, sec²θ − tan²θ = 1, cosec²θ − cot²θ = 1।'],
      ['Stuck? Put θ = 45° (or 0°, 30°) and check which option gives the same value.', 'अटक गए? θ = 45° (या 0°, 30°) रखें और देखें कौन सा विकल्प वही मान देता है।'],
    ],
    match: /\b(sin|cos|tan|cot|sec|cosec)\s*\d|\b(sin|cos|tan|cot|sec|cosec)\s*[θα]|\b(sin|cos|tan|cot|sec|cosec)²/i,
  },
  {
    id: 'recurring',
    title: ['Recurring decimal → fraction', 'आवर्ती दशमलव → भिन्न'],
    steps: [
      ['0.ab̅ (all digits repeat) = ab ÷ 99. 0.ab̅c̅ (b, c repeat) = (abc − a) ÷ 990.', '0.ab̅ (सभी अंक दोहराएँ) = ab ÷ 99। 0.ab̅c̅ (b, c दोहराएँ) = (abc − a) ÷ 990।'],
      ['Rule: (all digits − non-repeating digits) ÷ (one 9 per repeating digit, then one 0 per non-repeating digit).', 'नियम: (सभी अंक − न दोहराने वाले अंक) ÷ (हर दोहराने वाले अंक के लिए 9, फिर हर न दोहराने वाले के लिए 0)।'],
    ],
    example: ['8.272727… = 8 + 27/99 = 8 + 3/11 = 91/11', '8.272727… = 8 + 27/99 = 8 + 3/11 = 91/11'],
    match: /recurring|\d\.\d+\s*(\.\.\.|…)|आवर्ती/i,
  },
  {
    id: 'square-root',
    title: ['Square roots: last digit and decimal places', 'वर्गमूल: इकाई अंक और दशमलव स्थान'],
    steps: [
      ['The root has half as many decimal places as the number (√1.0201 has 2).', 'वर्गमूल में दशमलव के बाद संख्या के आधे अंक होते हैं (√1.0201 में 2)।'],
      ['Last digit 1 → root ends in 1 or 9; 4 → 2 or 8; 9 → 3 or 7; 6 → 4 or 6; 5 → 5. Then check the option by squaring.', 'इकाई 1 → मूल 1 या 9 पर; 4 → 2 या 8; 9 → 3 या 7; 6 → 4 या 6; 5 → 5। फिर विकल्प का वर्ग करके जाँचें।'],
    ],
    example: ['√1.0201 → 2 decimal places, ends in 1 → 1.01 (1.01² = 1.0201)', '√1.0201 → दशमलव के बाद 2 अंक, इकाई 1 → 1.01 (1.01² = 1.0201)'],
    match: /√|square root|वर्गमूल/i,
  },
  {
    id: 'quadratic',
    title: ['Quadratic roots without solving', 'बिना हल किए द्विघात के मूल'],
    steps: [
      ['For ax² + bx + c = 0: sum of roots = −b/a, product = c/a.', 'ax² + bx + c = 0 में: मूलों का योग = −b/a, गुणनफल = c/a।'],
      ['Equation with roots kα, kβ: replace x by x/k. Both roots common to two equations → coefficients are proportional.', 'kα, kβ मूलों वाला समीकरण: x की जगह x/k रखें। दो समीकरणों के दोनों मूल समान → गुणांक समानुपाती।'],
    ],
    match: /roots?\b|quadratic|मूलों|मूल\b|द्विघात/i,
  },
  {
    id: 'two-equations',
    title: ['Two equations: subtract to cancel', 'दो समीकरण: घटाकर एक पद हटाएँ'],
    steps: [
      ['When both equations share a term (e.g. 6 pens), subtract them; that term disappears.', 'जब दोनों समीकरणों में एक पद समान हो (जैसे 6 पेन), उन्हें घटाएँ; वह पद हट जाएगा।'],
      ['Or put each option back into both equations.', 'या हर विकल्प को दोनों समीकरणों में रखकर जाँचें।'],
    ],
    example: ['4n + 6p = 228, 7n + 6p = 333 → 3n = 105 → n = 35', '4n + 6p = 228, 7n + 6p = 333 → 3n = 105 → n = 35'],
    match: /cost of \d+[\s\S]{0,60}and \d+[\s\S]{0,120}cost of \d+|if [a-z] \+ [a-z] = \d+[\s\S]{0,30}[a-z] [−-] [a-z] = \d+/i,
  },
  {
    id: 'simplify',
    title: ['Simplification: order and identities', 'सरलीकरण: क्रम और सर्वसमिकाएँ'],
    steps: [
      ['Order: brackets → "of" → ÷ → × → + → −. "of" is a multiplication done before ÷.', 'क्रम: कोष्ठक → "का" (of) → ÷ → × → + → −। "का" गुणा है जो ÷ से पहले होता है।'],
      ['Spot identities: (a + b)² + (a − b)² = 2(a² + b²), (a + b)² − (a − b)² = 4ab, a² − b² = (a + b)(a − b).', 'सर्वसमिकाएँ पहचानें: (a + b)² + (a − b)² = 2(a² + b²), (a + b)² − (a − b)² = 4ab, a² − b² = (a + b)(a − b)।'],
      ['"Approximately" questions: round each number to a nearby easy value; the options are far apart.', '"लगभग" वाले प्रश्न: हर संख्या को पास के आसान मान तक पूर्णांकित करें; विकल्प दूर-दूर होते हैं।'],
    ],
    example: ['[(555 + 444)² + (555 − 444)²] ÷ (555² + 444²) = 2', '[(555 + 444)² + (555 − 444)²] ÷ (555² + 444²) = 2'],
    match: /simplif|evaluate|value of|approximat|≈|सरल|का मान|सन्निकट|लगभग/i,
  },
];

// ------------------------------------------------------------------ Reasoning
const REASONING_TRICKS: Trick[] = [
  {
    id: 'code-common-letters',
    title: ['Letter-to-digit codes: match what is common', 'अक्षर-अंक कोड: जो समान है उसे मिलाएँ'],
    steps: [
      ['The letters both words share use the digits both codes share. The order of digits is jumbled, so ignore positions.', 'दोनों शब्दों के समान अक्षरों के कोड, दोनों कोड के समान अंक होते हैं। क्रम उलझा होता है, स्थिति न देखें।'],
      ['The letter that is only in one word gets the digit that is only in that word’s code.', 'जो अक्षर सिर्फ एक शब्द में है, उसका कोड वही अंक है जो सिर्फ उसी शब्द के कोड में है।'],
    ],
    example: ['LITE = 8196, FELT = 6481: common L, T, E ↔ 8, 1, 6 → F = 4', 'LITE = 8196, FELT = 6481: समान L, T, E ↔ 8, 1, 6 → F = 4'],
    match: /coded as\s*['‘’"]?\d|['‘’"]\d{3,}['‘’"]\s*(के रूप में|लिखा|कूट)|कूटबद्ध[\s\S]{0,20}\d/i,
  },
  {
    id: 'ejoty',
    title: ['Letter positions: EJOTY and opposites', 'अक्षरों की स्थिति: EJOTY और विपरीत अक्षर'],
    steps: [
      ['E-J-O-T-Y = 5-10-15-20-25. Count from the nearest one instead of from A.', 'E-J-O-T-Y = 5-10-15-20-25। A से गिनने के बजाय सबसे पास वाले से गिनें।'],
      ['Opposite letters add up to 27: A-Z, B-Y, C-X … M-N. Going past Z, subtract 26.', 'विपरीत अक्षरों का योग 27: A-Z, B-Y, C-X … M-N। Z से आगे जाएँ तो 26 घटाएँ।'],
      ['Work on each letter position separately: 1st letters together, 2nd letters together…', 'हर स्थान अलग देखें: सभी पहले अक्षर एक साथ, सभी दूसरे अक्षर एक साथ…'],
    ],
    example: ['FRUZ → JUYC: +4, +3, +4, +3. HMWU → +4, +3, +4, +3 = LPAX', 'FRUZ → JUYC: +4, +3, +4, +3। HMWU → +4, +3, +4, +3 = LPAX'],
    match: /alphabetical order|letter[- ]cluster|अंग्रेज़ी वर्णमाला|अंग्रेजी वर्णमाला|वर्णमाला|अक्षर[- ]समूह/i,
  },
  {
    id: 'number-series',
    title: ['Number series: check the differences', 'संख्या शृंखला: अंतर देखें'],
    steps: [
      ['Write the differences between neighbours. If they are not equal, take differences of the differences.', 'पड़ोसी संख्याओं के अंतर लिखें। बराबर न हों तो अंतरों के अंतर लें।'],
      ['No pattern? Try alternate terms (two series mixed), × then + (×2 + 1), or squares / cubes ± 1.', 'पैटर्न न मिले? एकांतर पद (दो शृंखलाएँ मिली), × फिर + (×2 + 1), या वर्ग / घन ± 1 आज़माएँ।'],
    ],
    example: ['31, 58, 94, 139, 193: +27, +36, +45, +54 (each +9) → next +63 → 256', '31, 58, 94, 139, 193: +27, +36, +45, +54 (हर बार +9) → अगला +63 → 256'],
    match: /series|शृंखला|श्रृंखला|श्रेणी/i,
  },
  {
    id: 'symbols-changed',
    title: ['Changed signs: rewrite first, then BODMAS', 'बदले हुए चिह्न: पहले दोबारा लिखें, फिर BODMAS'],
    steps: [
      ['Rewrite the whole expression with the real signs on paper before doing any arithmetic.', 'कोई भी गणना करने से पहले पूरा व्यंजक असली चिह्नों के साथ कागज़ पर दोबारा लिखें।'],
      ['Then ÷ and × first (left to right), then + and −.', 'फिर पहले ÷ और × (बाएँ से दाएँ), फिर + और −।'],
    ],
    example: ['43 D 28 C 35 A 7 B 11 → 43 − 28 + 35 ÷ 7 × 11 = 43 − 28 + 55 = 70', '43 D 28 C 35 A 7 B 11 → 43 − 28 + 35 ÷ 7 × 11 = 43 − 28 + 55 = 70'],
    match: /interchanged|stands for|आपस में बदल|परस्पर बदल|का अर्थ\s*['‘’"]?[+\-×÷]|के लिए प्रयुक्त/i,
  },
  {
    id: 'number-sets',
    title: ['Number sets: test the rule on both examples', 'संख्या समुच्चय: नियम दोनों उदाहरणों पर जाँचें'],
    steps: [
      ['Find a rule from the first set (×, +, square…), confirm it on the second set, then test the options.', 'पहले समुच्चय से नियम (×, +, वर्ग…) निकालें, दूसरे पर पुष्टि करें, फिर विकल्प जाँचें।'],
      ['Use whole numbers, not their digits, as the note says.', 'जैसा नोट कहता है, पूरी संख्याओं पर काम करें, अंकों पर नहीं।'],
    ],
    match: /numbers are related|number-pairs|related in the same way|संख्याएँ[\s\S]{0,30}संबंधित|संख्या[- ]युग्म/i,
  },
  {
    id: 'digit-change',
    title: ['Change each digit / letter: write it out', 'हर अंक / अक्षर बदलना: लिखकर करें'],
    steps: [
      ['Write the new number (or word) directly under the old one, digit by digit. Do not do it in your head.', 'नई संख्या (या शब्द) पुरानी के ठीक नीचे, अंक-दर-अंक लिखें। मन में न करें।'],
      ['Then count the asked positions from the correct end ("from the right" counts from the last digit).', 'फिर पूछे गए स्थान सही सिरे से गिनें ("दाएँ से" = अंतिम अंक से)।'],
    ],
    match: /each (odd|even) digit|each vowel|each consonant|arranged in (ascending|descending)|प्रत्येक (विषम|सम) अंक|प्रत्येक स्वर|प्रत्येक व्यंजन|आरोही|अवरोही/i,
  },
  {
    id: 'ranking',
    title: ['Ranks: total = left + right − 1', 'स्थान: कुल = बाएँ + दाएँ − 1'],
    steps: [
      ['Position from one end + position from the other end − 1 = total.', 'एक सिरे से स्थान + दूसरे सिरे से स्थान − 1 = कुल।'],
      ['People between two persons = difference of their positions − 1 (from the same end).', 'दो व्यक्तियों के बीच लोग = उनके स्थानों का अंतर − 1 (एक ही सिरे से)।'],
    ],
    example: ['25th from top, 67th from bottom → 25 + 67 − 1 = 91', 'ऊपर से 25वाँ, नीचे से 67वाँ → 25 + 67 − 1 = 91'],
    match: /from the (top|bottom|left|right)|ranked|(ऊपर|नीचे|बाएँ|दाएँ|बाएं|दाएं)\s*(छोर|सिरे)?\s*से/i,
    also: /\d+\s*(st|nd|rd|th)\b|\d+\s*(वाँ|वां|वें|वीं)/i,
  },
  {
    id: 'direction',
    title: ['Directions: use x-y axes', 'दिशा: x-y अक्ष बनाएँ'],
    steps: [
      ['East = +x, West = −x, North = +y, South = −y. Add up the moves on each axis.', 'पूर्व = +x, पश्चिम = −x, उत्तर = +y, दक्षिण = −y। हर अक्ष पर चालें जोड़ें।'],
      ['Right turn = clockwise, left turn = anticlockwise from the way you face. Distance = √(x² + y²).', 'दाएँ मुड़ना = दक्षिणावर्त, बाएँ = वामावर्त (जिस दिशा में मुँह है उससे)। दूरी = √(x² + y²)।'],
    ],
    match: /towards? (the )?(east|west|north|south)|\b(east|west|north|south)(-?(east|west))? of\b|turns? (left|right)|takes? a (left|right)|starts from|मुड़|(पूर्व|पश्चिम|उत्तर|दक्षिण)[\s\S]{0,12}(चल|ड्राइव|गाड़ी चला)|(पूर्व|पश्चिम|उत्तर|दक्षिण) (में|दिशा में) (है|स्थित)/i,
  },
  {
    id: 'blood-relation',
    title: ['Blood relations: draw the family tree', 'रक्त संबंध: परिवार वृक्ष बनाएँ'],
    steps: [
      ['Mark + for male, − for female, = for a couple, a vertical line for parent → child.', 'पुरुष के लिए +, महिला के लिए −, पति-पत्नी के लिए =, माता-पिता → संतान के लिए खड़ी रेखा।'],
      ['With coded symbols, decode one pair at a time from left to right and draw as you go.', 'कोड चिह्नों में, बाएँ से दाएँ एक-एक जोड़ा खोलें और साथ-साथ बनाते जाएँ।'],
      ['Do not assume a gender the question does not give.', 'जो लिंग प्रश्न में नहीं दिया, उसे मान न लें।'],
    ],
    match: /brother|sister|father|mother|\bson\b|daughter|husband|wife|भाई|बहन|पिता|माता|माँ|पुत्र|पुत्री|बेटा|बेटी|पति|पत्नी/i,
  },
  {
    id: 'syllogism',
    title: ['Syllogism: draw the smallest Venn diagram', 'न्याय निगमन: सबसे छोटा वेन आरेख बनाएँ'],
    steps: [
      ['Draw circles that overlap only as much as the statements force. A conclusion is true only if it holds in every possible drawing.', 'वृत्त उतने ही मिलाएँ जितना कथन ज़रूरी बनाते हैं। निष्कर्ष तभी सही है जब हर संभव चित्र में सही हो।'],
      ['"All A are B" → "Some B are A" is true; "All B are A" is not.', '"सभी A, B हैं" → "कुछ B, A हैं" सही; "सभी B, A हैं" नहीं।'],
      ['If neither of "Some A are B" / "No A is B" follows, but together they cover all cases → "Either I or II follows".', 'अगर "कुछ A, B हैं" / "कोई A, B नहीं" दोनों में से कोई अलग से न निकले, पर साथ में सभी स्थितियाँ ढकें → "या तो I या II"।'],
    ],
    match: /statements?[\s\S]{0,40}conclusions?|कथन[\s\S]{0,40}निष्कर्ष/i,
  },
  {
    id: 'seating',
    title: ['Arrangements: start with the fixed clues', 'व्यवस्था: पक्के संकेतों से शुरू करें'],
    steps: [
      ['Begin with clues that fix a position ("only", "immediate", "no one to the right of", "lowest floor").', 'उन संकेतों से शुरू करें जो स्थिति तय करते हैं ("केवल", "ठीक", "किसी के दाएँ नहीं", "सबसे नीचे")।'],
      ['If a clue allows two places, draw both cases and drop the one that breaks a later clue.', 'अगर कोई संकेत दो जगह संभव बनाए, दोनों स्थितियाँ बनाएँ और जो आगे किसी संकेत से टूटे उसे हटाएँ।'],
      ['Round table facing the centre: right = anticlockwise, left = clockwise.', 'गोल मेज़ केंद्र की ओर मुख: दाएँ = वामावर्त, बाएँ = दक्षिणावर्त।'],
    ],
    match: /sitting|seated|sits|floors?|boxes|kept one over|बैठे|बैठा|मंज़िल|मंजिल|डिब्बे|एक के ऊपर एक/i,
  },
  {
    id: 'venn-count',
    title: ['Venn diagram counts', 'वेन आरेख से गिनती'],
    steps: [
      ['Shade only the regions that are inside every group asked for and outside every group excluded, then add those numbers.', 'केवल वे भाग चुनें जो पूछे गए सभी समूहों के अंदर और बाहर रखे गए समूहों के बाहर हों, फिर उनकी संख्याएँ जोड़ें।'],
      ['"Also" means inside both; "but not" means outside that circle.', '"भी" = दोनों के अंदर; "परंतु नहीं" = उस वृत्त के बाहर।'],
    ],
    match: /venn|वेन/i,
  },
  {
    id: 'data-sufficiency',
    title: ['Data sufficiency: don’t solve, just check', 'पर्याप्तता: हल न करें, बस जाँचें'],
    steps: [
      ['Test statement I alone, then II alone. Only if neither works, test them together.', 'पहले कथन I अकेले, फिर II अकेले जाँचें। दोनों से न हो तभी साथ में जाँचें।'],
      ['Stop as soon as you know a unique answer exists; you don’t need the value itself.', 'जैसे ही पता चले कि एक ही उत्तर संभव है, रुक जाएँ; मान निकालने की ज़रूरत नहीं।'],
    ],
    match: /sufficient|पर्याप्त/i,
  },
  {
    id: 'dictionary',
    title: ['Dictionary order', 'शब्दकोश क्रम'],
    steps: [
      ['Compare letter by letter; the first different letter decides.', 'अक्षर-दर-अक्षर मिलाएँ; पहला अलग अक्षर क्रम तय करता है।'],
      ['A word that is the start of another comes first (Mist before Mistake).', 'जो शब्द दूसरे की शुरुआत है, वह पहले आता है (Mist, Mistake से पहले)।'],
    ],
    match: /dictionary|शब्दकोश/i,
  },
  {
    id: 'course-of-action',
    title: ['Courses of action', 'कार्यवाही'],
    steps: [
      ['A good action is practical, solves or reduces the stated problem, and is not extreme.', 'अच्छी कार्यवाही व्यावहारिक हो, बताई गई समस्या को हल करे या घटाए, और अति न हो।'],
      ['Reject actions that punish everyone, need impossible resources, or ignore the problem.', 'वे कार्यवाहियाँ छोड़ें जो सबको दंड दें, असंभव साधन माँगें, या समस्या को अनदेखा करें।'],
    ],
    match: /courses? of action|कार्यवाही|कार्रवाई/i,
  },
  {
    id: 'triads',
    title: ['Letter triads: turn letters into numbers', 'अक्षर त्रिक: अक्षरों को संख्या बनाएँ'],
    steps: [
      ['Write the position of each letter, find the jump between pairs in the first two triads, and apply it to the options.', 'हर अक्षर की स्थिति लिखें, पहले दो त्रिकों में जोड़ों के बीच की छलांग देखें, फिर विकल्पों पर लगाएँ।'],
      ['For word triads (DASH-ASHD-SHDA), track where each letter moves.', 'शब्द त्रिक (DASH-ASHD-SHDA) में देखें हर अक्षर कहाँ जाता है।'],
    ],
    match: /triads?|त्रिक/i,
  },
  {
    id: 'count-symbols',
    title: ['Counting in a symbol series', 'प्रतीक शृंखला में गिनती'],
    steps: [
      ['Go once from left to right and tick every item that meets the condition; check the neighbour on the side asked ("immediately preceded by" = left).', 'बाएँ से दाएँ एक बार चलें और शर्त पूरी करने वाली हर चीज़ पर निशान लगाएँ; पूछी गई तरफ़ का पड़ोसी देखें ("ठीक पहले" = बाएँ)।'],
    ],
    match: /how many such|ऐसे कितने/i,
  },
  {
    id: 'three-digit-numbers',
    title: ['Five three-digit numbers: make a table', 'पाँच तीन-अंकीय संख्याएँ: तालिका बनाएँ'],
    steps: [
      ['Write the numbers as a table (first, second, third digit) once, then answer every question from it.', 'संख्याओं को एक बार तालिका (पहला, दूसरा, तीसरा अंक) में लिखें, फिर हर प्रश्न उसी से हल करें।'],
    ],
    match: /three-digit numbers given|तीन अंकों की संख्याओं|तीन-अंकीय संख्याओं/i,
  },
];

// ------------------------------------------------------------------ fallbacks by 2026 topic / section
const TOPIC_FALLBACK: Record<string, string> = {
  'Profit & Loss': 'marked-price',
  'Time, Speed & Distance': 'speed-basics',
  'Time & Work': 'work',
  'Simple & Compound Interest': 'ci',
  Percentage: 'percent-fractions',
  'Ratio & Proportion': 'ratio-parts',
  'LCM & HCF': 'hcf-lcm-product',
  'Number System': 'divisibility',
  'Simplification & BODMAS': 'simplify',
  'Elementary Algebra': 'simplify',
  'Elementary Statistics': 'average',
  'Mensuration (2D & 3D)': 'solids',
  'Geometry & Trigonometry': 'angles',
  'Decimals & Fractions': 'recurring',
  'Number & Alphabet Series': 'number-series',
  Analogies: 'ejoty',
  'Similarities & Differences': 'ejoty',
  'Coding-Decoding': 'ejoty',
  'Mathematical Operations': 'symbols-changed',
  'Direction & Distance': 'direction',
  Ranking: 'ranking',
  'Blood Relations': 'blood-relation',
  Syllogism: 'syllogism',
  Puzzles: 'seating',
  'Venn Diagrams': 'venn-count',
  'Data Sufficiency': 'data-sufficiency',
  Jumbling: 'dictionary',
  'Statement-Conclusion & Courses of Action': 'course-of-action',
};

const GENERAL_MATHS: Trick = {
  id: 'maths-options',
  title: ['Let the options do the work', 'विकल्पों से हल करें'],
  steps: [
    ['Put each option back into the question; the one that fits every condition is the answer.', 'हर विकल्प को प्रश्न में रखकर देखें; जो सभी शर्तों पर खरा उतरे वही उत्तर।'],
    ['Check only the last digit, or divisibility by 3, 9 or 11, to drop options without full working.', 'सिर्फ इकाई अंक, या 3, 9, 11 से विभाज्यता जाँचकर बिना पूरा हल किए विकल्प हटाएँ।'],
    ['If options are far apart, round the numbers and estimate.', 'विकल्प दूर-दूर हों तो संख्याओं को पूर्णांकित कर अनुमान लगाएँ।'],
  ],
};

const GENERAL_REASONING: Trick = {
  id: 'reasoning-write',
  title: ['Write it down, then check every option', 'लिखकर हल करें, फिर हर विकल्प जाँचें'],
  steps: [
    ['Turn letters into positions (E-J-O-T-Y = 5-10-15-20-25) and write the pattern for each position separately.', 'अक्षरों को स्थिति में बदलें (E-J-O-T-Y = 5-10-15-20-25) और हर स्थान का पैटर्न अलग लिखें।'],
    ['Find the rule from the given examples, confirm it on the second example, then test each option against it.', 'दिए गए उदाहरणों से नियम निकालें, दूसरे उदाहरण पर पुष्टि करें, फिर हर विकल्प उस पर जाँचें।'],
  ],
};

const ALL: Trick[] = [...MATHS_TRICKS, ...REASONING_TRICKS];
const BY_ID = new Map(ALL.map((t) => [t.id, t]));

/** Should this question show tricks at all? Maths / Reasoning asked in 2025 or 2026. */
export function wantsTricks(q: Question): boolean {
  if (q.category !== MATHS && q.category !== REASONING) return false;
  const years = q.source?.years ?? [];
  return years.some((y) => TRICK_YEARS.includes(y));
}

/** The tricks for one question (best match first), or [] when the question gets none. */
export function tricksFor(q: Question): Trick[] {
  if (!wantsTricks(q)) return [];
  // zero-width joiners inside Hindi words (विभाज्‍य) would break the patterns
  const text = [q.question, q.questionHi, q.passage, q.passageHi].filter(Boolean).join('\n').replace(/[\u200c\u200d]/g, '');
  const pool = q.category === MATHS ? MATHS_TRICKS : REASONING_TRICKS;
  const hits = pool.filter((t) => t.match && t.match.test(text) && (!t.also || t.also.test(text)));
  if (hits.length) return hits.slice(0, MAX_TRICKS);
  const byTopic = q.source?.topic2026 ? BY_ID.get(TOPIC_FALLBACK[q.source.topic2026] ?? '') : undefined;
  if (byTopic && pool.includes(byTopic)) return [byTopic];
  return [q.category === MATHS ? GENERAL_MATHS : GENERAL_REASONING];
}
