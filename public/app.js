/* ═══════════════════════════════════════════
   Placement Sheet Generator — app.js
   AI calls go through /api/analyze (Vercel)
═══════════════════════════════════════════ */

const SLOTS = {
  artwork:   { img:'img-artwork',   sbPrev:'prev-artwork',   sbPh:'ph-artwork',   sbFn:'fn-artwork',   shPh:'ph-artwork-sheet' },
  color:     { img:'img-color',     sbPrev:'prev-color',     sbPh:'ph-color',     sbFn:'fn-color',     shPh:'ph-color-sheet' },
  style:     { img:'img-style',     sbPrev:'prev-style',     sbPh:'ph-style',     sbFn:'fn-style',     shPh:'ph-style-sheet' },
  placement: { img:'img-placement', sbPrev:'prev-placement', sbPh:'ph-placement', sbFn:'fn-placement', shPh:'ph-placement-sheet' },
};

// ── File input listeners ─────────────────
document.querySelectorAll('.uz input[type=file]').forEach(inp => {
  inp.addEventListener('change', () => {
    const file = inp.files[0];
    if (!file) return;
    const target = inp.closest('.uz').dataset.target;
    const reader = new FileReader();
    reader.onload = e => {
      applyImage(target, e.target.result, file.name);
      if (target === 'placement') runAI(e.target.result);
    };
    reader.readAsDataURL(file);
  });
});

// ── Drag & Drop ──────────────────────────
document.querySelectorAll('.uz').forEach(zone => {
  zone.addEventListener('dragover',  e => { e.preventDefault(); zone.style.borderColor = '#FDC204'; });
  zone.addEventListener('dragleave', () => { zone.style.borderColor = ''; });
  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.style.borderColor = '';
    const file = e.dataTransfer.files[0];
    if (!file || !file.type.startsWith('image/')) return;
    const target = zone.dataset.target;
    const reader = new FileReader();
    reader.onload = ev => {
      applyImage(target, ev.target.result, file.name);
      if (target === 'placement') runAI(ev.target.result);
    };
    reader.readAsDataURL(file);
  });
});

function applyImage(target, src, filename) {
  const s = SLOTS[target];
  // Sidebar preview
  const prev = $id(s.sbPrev), ph = $id(s.sbPh), fn = $id(s.sbFn);
  if (prev) { prev.src = src; prev.classList.add('show'); }
  if (ph)   { ph.classList.add('hide'); }
  if (fn)   { fn.textContent = filename || ''; }
  // Sheet
  const img = $id(s.img), shPh = $id(s.shPh);
  if (img)  { img.src = src; img.style.display = 'block'; }
  if (shPh) { shPh.style.display = 'none'; }
}

