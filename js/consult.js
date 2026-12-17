/* consult.html: 상담 중 폰에서 [사주 데이터]를 만들어 복사한다. 계산은 saju-full.js (Python 과 같은 글).
 * 손님 정보는 어디에도 저장하거나 보내지 않는다. */
(function () {
  const F = window.SajuFull;
  const $ = (id) => document.getElementById(id);
  const PEOPLE_MAX = { 연애: 1, 가족궁합: 4 };
  const RELS = ["상대", "엄마", "아빠", "남편", "아내", "아들", "딸", "형제", "친구"];
  let seq = 0;

  function personFields(box, withRel) {
    const n = seq++;
    const radios = (name, list, first) => list.map((v, i) =>
      `<label><input type="radio" name="${name}${n}" value="${v}"${i === first ? " checked" : ""}>${v}</label>`).join("");
    box.insertAdjacentHTML("beforeend", `<div class="f">
      ${withRel ? `<div class="full"><span class="lbl">관계</span><select data-k="rel">${RELS.map((r) => `<option>${r}</option>`).join("")}</select></div>` : ""}
      <div><span class="lbl">생일 (예: 19920308)</span><input type="text" data-k="date" inputmode="numeric" autocomplete="off"></div>
      <div><span class="lbl">시간 (예: 0920, 비우면 모름)</span><input type="text" data-k="time" inputmode="numeric" autocomplete="off"></div>
      <div class="full seg">${radios("g", ["여", "남"], 0)}</div>
      <div class="full seg">${radios("c", ["양력", "음력", "윤달"], 0)}</div>
      ${withRel ? "" : `<div class="full"><span class="lbl">출생지 (모르면 그대로)</span><select data-k="place"><option value="">모름 (-30분)</option>${Object.keys(F.PLACES).map((p) => `<option>${p}</option>`).join("")}</select></div>`}
    </div>`);
  }

  function addOther() {
    const box = document.createElement("div");
    box.className = "card person";
    box.innerHTML = `<h2><span>함께 볼 사람</span><button type="button" class="x">빼기</button></h2>`;
    box.querySelector(".x").onclick = () => { box.remove(); refresh(); };
    personFields(box, true);
    $("others").append(box);
    refresh();
  }

  const product = () => document.querySelector('input[name="product"]:checked').value;

  function refresh() {
    const p = product(), max = PEOPLE_MAX[p] || 0, others = $("others").children;
    while (others.length > max) others[others.length - 1].remove();
    if (p === "가족궁합" && !others.length) return addOther();
    $("add").hidden = others.length >= max;
    $("add").textContent = p === "연애" ? "+ 상대 함께 보기 (선택)" : "+ 함께 볼 사람 추가";
    $("opt-year").hidden = p !== "신년운세";
    $("opt-dream").hidden = p !== "해몽";
  }

  function parseDate(s) {
    const d = s.replace(/\D/g, "");
    const parts = s.trim().split(/\D+/).filter(Boolean);
    let y, m, day;
    if (parts.length === 3) [y, m, day] = parts.map(Number);
    else if (d.length === 8) [y, m, day] = [d.slice(0, 4), d.slice(4, 6), d.slice(6)].map(Number);
    else if (d.length === 6) [y, m, day] = [d.slice(0, 2), d.slice(2, 4), d.slice(4)].map(Number);
    else throw new Error(`생일 "${s}"을(를) 읽지 못했습니다. 19920308 처럼 넣어 주세요.`);
    if (y < 100) y += y + 2000 > new Date().getFullYear() ? 1900 : 2000;
    if (y < 1900 || y > 2100 || m < 1 || m > 12 || day < 1 || day > 31) throw new Error(`생일 "${s}"이(가) 날짜가 아닙니다.`);
    return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function parseTime(s) {
    s = s.trim();
    if (!s || s === "모름") return "모름";
    const parts = s.split(/\D+/).filter(Boolean), d = s.replace(/\D/g, "");
    let h, mi;
    if (parts.length === 2) [h, mi] = parts.map(Number);
    else if (d.length === 3 || d.length === 4) [h, mi] = [Number(d.slice(0, -2)), Number(d.slice(-2))];
    else if (d.length <= 2) [h, mi] = [Number(d), 0];
    else throw new Error(`시간 "${s}"을(를) 읽지 못했습니다. 0920 처럼 넣어 주세요.`);
    if (h > 23 || mi > 59) throw new Error(`시간 "${s}"이(가) 시각이 아닙니다.`);
    return `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
  }

  function readPerson(box) {
    const v = (k) => box.querySelector(`[data-k="${k}"]`);
    const checked = (prefix) => box.querySelector(`input[name^="${prefix}"]:checked`).value;
    const cal = checked("c"), date = parseDate(v("date").value);
    if (cal === "양력") {
      const [y, m, d] = date.split("-").map(Number), t = new Date(Date.UTC(y, m - 1, d));
      if (t.getUTCMonth() !== m - 1) throw new Error(`양력 ${date} 은(는) 없는 날짜입니다.`);
    }
    return { 관계: v("rel") ? v("rel").value : "", 날짜: date, 시간: parseTime(v("time").value), 성별: checked("g"), 달력: cal,
      place: v("place") ? v("place").value : "" };
  }

  async function copy(text) {
    // 권한 창 등으로 응답이 없으면 2초 뒤 예비 방식으로 넘어간다
    const timeout = new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 2000));
    try { await Promise.race([navigator.clipboard.writeText(text), timeout]); return true; } catch (e) {
      const t = $("out"); t.hidden = false; t.select();
      try { return document.execCommand("copy"); } catch (e2) { return false; }
    }
  }

  async function go() {
    const msg = $("msg");
    msg.className = "msg"; msg.textContent = "";
    try {
      const me = readPerson($("me"));
      const people = [...$("others").children].map(readPerson);
      const r = F.calc(me.날짜, me.시간, me.성별, me.달력, me.place || null);
      const text = F.build(product(), r, { year: Number($("year").value) || undefined, dreamDate: $("dream-date").value || undefined, people });
      $("out").value = text; $("out").hidden = false; $("copy").hidden = false;
      const ok = await copy(text);
      msg.className = ok ? "msg ok" : "msg err";
      msg.textContent = ok ? `복사했습니다 (${product()}, ${text.length.toLocaleString()}자). 상담 젬에 붙여 넣으세요.` : "자동 복사가 안 됐습니다. 아래 글을 길게 눌러 복사해 주세요.";
    } catch (e) {
      msg.className = "msg err";
      msg.textContent = /Lunar|lunar|month|day/i.test(e.message) ? "없는 음력 날짜이거나 윤달이 아닌 달입니다. 날짜와 양력/음력/윤달을 확인해 주세요." : e.message;
    }
  }

  $("products").innerHTML = F.PRODUCTS.map((p, i) =>
    `<label><input type="radio" name="product" value="${p}"${i === 0 ? " checked" : ""}><span>${p}</span></label>`).join("");
  $("products").addEventListener("change", refresh);
  personFields($("me"), false);
  $("year").value = F.defaultYear();
  const t = new Date();
  $("dream-date").value = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  $("add").onclick = addOther;
  $("go").onclick = go;
  $("copy").onclick = async () => { $("msg").textContent = (await copy($("out").value)) ? "다시 복사했습니다." : "길게 눌러 복사해 주세요."; };
  refresh();
})();
