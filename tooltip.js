// PHẦN CHUNG (Student 1): tooltip dùng chung.
// Cách dùng với D3:  .each(function (d) { Tooltip.attach(this, () => ({ iso3: d.iso3, year: d.year })); })
window.Tooltip = (() => {
  const box = document.createElement("div");
  box.className = "tooltip";
  box.setAttribute("role", "tooltip");
  box.hidden = true;
  document.body.append(box);
  let pinned = false;

  const fmt = v => (v == null ? "no data" : `${v.toFixed(2)} years`);

  function text(iso3, year) {
    const { sex } = App.getState();
    const d = App.getRecord(iso3, year);
    const label = { both: "Both sexes", female: "Female", male: "Male" }[sex];
    return [
      `${App.getName(iso3)} · ${year} · ${label}`,
      `LE: ${fmt(d?.le[sex])}`,
      `HALE: ${fmt(d?.hale[sex])}`,
      `Healthy gap: ${fmt(d?.gap[sex])}`,
    ].join("\n");
  }

  function show(x, y, iso3, year) {
    box.textContent = text(iso3, year);
    box.hidden = false;
    // Giữ tooltip nằm trong màn hình
    const left = Math.min(x + 12, window.innerWidth - box.offsetWidth - 8);
    const top = Math.min(y + 12, window.innerHeight - box.offsetHeight - 8);
    box.style.left = `${Math.max(8, left)}px`;
    box.style.top = `${Math.max(8, top)}px`;
  }

  function hide() { pinned = false; box.hidden = true; }

  // getKey() trả về { iso3, year } của phần tử đang được trỏ vào.
  // Gán on... (không dùng addEventListener) nên gọi lại nhiều lần không bị nhân đôi sự kiện.
  function attach(node, getKey) {
    const at = (x, y) => { const k = getKey(); show(x, y, k.iso3, k.year); };
    node.setAttribute("tabindex", "0");
    node.onpointerenter = node.onpointermove = e => {
      if (!pinned && e.pointerType === "mouse") at(e.clientX, e.clientY);
    };
    node.onpointerleave = () => { if (!pinned) box.hidden = true; };
    node.onclick = e => { e.stopPropagation(); pinned = true; at(e.clientX, e.clientY); }; // chạm để ghim
    node.onfocus = () => { const r = node.getBoundingClientRect(); at(r.right, r.top); };  // bàn phím
    node.onblur = () => { if (!pinned) box.hidden = true; };
  }

  document.addEventListener("click", hide); // bấm ra ngoài để bỏ ghim
  document.addEventListener("keydown", e => { if (e.key === "Escape") hide(); });
  window.addEventListener("scroll", hide, { passive: true });

  return { attach, hide };
})();