// ════════════════════════════════════════
//  AI AUTO-FILL — calls /api/analyze
// ════════════════════════════════════════
async function runAI(dataUrl) {
  setAIStatus('scanning', 'AI Scanning…');
  showLoading('AI reading placement diagram…');

  const base64   = dataUrl.split(',')[1];
  const mimeMatch = dataUrl.match(/data:(image\/\w+);/);
  const mimeType  = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  try {
    const resp = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: base64, mimeType }),
    });

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${resp.status}`);
    }

    const data = await resp.json();
    if (!data.success) throw new Error(data.error || 'Unknown error');

    applyAIResult(data.result);
    setAIStatus('done', 'AI Applied ✓');
    toast('✓ AI auto-filled placement data');

  } catch (err) {
    console.error('AI error:', err);
    setAIStatus('error', 'AI Error');
    toast('AI failed: ' + err.message);
  }
  hideLoading();
}

// ── Apply AI result to sheet ─────────────
function applyAIResult(r) {
  // Style name
  if (r.style_name) flashSet('style-title-text', r.style_name);

  // Seam note
  if (r.seam_note) {
    const el = $id('style-sub-text');
    if (el) flashSet('style-sub-text', `(${r.seam_note})`);
  }

  // Artwork sizes
  const szSmallEl = $id('sz-small');
  const szLargeEl = $id('sz-large');
  const szSmallLblEl = $id('sz-small-lbl');
  const szLargeLblEl = $id('sz-large-lbl');

  if (r.size_small_group && szSmallLblEl) flashSet('sz-small-lbl', r.size_small_group + ':');
  if (r.size_large_group && szLargeLblEl) flashSet('sz-large-lbl', r.size_large_group + ':');

  if (r.size_small_w && r.size_small_h && r.size_small_w !== 'N/A') {
    flashSet('sz-small', `${r.size_small_w} Wide × ${r.size_small_h} High`);
  } else if (r.size_small_w === 'N/A') {
    flashSet('sz-small', '—');
  }
  if (r.size_large_w && r.size_large_h && r.size_large_w !== 'N/A') {
    flashSet('sz-large', `${r.size_large_w} Wide × ${r.size_large_h} High`);
  } else if (r.size_large_w === 'N/A') {
    flashSet('sz-large', '—');
  }

  // Rebuild table columns dynamically
  if (r.sizes && Array.isArray(r.sizes) && r.sizes.length > 0) {
    rebuildTable(r);
  }

  // Sidebar result panel
  $id('arp-style').textContent   = r.style_name || '—';
  $id('arp-sz-s').textContent    = r.size_small_w !== 'N/A'
    ? `${r.size_small_w || '?'} × ${r.size_small_h || '?'}`
    : 'Not shown in diagram';
  $id('arp-sz-m').textContent    = r.size_large_w !== 'N/A'
    ? `${r.size_large_w || '?'} × ${r.size_large_h || '?'}`
    : 'Not shown in diagram';
  $id('arp-row1').textContent    = r.row1_label || '—';
  $id('arp-row2').textContent    = r.row2_label || '—';
  $id('ai-result-panel').classList.add('show');
}

// Rebuild table header + rows based on AI-detected sizes
function rebuildTable(r) {
  const sizes = r.sizes;
  const thead = document.querySelector('.tol-table thead tr');
  const tbody = document.querySelector('.tol-table tbody');

  // Header
  thead.innerHTML = `<th contenteditable="true">TOL (+/-1/8")</th>` +
    sizes.map(s => `<th contenteditable="true">${s}</th>`).join('');

  // Row 1
  const row1Label = r.row1_label || 'Below CF Neck';
  const row1Cells = sizes.map((s, i) => {
    const val = r.row1 ? (r.row1[s] || '—') : '—';
    return `<td id="r1-${i}" contenteditable="true">${val}</td>`;
  }).join('');
  
  // Row 2
  const row2Label = r.row2_label || 'From CF Placket';
  const row2Cells = sizes.map((s, i) => {
    const val = r.row2 ? (r.row2[s] || '—') : '—';
    return `<td id="r2-${i}" contenteditable="true">${val}</td>`;
  }).join('');

  tbody.innerHTML =
    `<tr><td contenteditable="true">${row1Label}</td>${row1Cells}</tr>` +
    `<tr><td contenteditable="true">${row2Label}</td>${row2Cells}</tr>`;

  // Flash all cells
  tbody.querySelectorAll('td').forEach(td => {
    td.classList.remove('ai-flash');
    void td.offsetWidth;
    td.classList.add('ai-flash');
  });
}

function flashSet(id, text) {
  const el = $id(id);
  if (!el) return;
  el.textContent = text;
  el.classList.remove('ai-flash');
  void el.offsetWidth;
  el.classList.add('ai-flash');
}

// ════════════════════════════════════════
//  LAYOUT SLIDERS
// ════════════════════════════════════════
function updateLayout() {
  const l = parseFloat($id('sl-left').value);
  const m = parseFloat($id('sl-mid').value);
  const r = parseFloat($id('sl-right').value);
  $id('lv-left').textContent  = l.toFixed(2);
  $id('lv-mid').textContent   = m.toFixed(2);
  $id('lv-right').textContent = r.toFixed(2);
  $id('headerPanels').style.gridTemplateColumns = `${l}fr ${m}fr ${r}fr`;
}
document.querySelectorAll('#sl-left,#sl-mid,#sl-right')
  .forEach(sl => sl.addEventListener('input', updateLayout));
