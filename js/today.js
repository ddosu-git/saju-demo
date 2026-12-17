/* 오늘의 운세: 오늘 일진이 내 사주(일간·용신·일지)와 만나는 모양을 여러 겹으로 읽는다. 브라우저 안 계산만 (서버·AI 없음)
   문구는 js/today-texts.js (window.TODAY_TEXTS, tools/gen_today.py 로 만들고 검수). 없으면 기본 문구만 보여 준다. */
(function () {
  const S = window.SajuLite;
  const L = window;  // vendor/lunar.js 가 Solar 등을 전역에 둔다
  const WEEK = "일월화수목금토";
  const LUCK = {
    목: { color: "초록·연두", num: "3, 8", dir: "동쪽", item: "작은 화분이나 초록색 소품" },
    화: { color: "빨강·주황", num: "2, 7", dir: "남쪽", item: "향초나 따뜻한 색 소품" },
    토: { color: "노랑·베이지", num: "5, 10", dir: "집이나 회사 가까운 곳", item: "도자기 머그잔" },
    금: { color: "흰색·은색", num: "4, 9", dir: "서쪽", item: "은색 액세서리나 시계" },
    수: { color: "검정·남색", num: "1, 6", dir: "북쪽", item: "물 한 병, 텀블러" },
  };
  // 일지와 오늘 지지의 관계 (sinsal.py 의 표와 같은 짝)
  const pairs = (s) => s.split(" ").map((p) => [...p]);
  const REL = [
    ["충", pairs("子午 丑未 寅申 卯酉 辰戌 巳亥")],
    ["형", pairs("寅巳 巳申 寅申 丑戌 戌未 子卯 辰辰 午午 酉酉 亥亥")],
    ["원진", pairs("子未 丑午 寅酉 卯申 辰亥 巳戌")],
    ["육합", pairs("子丑 寅亥 卯戌 辰酉 巳申 午未")],
    ["반합", pairs("申子 子辰 亥卯 卯未 寅午 午戌 巳酉 酉丑")],
  ];
  const REL_TITLE = { 충: "움직임이 큰 날", 형: "예민해지기 쉬운 날", 원진: "괜한 서운함 조심", 육합: "마음이 통하는 날", 반합: "뜻 맞는 사람이 모이는 날", 같음: "내 기운이 겹치는 날" };
  const FIELDS = [["애정", "💞"], ["재물", "💰"], ["일", "💼"], ["건강", "🌱"]];
  const TIMES = [["오전", 10], ["오후", 14], ["저녁", 19]];
  const STRONG = ["장생", "관대", "건록", "제왕"], WEAK = ["병", "사", "묘", "절"];

  const esc = (s) => window.SITE.esc(s);
  const T = () => window.TODAY_TEXTS || null;
  const dayNo = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const pick = (arr, n) => (arr && arr.length ? arr[((n % arr.length) + arr.length) % arr.length] : "");
  const addDays = (d, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);

  function relation(a, b) {
    for (const [name, list] of REL) if (list.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) return name;
    return a === b ? "같음" : null;
  }

  /** 하루 점수: 용신·희신이 들어오면 오르고 기신이 들어오면 내린다. 별 2~5 (반 개 단위). 무료 단골용이라 기준을 3.5 로 두어 조심하는 날이 1년에 20~25% 정도만 나오게 함 */
  function score(r, date) {
    const d = S.dayLuck(r, date);
    const y = r.용신, w = (e) => (e === y.용신 ? 2 : e === y.희신 ? 1 : e === y.기신 ? -2 : e === y.구신 ? -1 : 0);
    const zhi = d.간지[1], rel = relation(r.원국["일주"].간지[1], zhi);
    let t = w(S.elemOf(d.간지[0])) + w(S.elemOf(zhi));
    t += { 육합: 1, 반합: 0.5, 충: -1, 형: -0.5, 원진: -0.5 }[rel] || 0;
    t += STRONG.includes(d.운성) ? 0.5 : WEAK.includes(d.운성) ? -0.5 : 0;
    const stars = Math.min(5, Math.max(2, Math.round((3.5 + t * 0.5) * 2) / 2));
    return { d, rel, stars, tone: stars >= 4 ? "up" : stars >= 3 ? "mid" : "down" };
  }

  // 회색 별 다섯 위에 색 별을 점수만큼 덮는다 (반 개도 보임)
  const starHtml = (n) => `<span class="star5" title="${n} / 5">★★★★★<span style="width:${n / 5 * 100}%">★★★★★</span></span>`;
  const TONE_WORD = { up: "기운이 잘 받쳐 주는 날", mid: "무난하게 흘러가는 날", down: "한 박자 쉬어 가면 좋은 날" };

  function timeShishen(r, date, hour) {
    const gz = L.Solar.fromYmdHms(date.getFullYear(), date.getMonth() + 1, date.getDate(), hour, 0, 0).getLunar().getTimeInGanZhi();
    return S.shishen(r.일간, gz[0]);
  }

  function html(r, p, base) {
    const now = new Date(), n = dayNo(now), texts = T();
    const today = score(r, now), d = today.d, [kw, good, care] = base[d.천간];
    const luck = LUCK[r.용신.용신];
    const name = esc(p.name);
    const out = [];

    out.push(`<div class="luck card today-head">
      <div class="hint">${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 ${WEEK[now.getDay()]}요일 · 오늘의 일진 <b>${d.간지}(${d.한글})</b></div>
      <div class="stars" aria-label="오늘의 운 별 ${today.stars}개">${starHtml(today.stars)}<span>${TONE_WORD[today.tone]}</span></div>
      <div class="big">오늘의 키워드: ${kw}</div>
      <p style="margin:0">${good}</p>
      <p style="margin:0">💡 ${care}</p>
    </div>`);

    if (texts && texts.letters && texts.letters[r.일간]) {
      out.push(`<div class="card letter"><h4>💌 ${name}님께 보내는 오늘의 편지</h4>
        <p>${esc(texts.letters[r.일간][d.천간])}</p><p class="sign">— 하늘사주</p></div>`);
    }

    if (texts && texts.fields) {
      // 애정·일은 오늘 천간, 재물·건강은 오늘 지지가 나에게 오는 기운으로 읽는다 → 같은 날이라도 분야마다 다른 결
      const cards = FIELDS.map(([f, ic], i) => {
        const ss = f === "애정" || f === "일" ? d.천간 : d.지지;
        const line = pick(((texts.fields[ss] || {})[f] || {})[today.tone], n + i);
        return `<div class="field"><b>${ic} ${f === "일" ? "일·학업" : f}</b><p>${esc(line)}</p></div>`;
      }).join("");
      out.push(`<h3>분야별 오늘</h3><div class="fields">${cards}</div>`);
    }

    if (texts && texts.unseong) {
      const rel = today.rel && texts.rel ? `<p><b>🤝 ${REL_TITLE[today.rel]}</b> · ${esc(pick(texts.rel[today.rel], n))}</p>` : "";
      out.push(`<div class="card flow"><p><b>🔋 오늘의 컨디션</b> · ${esc(pick(texts.unseong[d.운성], n))}</p>${rel}</div>`);
    }

    if (texts && texts.time) {
      const rows = TIMES.map(([label, h], i) => {
        const ss = timeShishen(r, now, h);
        return `<li><b>${label}</b><span>${esc(pick(texts.time[ss], n + i))}</span></li>`;
      }).join("");
      out.push(`<h3>시간대별 흐름</h3><ul class="times card">${rows}</ul>`);
    }

    out.push(`<h3>오늘의 행운</h3><div class="lucky">
      <div><span>🎨 색</span><b>${luck.color}</b></div><div><span>🔢 숫자</span><b>${luck.num}</b></div>
      <div><span>🧭 방향</span><b>${luck.dir}</b></div><div><span>🎁 소품</span><b>${luck.item}</b></div></div>
      <p class="hint">나에게 필요한 기운(${r.용신.용신})을 채워 주는 것들이에요. 유료 분석지와 같은 기준입니다.</p>`);

    const week = [...Array(7)].map((_, k) => { const day = addDays(now, k); return { day, s: score(r, day) }; });
    const best = week.slice(1).reduce((a, b) => (b.s.stars > a.s.stars ? b : a));
    const bars = week.map(({ day, s }, k) => `<div class="wk${k === 0 ? " on" : ""}"><span class="col" style="height:${s.stars / 5 * 100}%"></span>
      <b>${k === 0 ? "오늘" : WEEK[day.getDay()]}</b><small>${day.getDate()}일</small></div>`).join("");
    out.push(`<h3>이번 주 흐름</h3><div class="card"><div class="week">${bars}</div>
      <p class="hint" style="margin:8px 0 0">앞으로 엿새 중 가장 기운이 좋은 날은 <b>${best.day.getMonth() + 1}월 ${best.day.getDate()}일 ${WEEK[best.day.getDay()]}요일</b>이에요. 중요한 약속은 그날로 잡아 보세요.</p></div>`);

    const tm = week[1], [tkw] = base[tm.s.d.천간];
    out.push(`<div class="card tomorrow"><p class="hint" style="margin:0">내일 미리 보기</p>
      <div><b>${starHtml(tm.s.stars)}</b> · 키워드 <b>${tkw}</b></div>
      <p class="hint" style="margin:0">자세한 내일 운세는 자정이 지나면 열려요. 내일도 들러 주세요 🌙</p></div>`);
    return out.join("");
  }

  window.Today = { html, score };
})();
