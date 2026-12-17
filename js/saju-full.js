/* 상담용 [사주 데이터] 만들기 (브라우저에서 바로 계산, AI 없음).
 * saju.py(calc·to_text) + sinsal.py + products.py(상품별 추가 데이터)를 그대로 옮긴 것이라
 * 같은 입력이면 `python interpret.py ... --data-only` 와 글자 하나까지 같은 글이 나와야 한다.
 * 한쪽을 고치면 다른 쪽도 고치고 `node tools/compare_full.js` 로 대조한다.
 * 필요: vendor/lunar.js (lunar-javascript 1.7.7). node 에서는 require 로 쓸 수 있다(검증용). */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory(require("../vendor/lunar.js"));
  else root.SajuFull = factory(root);
})(this, function (L) {
  const GAN = "甲乙丙丁戊己庚辛壬癸", ZHI = "子丑寅卯辰巳午未申酉戌亥";
  const GAN_KO = "갑을병정무기경신임계", ZHI_KO = "자축인묘진사오미신유술해";
  const GAN_ELEM = "목목화화토토금금수수", ZHI_ELEM = "수토목목토화화토금금토수";
  const ELEM_HANJA = { 목: "木", 화: "火", 토: "土", 금: "金", 수: "水" };
  const CYCLE = "목화토금수";
  const SHISHEN_KO = { 比肩: "비견", 劫财: "겁재", 食神: "식신", 伤官: "상관", 偏财: "편재",
    正财: "정재", 七杀: "편관", 正官: "정관", 偏印: "편인", 正印: "정인" };
  const HIDE_GAN = { 子: "壬癸", 丑: "癸辛己", 寅: "戊丙甲", 卯: "甲乙", 辰: "乙癸戊", 巳: "戊庚丙",
    午: "丙己丁", 未: "丁乙己", 申: "戊壬庚", 酉: "庚辛", 戌: "辛丁戊", 亥: "戊甲壬" };
  const NAYIN_KO = {
    海中金: "해중금", 炉中火: "노중화", 大林木: "대림목", 路旁土: "노방토", 剑锋金: "검봉금",
    山头火: "산두화", 涧下水: "간하수", 城头土: "성두토", 白蜡金: "백납금", 杨柳木: "양류목",
    泉中水: "천중수", 屋上土: "옥상토", 霹雳火: "벽력화", 松柏木: "송백목", 长流水: "장류수",
    沙中金: "사중금", 山下火: "산하화", 平地木: "평지목", 壁上土: "벽상토", 金箔金: "금박금",
    覆灯火: "복등화", 天河水: "천하수", 大驿土: "대역토", 钗钏金: "차천금", 桑柘木: "상자목",
    大溪水: "대계수", 沙中土: "사중토", 天上火: "천상화", 石榴木: "석류목", 大海水: "대해수",
  };
  const UNSEONG = ["장생", "목욕", "관대", "건록", "제왕", "쇠", "병", "사", "묘", "절", "태", "양"];
  const CHANGSAENG = { 甲: "亥", 乙: "午", 丙: "寅", 丁: "酉", 戊: "寅", 己: "酉", 庚: "巳", 辛: "子", 壬: "申", 癸: "卯" };
  const DST = [["1948-06-01", "1948-09-12"], ["1949-04-03", "1949-09-10"], ["1950-04-01", "1950-09-09"],
    ["1951-05-06", "1951-09-08"], ["1955-05-05", "1955-09-08"], ["1956-05-20", "1956-09-29"],
    ["1957-05-05", "1957-09-21"], ["1958-05-04", "1958-09-20"], ["1959-05-03", "1959-09-19"],
    ["1960-05-01", "1960-09-17"], ["1987-05-10", "1987-10-10"], ["1988-05-08", "1988-10-08"]];
  const UTC0830 = [["1908-04-01", "1911-12-31"], ["1954-03-21", "1961-08-09"]];
  const PLACES = {
    "서울": 126.98, "인천": 126.71, "경기 남부(수원)": 127.01, "경기 북부(의정부)": 127.04,
    "춘천": 127.73, "원주": 127.92, "강릉": 128.88, "대전·세종": 127.38, "청주": 127.49, "천안": 127.15,
    "전주": 127.15, "광주": 126.85, "목포": 126.39, "여수·순천": 127.56, "대구": 128.60, "안동": 128.73,
    "포항": 129.36, "울산": 129.31, "부산": 129.08, "창원·마산": 128.68, "진주": 128.11, "제주": 126.53,
    "울릉도": 130.91,
  };

  const elemOf = (ch) => GAN.includes(ch) ? GAN_ELEM[GAN.indexOf(ch)] : ZHI_ELEM[ZHI.indexOf(ch)];
  const isYang = (gan) => GAN.indexOf(gan) % 2 === 0;
  const ko = (gz) => GAN_KO[GAN.indexOf(gz[0])] + ZHI_KO[ZHI.indexOf(gz[1])];
  const pad = (n) => String(n).padStart(2, "0");
  const sign = (n) => (n >= 0 ? "+" : "") + n;  // Python f"{n:+d}"
  const mod = (a, n) => ((a % n) + n) % n;
  // 날짜 계산은 시간대 영향을 받지 않도록 UTC Date 를 "벽시계 시각" 그릇으로 쓴다
  const wall = (y, m, d, h = 0, mi = 0) => new Date(Date.UTC(y, m - 1, d, h, mi));
  const iso = (t) => `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  const inPeriods = (t, ps) => ps.some(([a, b]) => a <= iso(t) && iso(t) <= b);
  const pyRound = (x) => { const f = Math.floor(x), d = x - f; return d > 0.5 || (d === 0.5 && f % 2 !== 0) ? f + 1 : f; };
  const today = () => { const n = new Date(); return wall(n.getFullYear(), n.getMonth() + 1, n.getDate()); };
  const yearGanzhi = (y) => GAN[mod(y - 4, 10)] + ZHI[mod(y - 4, 12)];
  const shishen = (dayGan, gan) => SHISHEN_KO[L.LunarUtil.SHI_SHEN[dayGan + gan]];
  const lunarAt = (t) => L.Solar.fromYmdHms(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), t.getUTCHours(), t.getUTCMinutes(), 0).getLunar();

  function unseong(dayGan, zhi) {
    const step = ZHI.indexOf(zhi) - ZHI.indexOf(CHANGSAENG[dayGan]);
    return UNSEONG[mod(isYang(dayGan) ? step : -step, 12)];
  }

  // ── sinsal.py ─────────────────────────────────────────
  const gen = (e) => CYCLE[mod(CYCLE.indexOf(e) + 1, 5)];
  const ctrl = (e) => CYCLE[mod(CYCLE.indexOf(e) + 2, 5)];
  const mother = (e) => CYCLE[mod(CYCLE.indexOf(e) - 1, 5)];

  const SINSAL12 = ["겁살", "재살", "천살", "지살", "년살", "월살", "망신살", "장성살", "반안살", "역마살", "육해살", "화개살"];
  const GEOBSAL_START = {};
  for (const [group, start] of [["申子辰", "巳"], ["寅午戌", "亥"], ["巳酉丑", "寅"], ["亥卯未", "申"]]) for (const z of group) GEOBSAL_START[z] = start;
  const sinsal12 = (base, zhi) => SINSAL12[mod(ZHI.indexOf(zhi) - ZHI.indexOf(GEOBSAL_START[base]), 12)];

  function gongmang(gz) {
    const start = mod(ZHI.indexOf(gz[1]) - GAN.indexOf(gz[0]), 12);
    return ZHI[(start + 10) % 12] + ZHI[(start + 11) % 12];
  }

  const byGan = (table) => Object.fromEntries(table.split(" ").map((v, i) => [GAN[i], v]));
  const CHEONEUL = byGan("丑未 子申 亥酉 亥酉 丑未 子申 丑未 寅午 巳卯 巳卯");
  const AMROK = byGan("亥 戌 申 未 申 未 巳 辰 寅 丑");
  const GEUMYEO = byGan("辰 巳 未 申 未 申 戌 亥 丑 寅");
  const GEONROK = byGan("寅 卯 巳 午 巳 午 申 酉 亥 子");
  const HAKDANG = byGan("亥 午 寅 酉 寅 酉 巳 子 申 卯");
  const MUNGOK = byGan("亥 子 寅 卯 寅 卯 巳 午 申 酉");
  const MUNCHANG = byGan("巳 午 申 酉 申 酉 亥 子 寅 卯");
  const TAEGEUK = byGan("子午 子午 卯酉 卯酉 辰戌丑未 辰戌丑未 寅亥 寅亥 巳申 巳申");
  const BOKSEONG = byGan("寅 丑 子 酉 申 未 午 巳 辰 卯");
  const CHEONBOK = byGan("酉 申 子 亥 卯 寅 午 巳 午 巳");
  const HONGYEOM = byGan("午 申 寅 未 辰 辰 戌 酉 子 申");
  const YANGIN = byGan("卯 辰 午 未 午 未 酉 戌 子 丑");
  const BIIN = Object.fromEntries(Object.entries(YANGIN).map(([g, z]) => [g, ZHI[(ZHI.indexOf(z) + 6) % 12]]));
  const CHEONJU = byGan("巳 午 巳 午 申 酉 亥 子 寅 卯");
  const GWANGWI = byGan("巳 巳 申 申 亥 亥 寅 寅 申 申");
  const NAKJEONG = byGan("巳 子 申 戌 卯 巳 子 申 戌 卯");
  const WOLDEOK = {};
  for (const [group, gan] of [["寅午戌", "丙"], ["申子辰", "壬"], ["亥卯未", "甲"], ["巳酉丑", "庚"]]) for (const z of group) WOLDEOK[z] = gan;
  const CHEONDEOK = Object.fromEntries("巳 庚 丁 申 壬 辛 亥 甲 癸 寅 丙 乙".split(" ").map((v, i) => [ZHI[i], v]));
  const GOEGANG = ["庚辰", "庚戌", "壬辰", "壬戌", "戊戌"], BAEKHO = ["甲辰", "乙未", "丙戌", "丁丑", "戊辰", "壬戌", "癸丑"];
  const GORAN = ["甲寅", "乙巳", "丁巳", "辛亥", "戊申", "壬子"], EUMCHAK = ["丁丑", "辛卯", "癸巳", "丁未", "辛酉", "癸亥"];
  const YANGCHA = ["丙子", "丙午", "戊寅", "戊申", "壬辰", "壬戌"], HYEONCHIM = "甲申卯午辛";

  function pillarSinsal(dayGan, monthZhi, gz, isDay = false) {
    const [g, z] = gz, s = [];
    if (CHEONEUL[dayGan].includes(z)) s.push("천을귀인");
    if (z === GEONROK[dayGan]) s.push("건록");
    if (z === AMROK[dayGan]) s.push("암록");
    if (z === GEUMYEO[dayGan]) s.push("금여");
    const lok = ZHI.indexOf(GEONROK[dayGan]);
    if (z === ZHI[mod(lok - 1, 12)] || z === ZHI[mod(lok + 1, 12)]) s.push("협록");
    if (z === HAKDANG[dayGan]) s.push("학당귀인");
    if (z === MUNGOK[dayGan]) s.push("문곡귀인");
    if (z === MUNCHANG[dayGan]) s.push("문창귀인");
    if (z === CHEONJU[dayGan]) s.push("천주귀인");
    if (z === GWANGWI[dayGan]) s.push("관귀학관");
    if (TAEGEUK[dayGan].includes(z)) s.push("태극귀인");
    if (z === BOKSEONG[dayGan]) s.push("복성귀인");
    if (z === CHEONBOK[dayGan]) s.push("천복귀인");
    if (g === WOLDEOK[monthZhi]) s.push("월덕귀인");
    if (CHEONDEOK[monthZhi] === g || CHEONDEOK[monthZhi] === z) s.push("천덕귀인");
    if (GOEGANG.includes(gz)) s.push("괴강살");
    if (BAEKHO.includes(gz)) s.push("백호살");
    if (z === HONGYEOM[dayGan]) s.push("홍염살");
    if (z === YANGIN[dayGan]) s.push("양인살");
    if (z === BIIN[dayGan]) s.push("비인살");
    if (z === NAKJEONG[dayGan]) s.push("낙정관살");
    if (HYEONCHIM.includes(g) || HYEONCHIM.includes(z)) s.push("현침살");
    if (GORAN.includes(gz)) s.push("고란살");
    if ("寅申巳亥".includes(z)) s.push("역마살");
    if ("子午卯酉".includes(z)) s.push("도화살");
    if ("卯未戌亥".includes(z)) s.push("천문성");
    if (isDay && EUMCHAK.includes(gz)) s.push("음착살");
    if (isDay && YANGCHA.includes(gz)) s.push("양차살");
    if ("辰戌丑未".includes(z)) s.push("명예살");
    return s;
  }

  const STRENGTH = { TTT: "극신강", TTF: "중신강", TFT: "신강", TFF: "강변약", FTT: "약변강", FTF: "중신약", FFT: "신약", FFF: "극신약" };
  function strength(dayGan, y, m, d, h) {
    const me = elemOf(dayGan), helps = [me, mother(me)];
    const ok = (ch) => helps.includes(elemOf(ch));
    const r = ok(m[1]), j = ok(d[1]), s = [y[0], y[1], m[0], h[0], h[1]].filter(ok).length >= 3;
    const label = STRENGTH[[r, j, s].map((b) => (b ? "T" : "F")).join("")];
    return [label, `월지 ${r ? "득령" : "실령"}, 일지 ${j ? "득지" : "실지"}, 세력 ${s ? "득세" : "실세"}`];
  }

  function yongsin(dayGan, label, elements) {
    const me = elemOf(dayGan);
    let yong;
    if (label === "극신강") yong = ctrl(me);
    else if (["중신강", "신강", "약변강"].includes(label)) yong = gen(me);
    else if (elements && elements[mother(mother(me))] >= 4) yong = mother(me);
    else yong = me;
    const hee = mother(yong), gi = CYCLE[mod(CYCLE.indexOf(yong) - 2, 5)], gu = mother(gi);
    const han = [...CYCLE].find((e) => ![yong, hee, gi, gu].includes(e));
    return { 용신: yong, 희신: hee, 기신: gi, 구신: gu, 한신: han };
  }

  const pairKey = (a, b) => [a, b].sort().join("");
  const GAN_HAP = Object.fromEntries(["甲己", "乙庚", "丙辛", "丁壬", "戊癸"].map((p, i) => [pairKey(p[0], p[1]), "토금수목화"[i]]));
  const pairSet = (list) => new Set(list.map((p) => pairKey(p[0], p[1])));
  const GAN_CHUNG = pairSet(["甲庚", "乙辛", "丙壬", "丁癸"]);
  const ZHI_HAP = pairSet(["子丑", "寅亥", "卯戌", "辰酉", "巳申", "午未"]);
  const ZHI_CHUNG = pairSet(["子午", "丑未", "寅申", "卯酉", "辰戌", "巳亥"]);
  const WONJIN = pairSet(["子未", "丑午", "寅酉", "卯申", "辰亥", "巳戌"]);
  const HYEONG = pairSet(["寅巳", "巳申", "寅申", "丑戌", "戌未", "丑未", "子卯"]);
  const JAHYEONG = "辰午酉亥";
  const SAMHAP = [["申子辰", "수"], ["寅午戌", "화"], ["巳酉丑", "금"], ["亥卯未", "목"]];
  const BANGHAP = [["寅卯辰", "목"], ["巳午未", "화"], ["申酉戌", "금"], ["亥子丑", "수"]];
  const SAMHYEONG = ["寅巳申", "丑戌未"];

  function ganRel(a, b) {
    const k = pairKey(a, b);
    if (a !== b && k in GAN_HAP) return `천간합(${GAN_HAP[k]})`;
    return a !== b && GAN_CHUNG.has(k) ? "천간충" : null;
  }

  function zhiRel(a, b) {
    const k = pairKey(a, b);
    // Python 은 frozenset 이라 같은 글자 둘({a})은 어떤 짝에도 안 걸린다
    const rel = a === b ? [] : [["육합", ZHI_HAP], ["충", ZHI_CHUNG], ["원진", WONJIN], ["형", HYEONG]].filter(([, t]) => t.has(k)).map(([n]) => n);
    if (a === b && JAHYEONG.includes(a)) rel.push("자형");
    return rel;
  }

  function groupRel(zhis) {
    const out = [], have = new Set(zhis);
    for (const [g, e] of SAMHAP) {
      const n = [...g].filter((z) => have.has(z)).length;
      if (n === 3) out.push(`${g} 삼합(${e})`);
      else if (n === 2 && have.has(g[1])) out.push(`${[...g].filter((z) => have.has(z)).join("")} 반합(${e})`);
    }
    for (const [g, e] of BANGHAP) if ([...g].every((z) => have.has(z))) out.push(`${g} 방합(${e})`);
    for (const g of SAMHYEONG) if ([...g].every((z) => have.has(z))) out.push(`${g} 삼형`);
    return out;
  }

  const NAMES = ["년주", "월주", "일주", "시주"];
  function natalRelations(p) {
    const names = NAMES.filter((n) => n in p), out = [];
    names.forEach((a, i) => {
      names.slice(i + 1).forEach((b) => {
        const ga = p[a], gb = p[b], near = names.indexOf(b) - i === 1 ? " (바로 옆)" : "";
        const g = ganRel(ga[0], gb[0]);
        if (g) out.push(`${a[0]}간 ${ga[0]}·${b[0]}간 ${gb[0]} ${g}${near}`);
        const z = zhiRel(ga[1], gb[1]);
        if (z.length) out.push(`${a[0]}지 ${ga[1]}·${b[0]}지 ${gb[1]} ${z.join("·")}${near}`);
      });
    });
    return out.concat(groupRel(names.map((n) => p[n][1])));
  }

  function luckRelations(gz, p) {
    const out = [];
    for (const n of NAMES) {
      if (!(n in p)) continue;
      const g = ganRel(gz[0], p[n][0]);
      if (g) out.push(`${n[0]}간${p[n][0]} ${g}`);
      const z = zhiRel(gz[1], p[n][1]);
      if (z.length) out.push(`${n[0]}지${p[n][1]} ${z.join("·")}`);
    }
    const natal = Object.keys(p).map((n) => p[n][1]);
    const before = new Set(groupRel(natal));
    for (const g of groupRel(natal.concat(gz[1]))) if (!before.has(g) && g.split(" ")[0].includes(gz[1])) out.push(g + "(운이 채움)");
    return out;
  }

  // ── saju.py ───────────────────────────────────────────
  function correctTime(t, place) {
    const notes = [], orig = t.getTime();
    if (inPeriods(t, DST)) { t = new Date(t.getTime() - 3600000); notes.push("서머타임 -60분"); }
    if (place) {
      const m = pyRound((PLACES[place] - (inPeriods(t, UTC0830) ? 127.5 : 135)) * 4);
      t = new Date(t.getTime() + m * 60000);
      notes.push(`출생지 ${place} 경도 보정 ${sign(m)}분` + (inPeriods(t, UTC0830) ? " (당시 표준시 UTC+8:30)" : ""));
    } else if (inPeriods(t, UTC0830)) notes.push("당시 표준시 UTC+8:30 → 경도 보정 생략");
    else { t = new Date(t.getTime() - 30 * 60000); notes.push("경도 보정 -30분"); }
    notes.push(`총 ${sign(Math.round((t.getTime() - orig) / 60000))}분`);
    return [t, notes];
  }

  function toSolar(ymd, h, mi, cal) {
    const [y, m, d] = ymd.split("-").map(Number);
    if (cal === "양력") return wall(y, m, d, h, mi);
    const s = L.Lunar.fromYmdHms(y, cal === "윤달" ? -m : m, d, h, mi, 0).getSolar();
    return wall(s.getYear(), s.getMonth(), s.getDay(), h, mi);
  }

  /** ymd "YYYY-MM-DD", time "HH:MM" 또는 "모름", gender "남"|"여", cal "양력"|"음력"|"윤달" */
  function calc(ymd, time, gender, cal = "양력", place = null) {
    const known = !["모름", "몰라요", "?", ""].includes(time);
    if (place === "" || place === "모름") place = null;
    if (place && !(place in PLACES)) throw new Error(`출생지는 ${Object.keys(PLACES).join(", ")} 중 하나이거나 '모름'이어야 합니다. (받은 값: ${place})`);
    const [h, mi] = known ? time.split(":").map(Number) : [12, 0];
    const clock = toSolar(ymd, h, mi, cal);
    const [dt, notes] = known ? correctTime(clock, place) : [clock, ["시간 모름 → 12:00 기준(시주 제외)"]];
    const lunar = lunarAt(dt);
    const ec = lunar.getEightChar();
    ec.setSect(1);  // 23시 이후는 다음 날 일주
    const dayGan = ec.getDayGan();
    const ss = (g) => shishen(dayGan, g);
    const all = { 년주: ec.getYear(), 월주: ec.getMonth(), 일주: ec.getDay(), 시주: ec.getTime() };
    const yearZhi = all.년주[1], monthZhi = all.월주[1], dayZhi = all.일주[1];
    const gmDay = gongmang(all.일주), gmYear = gongmang(all.년주);

    const pillars = {};
    for (const [key, name] of [["Time", "시주"], ["Day", "일주"], ["Month", "월주"], ["Year", "년주"]]) {
      if (key === "Time" && !known) continue;
      const gz = all[name], nayin = ec[`get${key}NaYin`]();
      pillars[name] = {
        간지: gz, 한글: ko(gz),
        천간십성: key === "Day" ? "일간" : ss(gz[0]),
        지지십성: ss(HIDE_GAN[gz[1]].slice(-1)),
        지장간: [...HIDE_GAN[gz[1]]].map((g) => `${g} ${ss(g)}`),
        "12운성": unseong(dayGan, gz[1]),
        납음: NAYIN_KO[nayin] || nayin,
        "12신살": [`${sinsal12(yearZhi, gz[1])}(년지 기준)`, `${sinsal12(dayZhi, gz[1])}(일지 기준)`],
        공망: (key === "Day" || !gmDay.includes(gz[1]) ? [] : ["일주 기준 공망에 해당"])
          .concat(key === "Year" || !gmYear.includes(gz[1]) ? [] : ["년주 기준 공망에 해당"]),
        신살: pillarSinsal(dayGan, monthZhi, gz, key === "Day"),
      };
    }

    const elements = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
    const yinYang = { 음: 0, 양: 0 };
    const groups = { 비겁: 0, 식상: 0, 재성: 0, 관성: 0, 인성: 0 };
    for (const p of Object.values(pillars)) {
      elements[elemOf(p.간지[0])]++; elements[elemOf(p.간지[1])]++;
      for (const ch of p.간지) yinYang["甲丙戊庚壬子寅辰午申戌".includes(ch) ? "양" : "음"]++;
      if (p.천간십성 !== "일간") groups[GROUP[p.천간십성]]++;
      groups[GROUP[p.지지십성]]++;
    }
    // 시간을 몰라도 신강약은 12시 기준 시주로 참고 계산
    const [label, detail] = strength(dayGan, all.년주, all.월주, all.일주, all.시주);
    const yong = yongsin(dayGan, label, elements);
    const natal = Object.fromEntries(Object.entries(pillars).map(([n, p]) => [n, p.간지]));

    const luck = (gz) => {
      const tags = [sinsal12(yearZhi, gz[1])];
      if (gmDay.includes(gz[1])) tags.push("공망");
      for (const t of pillarSinsal(dayGan, monthZhi, gz)) if (!["역마살", "도화살", "명예살", "천문성"].includes(t)) tags.push(t);
      return { 간지: gz, 한글: ko(gz), 천간: ss(gz[0]), 지지: ss(HIDE_GAN[gz[1]].slice(-1)),
        "12운성": unseong(dayGan, gz[1]), 신살: tags, 원국관계: luckRelations(gz, natal) };
    };

    const yun = ec.getYun(gender === "남" ? 1 : 0, 2);  // sect 2: 절기까지 분 단위로 계산
    const span = yun.getStartYear() + yun.getStartMonth() / 12 + yun.getStartDay() / 365;
    const daeunSu = Math.max(1, Math.floor(span + 0.5));
    const daeun = yun.getDaYun(11).slice(1).map((d, i) => ({ 나이: daeunSu + 10 * i, ...luck(d.getGanZhi()) }));

    const birthYear = clock.getUTCFullYear(), thisYear = today().getUTCFullYear();
    const seun = [];
    for (let y = thisYear; y < thisYear + 10; y++) seun.push({ 년도: y, 나이: y - birthYear + 1, ...luck(yearGanzhi(y)) });
    const lm = lunar.getMonth();
    return {
      입력: { 날짜: ymd, 달력: cal, 시간: time, 성별: gender, 출생지: place || "모름" },
      보정후_양력: `${iso(dt)} ${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}`,
      음력: `${lunar.getYear()}년 ${lm < 0 ? "윤" : ""}${Math.abs(lm)}월 ${lunar.getDay()}일`,
      보정내역: notes,
      일간: `${GAN_KO[GAN.indexOf(dayGan)]}(${dayGan}) ${elemOf(dayGan)}${isYang(dayGan) ? "양" : "음"}`,
      원국: pillars, 오행: elements, 음양: yinYang, 십성분포: groups, 합충: natalRelations(natal),
      신강약: Object.assign({ 판정: label, 근거: detail }, known ? {} : { 참고: "시간 모름 → 12시 기준" }),
      용신: yong, 공망: { "일주 기준": gmDay, "년주 기준": gmYear }, 천을귀인: CHEONEUL[dayGan],
      나이: thisYear - birthYear + 1, 대운방향: yun.isForward() ? "순행" : "역행", 대운수: daeunSu, 대운: daeun, 세운: seun,
    };
  }

  const relText = (l) => (l.원국관계.length ? `, 원국과 ${l.원국관계.join("·")}` : "");

  function toText(r) {
    const i = r.입력;
    const lines = [
      "[사주 데이터]",
      "아래 값은 만세력으로 이미 계산한 결과입니다. 간지·십성·대운을 다시 계산하지 말고 이 값을 그대로 기준으로 풀이해 주세요.",
      "", "■ 기본 정보",
      `- 성별: ${i.성별}`,
      `- 생일: ${i.달력} ${i.날짜} ${i.시간} (음력 ${r.음력})`,
      `- 보정 후 양력: ${r.보정후_양력} (${r.보정내역.join(", ")})`,
      `- 나이: ${today().getUTCFullYear()}년 기준 ${r.나이}세 (세는 나이, 대운·세운 나이도 동일)`,
      `- 일간(나): ${r.일간}`,
      "", "■ 사주 원국 (년주 → 월주 → 일주 → 시주)",
    ];
    for (const name of NAMES) {
      const p = r.원국[name];
      if (!p) continue;
      lines.push(`- ${name} ${p.간지}(${p.한글}): 천간 ${p.간지[0]} ${p.천간십성} / 지지 ${p.간지[1]} ${p.지지십성}`
        + ` / 지장간 ${p.지장간.join("·")} / 십이운성 ${p["12운성"]} / 납음 ${p.납음}`
        + ` / 12신살 ${p["12신살"].join("·")}` + p.공망.map((g) => ` / ${g}`).join("")
        + (p.신살.length ? ` / 신살 ${p.신살.join("·")}` : ""));
    }
    lines.push("", "■ 오행·십성 분포",
      "- 오행: " + Object.entries(r.오행).map(([k, v]) => `${k}(${ELEM_HANJA[k]}) ${v}`).join(", "),
      `- 음양: 음 ${r.음양.음}, 양 ${r.음양.양}`,
      "- 십성(일간 제외): " + Object.entries(r.십성분포).map(([k, v]) => `${k} ${v}`).join(", "),
      `- 신강약: ${r.신강약.판정} (${r.신강약.근거})` + (r.신강약.참고 ? ` ※${r.신강약.참고}` : ""),
      "- " + Object.entries(r.용신).map(([k, v]) => `${k} ${ELEM_HANJA[v]}(${v})`).join(" / "),
      `- 공망: 일주 기준 ${r.공망["일주 기준"]}, 년주 기준 ${r.공망["년주 기준"]}`,
      `- 천을귀인(일간 기준): ${r.천을귀인}`,
      "", "■ 원국 안의 합·충·형·원진",
      ...(r.합충.length ? r.합충.map((x) => `- ${x}`) : ["- 없음"]),
      "", `■ 대운 (${r.대운방향}, ${r.대운수}세부터 10년마다 바뀜)`);
    for (const d of r.대운) {
      let now = d.나이 <= r.나이 && r.나이 < d.나이 + 10 ? "  ← 지금 대운" : "";
      if ((d.나이 > r.나이 && d.나이 - r.나이 <= 2) || (r.나이 - d.나이 >= 0 && r.나이 - d.나이 <= 1)) now += "  ← 교운기(대운이 바뀌는 앞뒤 1~2년)";
      lines.push(`- ${d.나이}~${d.나이 + 9}세 ${d.간지}(${d.한글}): 천간 ${d.천간}, 지지 ${d.지지}, 십이운성 ${d["12운성"]}${relText(d)}${now}`);
    }
    lines.push("", "■ 세운 (해마다)");
    for (const s of r.세운) lines.push(`- ${s.년도}년(${s.나이}세) ${s.간지}(${s.한글}): 천간 ${s.천간}, 지지 ${s.지지}, 십이운성 ${s["12운성"]}, 신살 ${s.신살.join("·")}${relText(s)}`);
    return lines.join("\n");
  }

  // ── products.py ───────────────────────────────────────
  const PRODUCTS = ["종합", "신년운세", "해몽", "가족궁합", "연애", "직업", "재물"];
  const MONTH_JIE = Object.fromEntries([..."寅卯辰巳午未申酉戌亥子丑"].map((z, i) =>
    [z, ["입춘", "경칩", "청명", "입하", "망종", "소서", "입추", "백로", "한로", "입동", "대설", "소한"][i]]));
  const GROUP = { 비견: "비겁", 겁재: "비겁", 식신: "식상", 상관: "식상", 편재: "재성", 정재: "재성", 편관: "관성", 정관: "관성", 편인: "인성", 정인: "인성" };
  const GROUP_MEANING = { 비겁: "나와 같은 기운·동료·경쟁", 식상: "재능·표현·결과물", 재성: "재물·결실", 관성: "직장·조직·명예", 인성: "배움·자격·도움" };

  function luckOf(r, gz) {
    const dayGan = r.원국.일주.간지[0];
    return { 간지: gz, 한글: ko(gz), 천간: shishen(dayGan, gz[0]), 지지: shishen(dayGan, HIDE_GAN[gz[1]].slice(-1)),
      "12운성": unseong(dayGan, gz[1]), "12신살": sinsal12(r.원국.년주.간지[1], gz[1]) };
  }
  const daeunAt = (r, age) => r.대운.find((d) => d.나이 <= age && age < d.나이 + 10) || null;
  const defaultYear = () => { const t = today(); return t.getUTCFullYear() + (t.getUTCMonth() + 1 >= 10 ? 1 : 0); };

  function monthly(r, year) {
    const months = [], end = wall(year + 1, 2, 10);
    let prev = null;
    for (let day = wall(year, 2, 1); day <= end; day = new Date(day.getTime() + 86400000)) {
      // 그날 밤 기준: 절입 시각이 낮이어도 그날을 새 달의 시작일로 잡는다
      const lunar = lunarAt(new Date(day.getTime() + 23 * 3600000));
      const gz = lunar.getMonthInGanZhiExact();
      if (gz !== prev && lunar.getYearInGanZhiExact() === yearGanzhi(year)) months.push({ 시작: iso(day), 절기: MONTH_JIE[gz[1]], ...luckOf(r, gz) });
      prev = gz;
    }
    return months;
  }

  function newyearText(r, year) {
    const age = r.나이 + (year - today().getUTCFullYear());
    const s = luckOf(r, yearGanzhi(year)), d = daeunAt(r, age);
    const lines = ["", `■ ${year}년 신년운세 대상`,
      `- ${year}년 ${s.간지}(${s.한글})년, ${age}세: 천간 ${s.천간}, 지지 ${s.지지}, 십이운성 ${s["12운성"]}, 12신살 ${s["12신살"]}`,
      d ? `- 그해 대운: ${d.나이}~${d.나이 + 9}세 ${d.간지}(${d.한글}) 천간 ${d.천간}, 지지 ${d.지지}` : "",
      "", `■ ${year}년 월운 (절기 기준 한 달, 양력 시작일)`];
    for (const m of monthly(r, year)) lines.push(`- ${m.시작}(${m.절기})부터 ${m.간지}(${m.한글})월: 천간 ${m.천간}, 지지 ${m.지지}, 십이운성 ${m["12운성"]}`);
    return lines.join("\n");
  }

  // 꿈 내용은 상담 대화에서 따로 붙인다 (Python 은 [꿈 내용] 칸까지 넣음)
  function dreamDayText(r, dreamDate) {
    const [y, m, d] = dreamDate.split("-").map(Number);
    const lunar = L.Solar.fromYmd(y, m, d).getLunar();
    const day = luckOf(r, lunar.getDayInGanZhiExact()), month = luckOf(r, lunar.getMonthInGanZhiExact());
    return ["", "■ 꿈 꾼 날",
      `- ${dreamDate} 일진 ${day.간지}(${day.한글}): 천간 ${day.천간}, 지지 ${day.지지}, 십이운성 ${day["12운성"]}`,
      `- 그달 월운 ${month.간지}(${month.한글}): 천간 ${month.천간}, 지지 ${month.지지}`].join("\n");
  }

  function relations(me, other) {
    const mp = me.원국, op = other.원국;
    const my = mp.일주.간지[0], their = op.일주.간지[0];
    const out = [`상대 일간 ${their}는 나에게 ${shishen(my, their)}, 내 일간 ${my}는 상대에게 ${shishen(their, my)}`];
    const g = ganRel(my, their);
    if (g) out.push(`일간끼리 ${g}`);
    for (const [label, a, b] of [["일지(배우자·가까운 자리)", mp.일주.간지[1], op.일주.간지[1]], ["년지(띠)", mp.년주.간지[1], op.년주.간지[1]]]) {
      const z = zhiRel(a, b);
      if (z.length) out.push(`${label} ${a}·${b}: ${z.join("·")}`);
    }
    const zm = zhiRel(mp.월주.간지[1], op.월주.간지[1]);
    if (zm.length) out.push(`월지 ${mp.월주.간지[1]}·${op.월주.간지[1]}: ${zm.join("·")}`);
    const most = (el) => Object.keys(el).filter((e) => el[e] === Math.max(...Object.values(el)));
    const tagOf = (y) => Object.fromEntries(Object.entries(y).map(([k, v]) => [v, k]));
    const tag = tagOf(me.용신), theirTag = tagOf(other.용신);
    out.push("상대에게 많은 오행: " + most(other.오행).map((e) => `${e}(${tag[e] || "-"} — 나 기준)`).join(", "));
    out.push("나에게 많은 오행: " + most(me.오행).map((e) => `${e}(${theirTag[e] || "-"} — 상대 기준)`).join(", "));
    return out;
  }

  /** 함께 보는 사람: { 관계, 날짜, 시간, 성별, 달력 } */
  const withSaju = (people) => people.map((p) => ({ ...p, 달력: p.달력 || "양력", 사주: calc(p.날짜, p.시간, p.성별, p.달력 || "양력") }));
  const pillarsLine = (o) => NAMES.filter((n) => o.원국[n]).map((n) => `${n} ${o.원국[n].간지}`).join(" ");

  function familyText(r, members) {
    const lines = ["", "■ 함께 보는 사람들 (본인 기준 관계)"];
    for (const m of members) {
      const o = m.사주, d = daeunAt(o, o.나이);
      lines.push("", `[${m.관계}] ${m.성별}, ${m.달력} ${m.날짜} ${m.시간}, ${o.나이}세`,
        `- 원국: ${pillarsLine(o)}` + (o.원국.시주 ? "" : " (시간 모름)"),
        `- 일간: ${o.일간} / 신강약: ${o.신강약.판정} / 용신 ${o.용신.용신}·기신 ${o.용신.기신}`,
        "- 오행: " + Object.entries(o.오행).map(([k, v]) => `${k} ${v}`).join(", "),
        d ? `- 지금 대운: ${d.간지}(${d.한글})` : "",
        "- 나와의 관계: " + relations(r, o).join(" / "));
    }
    return lines.filter((x) => x).join("\n");
  }

  function positions(r, groups) {
    const out = [];
    for (const name of NAMES) {
      const p = r.원국[name];
      if (!p) continue;
      [["천간", "천간십성"], ["지지", "지지십성"]].forEach(([part, key], i) => {
        if (groups.includes(GROUP[p[key]])) out.push(`${name} ${part} ${p.간지[i]}(${p[key]})`);
      });
    }
    return out;
  }

  function sinsalWith(r, words) {
    const set = new Set();
    for (const [name, p] of Object.entries(r.원국)) for (const tag of p.신살.concat(p["12신살"])) if (words.some((w) => tag.includes(w))) set.add(`${name} ${tag}`);
    return [...set].sort();
  }

  function years(r, groups, anchorName, anchorLabel, n = 5) {
    const anchor = r.원국[anchorName].간지[1];
    return r.세운.slice(0, n).map((s) => {
      const come = [...new Set([GROUP[s.천간], GROUP[s.지지]].filter((g) => groups.includes(g)))];
      const rel = zhiRel(anchor, s.간지[1]);
      let line = `- ${s.년도}년(${s.나이}세) ${s.간지}(${s.한글}): 천간 ${s.천간}, 지지 ${s.지지}, 12운성 ${s["12운성"]}`;
      if (come.length) line += ` → ${come.join("·")} 기운이 들어옴`;
      if (rel.length) line += ` / ${anchorLabel} ${anchor}와 ${rel.join("·")}`;
      return line;
    });
  }

  function topicText(r, product, members) {
    const gender = r.입력.성별;
    let lines;
    if (product === "연애") {
      const spouse = gender === "남" ? "재성" : "관성", day = r.원국.일주;
      lines = ["", "■ 연애·인연 중심 데이터",
        `- 배우자 자리(일지): ${day.간지[1]} — ${day.지지십성}, 12운성 ${day["12운성"]}`,
        `- 배우자·이성을 뜻하는 별(${gender}자 기준 ${spouse}): ` + (positions(r, [spouse]).join(", ") || "원국에 드러나지 않음"),
        "- 끌림·매력 관련 신살: " + (sinsalWith(r, ["도화", "홍염"]).join(", ") || "없음"),
        "", `■ 앞으로 5년 인연 흐름 (${spouse}이 들어오는 해, 배우자 자리와 합·충)`,
        ...years(r, [spouse], "일주", "일지")];
      if (members.length) {
        const m = members[0], o = m.사주;
        lines.push("", `■ 함께 보는 상대 [${m.관계}] ${m.성별}, ${m.달력} ${m.날짜} ${m.시간}, ${o.나이}세`,
          `- 원국: ${pillarsLine(o)}` + (o.원국.시주 ? "" : " (시간 모름)"),
          `- 일간: ${o.일간} / 신강약: ${o.신강약.판정} / 용신 ${o.용신.용신}`,
          "- 나와의 관계: " + relations(r, o).join(" / "));
      }
    } else if (product === "직업") {
      const month = r.원국.월주;
      lines = ["", "■ 일·진로 중심 데이터",
        `- 사회 자리(월주) ${month.간지}: 천간 ${month.천간십성}, 지지 ${month.지지십성}, 12운성 ${month["12운성"]}`];
      for (const g of ["관성", "식상", "인성"]) lines.push(`- ${g}(${GROUP_MEANING[g]}) ${r.십성분포[g]}개: ` + (positions(r, [g]).join(", ") || "원국에 드러나지 않음"));
      lines.push("- 일·명예 관련 신살: " + (sinsalWith(r, ["역마", "문창", "학당", "장성", "관귀", "천을", "화개"]).join(", ") || "없음"),
        "", "■ 앞으로 5년 일의 흐름 (관성·식상·인성이 들어오는 해, 사회 자리와 합·충)",
        ...years(r, ["관성", "식상", "인성"], "월주", "월지"));
    } else {
      lines = ["", "■ 재물 중심 데이터"];
      for (const g of ["재성", "식상", "비겁"]) lines.push(`- ${g}(${GROUP_MEANING[g]}) ${r.십성분포[g]}개: ` + (positions(r, [g]).join(", ") || "원국에 드러나지 않음"));
      lines.push("- 재물 관련 신살: " + (sinsalWith(r, ["암록", "건록", "금여", "천주", "겁살", "재살"]).join(", ") || "없음"),
        "", "■ 앞으로 5년 돈의 흐름 (재성·식상·비겁이 들어오는 해, 일지와 합·충)",
        ...years(r, ["재성", "식상", "비겁"], "일주", "일지"));
    }
    const year = defaultYear();
    lines.push("", `■ ${year}년 달마다 흐름 (절기 기준 한 달, 양력 시작일)`);
    for (const m of monthly(r, year)) lines.push(`- ${m.시작}(${m.절기})부터 ${m.간지}(${m.한글})월: 천간 ${m.천간}, 지지 ${m.지지}`);
    return lines.join("\n");
  }

  /** 상품별 [사주 데이터] 글. opts: { year, dreamDate "YYYY-MM-DD", people [{관계,날짜,시간,성별,달력}] } */
  function build(product, r, opts = {}) {
    const base = toText(r), people = opts.people || [];
    if (["연애", "직업", "재물"].includes(product)) {
      if (people.length && product !== "연애") throw new Error("함께 볼 사람은 연애·가족궁합에서만 씁니다.");
      if (people.length > 1) throw new Error("연애운은 상대 한 명까지 함께 볼 수 있습니다.");
      return base + "\n" + topicText(r, product, withSaju(people));
    }
    if (product === "신년운세") return base + "\n" + newyearText(r, opts.year || defaultYear());
    if (product === "해몽") return base + "\n" + dreamDayText(r, opts.dreamDate || iso(today()));
    if (product === "가족궁합") {
      if (!people.length) throw new Error("가족궁합은 함께 볼 사람이 한 명 이상 필요합니다.");
      if (people.length > 4) throw new Error("가족궁합은 본인 외 4명까지 볼 수 있습니다.");
      return base + "\n" + familyText(r, withSaju(people));
    }
    return base;
  }

  return { calc, toText, build, defaultYear, PRODUCTS, PLACES };
});