updateLayout();

// ════════════════════════════════════════
//  EXPORT
// ════════════════════════════════════════
const sleep = ms => new Promise(r => setTimeout(r, ms));

function addExportStyle() {
  const s = document.createElement('style');
  s.id = '__es';
  s.textContent = `
    [contenteditable]:hover, [contenteditable]:focus {
      background: transparent !important; box-shadow: none !important;
    }
    .img-ph { border-style: solid !important; border-color: #eee !important; }
    #ai-status { display: none !important; }
  `;
  document.head.appendChild(s);
}
function removeExportStyle() { $id('__es')?.remove(); }

async function exportJPG() {
  showLoading('Generating JPG…');
  addExportStyle();
  await sleep(150);
  try {
    const c = await html2canvas($id('sheet'), {
      scale: 2.5, useCORS: true, allowTaint: true, backgroundColor: '#fff', logging: false,
    });
    const a = document.createElement('a');
    a.download = `placement-${ts()}.jpg`;
    a.href = c.toDataURL('image/jpeg', 0.95);
    a.click();
    toast('✓ JPG downloaded');
  } catch (e) { toast('Export failed'); console.error(e); }
  removeExportStyle();
  hideLoading();
}

async function exportPDF() {
  showLoading('Generating PDF…');
  addExportStyle();
  await sleep(150);
  try {
    const { jsPDF } = window.jspdf;
    const c = await html2canvas($id('sheet'), {
      scale: 2.5, useCORS: true, allowTaint: true, backgroundColor: '#fff', logging: false,
    });
    const img  = c.toDataURL('image/jpeg', 0.95);
    const pdf  = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pw   = pdf.internal.pageSize.getWidth();
    const ph   = pdf.internal.pageSize.getHeight();
    const dh   = Math.min(pw * (c.height / c.width), ph);
    pdf.addImage(img, 'JPEG', 0, (ph - dh) / 2, pw, dh);
    pdf.save(`placement-${ts()}.pdf`);
    toast('✓ PDF downloaded');
  } catch (e) { toast('Export failed'); console.error(e); }
  removeExportStyle();
  hideLoading();
}

// ════════════════════════════════════════
//  RESET
// ════════════════════════════════════════
function resetAll() {
  Object.entries(SLOTS).forEach(([target, s]) => {
    const prev = $id(s.sbPrev), ph = $id(s.sbPh), fn = $id(s.sbFn);
    const img  = $id(s.img),    shPh = $id(s.shPh);
    if (prev) { prev.src = ''; prev.classList.remove('show'); }
    if (ph)   { ph.classList.remove('hide'); }
    if (fn)   { fn.textContent = ''; }
    if (img)  { img.src = ''; img.style.display = 'none'; }
    if (shPh) { shPh.style.display = ''; }
    document.querySelectorAll(`[data-target="${target}"]`)
      .forEach(el => { if (el.tagName === 'INPUT') el.value = ''; });
  });
  ['sl-left','sl-mid','sl-right'].forEach((id, i) => {
    $id(id).value = [1.0, 1.15, 0.6][i];
  });
  updateLayout();
  $id('ai-result-panel').classList.remove('show');
  setAIStatus('', 'AI Ready');
  toast('↺ Reset complete');
}

// ════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════
const $id = id => document.getElementById(id);

function showLoading(msg = 'Processing…') {
  $id('loading-text').textContent = msg;
  $id('loading').classList.add('on');
}
function hideLoading() { $id('loading').classList.remove('on'); }

function toast(msg) {
  const el = $id('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2800);
}

function setAIStatus(cls, txt) {
  const el = $id('ai-status');
  el.className = cls || '';
  $id('ai-status-text').textContent = txt;
}

function ts() {
  const d = new Date();
  return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}
function p(n) { return String(n).padStart(2,'0'); }
