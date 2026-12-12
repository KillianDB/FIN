/* =====================================================
   FIN - Relatorios e dados
   - Graficos (renda/despesas/lucro/prejuizo por ano, mes, semana, dia)
   - Top 3 categorias de despesa e de receita
   - Exportacao em PDF e Excel (cabecalho azul marinho + logo do FIN)
   - Importacao de Excel (so ADICIONA despesas e receitas; nunca apaga/altera)
   Usa FinDB (db.js) e a ponte window.FinUI exposta por app.js.
   ===================================================== */
(function () {
    'use strict';

    const NAVY = '#0B2545';
    const NAVY_ARGB = 'FF0B2545';
    const SERIES = {
        income:  { label: 'renda',    color: '#5fa58a' },
        expense: { label: 'despesas', color: '#fbbf24' },
        profit:  { label: 'lucro',    color: '#64b5f6' },
        loss:    { label: 'prejuízo', color: '#ff8a70' }
    };
    const GRAN_COUNT = { year: 5, month: 6, week: 5, day: 7 };

    const XLSX_HEADERS = [
        'Data e hora', 'Categoria', 'Conta', 'Valor na moeda padrão', 'Moeda padrão',
        'Valor na moeda da conta', 'Moeda da conta', 'Valor da transação na moeda da transação',
        'Moeda da transação', 'Etiquetas', 'Comentário'
    ];

    const S = {
        inited: false,
        tab: 'general',      // general | expense | income
        gran: 'week',        // year | month | week | day
        from: '',
        to: '',
        account: '',         // '' | 'a:<id>' | 'c:<id>'
        busy: false,
        imp: null            // plano de importacao em andamento
    };

    const $ = (sel, root) => (root || document).querySelector(sel);
    const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
    const UI = () => window.FinUI || {};
    const esc = (s) => (UI().escapeHTML ? UI().escapeHTML(s) : String(s == null ? '' : s));
    const toast = (m) => { if (UI().toast) UI().toast(m); };

    // ============== Utilidades ==============
    function norm(s) {
        return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ').trim().toLowerCase();
    }
    function pad2(n) { return String(n).padStart(2, '0'); }
    function isoOf(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
    function dateOf(iso) { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
    function brDate(iso) { const [y, m, d] = String(iso).split('-'); return `${d}/${m}/${y}`; }
    function fmtNum(v) {
        return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function fmtMoney(v) { return 'R$ ' + fmtNum(v); }
    function longDate(iso) {
        return dateOf(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
    }
    function todayISO() { return isoOf(new Date()); }

    // ============== Dados ==============
    function context() {
        const members = FinDB.members.list();
        const accounts = FinDB.accounts.list();
        const cards = FinDB.cards.list();
        const cats = FinDB.categories.list();
        const c = {
            members, accounts, cards, cats,
            memberById: {}, accById: {}, cardById: {}, catById: {}
        };
        members.forEach(m => { c.memberById[m.id] = m; });
        accounts.forEach(a => { c.accById[a.id] = a; });
        cards.forEach(x => { c.cardById[x.id] = x; });
        cats.forEach(x => { c.catById[x.id] = x; });
        return c;
    }
    function accountLabelOf(acc) {
        if (!acc) return '';
        const isAsset = String(acc.kind || 'bank') === 'asset';
        const mem = acc.member_name || '';
        let name = acc.name;
        if (isAsset && acc.parent_name) name = `${acc.name} · ${acc.parent_name}`;
        if (isAsset) name = `Ativo · ${name}`;
        if (mem && !norm(name).includes(norm(mem))) return `${mem} · ${name}`;
        return name;
    }
    function cardLabelOf(card) { return card ? `${card.name} (cartão)` : ''; }

    function accountOptions(c) {
        const opts = [{ value: '', label: 'Todas as contas' }];
        c.accounts.forEach(a => opts.push({ value: 'a:' + a.id, label: accountLabelOf(a) }));
        c.cards.forEach(k => opts.push({ value: 'c:' + k.id, label: cardLabelOf(k) }));
        return opts;
    }

    /** Lancamentos (despesas/receitas) e transferencias do periodo, ja com rotulos. */
    function loadData(from, to, accountKey) {
        const c = context();
        const list = FinDB.tx.list({ from, to });
        const tx = [];
        for (const t of list) {
            // Transferencias conta↔conta (sem categoria) ficam so na secao Transferencias.
            // Com ativo/Investimentos, entram tambem como despesa/receita.
            if (t.transfer_id && !t.category_id) continue;
            if (accountKey) {
                if (accountKey.startsWith('a:') && t.account_id !== accountKey.slice(2)) continue;
                if (accountKey.startsWith('c:') && t.credit_card_id !== accountKey.slice(2)) continue;
            }
            const cat = t.category_id ? c.catById[t.category_id] : null;
            let acct = '';
            if (t.credit_card_id) acct = cardLabelOf(c.cardById[t.credit_card_id]);
            else if (t.account_id) acct = accountLabelOf(c.accById[t.account_id]);
            if (!acct) { const m = c.memberById[t.payer_id]; acct = m ? m.name : 'Sem conta'; }
            tx.push({
                id: t.id, type: t.type, date: t.date, amount: Number(t.amount) || 0,
                categoryId: t.category_id || '',
                category: cat ? cat.name : 'Sem categoria',
                color: cat ? cat.color : '#9aa3b5',
                account: acct, comment: t.comment || ''
            });
        }
        const transfers = [];
        for (const tr of FinDB.transfers.list()) {
            if (tr.date < from || tr.date > to) continue;
            if (accountKey) {
                if (accountKey.startsWith('c:')) continue;
                const id = accountKey.slice(2);
                if (tr.from_account_id !== id && tr.to_account_id !== id) continue;
            }
            const fa = tr.from_account_id ? c.accById[tr.from_account_id] : null;
            const ta = tr.to_account_id ? c.accById[tr.to_account_id] : null;
            transfers.push({
                date: tr.date, amount: Number(tr.amount) || 0, comment: tr.comment || '',
                from: fa ? accountLabelOf(fa) : (tr.from_name || tr.from_member_name || ''),
                to: ta ? accountLabelOf(ta) : (tr.to_name || tr.to_member_name || '')
            });
        }
        return { c, tx, transfers };
    }

    function sumBy(list, type) {
        return list.reduce((s, t) => s + (t.type === type ? t.amount : 0), 0);
    }
    function topCategories(list, type, n) {
        const m = new Map();
        for (const t of list) {
            if (t.type !== type) continue;
            const k = t.categoryId || '';
            const cur = m.get(k) || { id: k, name: t.category, color: t.color, total: 0 };
            cur.total += t.amount;
            m.set(k, cur);
        }
        const all = Array.from(m.values()).sort((a, b) => b.total - a.total);
        const total = all.reduce((s, x) => s + x.total, 0);
        return { total, top: all.slice(0, n || 3) };
    }

    // ============== Filtros ==============
    function readFilters() {
        S.from = $('#rep-from').value || S.from;
        S.to = $('#rep-to').value || S.to;
        S.account = $('#rep-account').value || '';
        if (S.from > S.to) { const x = S.from; S.from = S.to; S.to = x; }
    }
    function fillAccountSelect() {
        const sel = $('#rep-account');
        let c;
        try { c = context(); } catch (e) { return; }
        const opts = accountOptions(c);
        sel.innerHTML = opts.map(o => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
        sel.value = opts.some(o => o.value === S.account) ? S.account : '';
        S.account = sel.value;
    }

    // ============== Graficos ==============
    function mondayOf(d) {
        const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
        return x;
    }
    function makeBuckets(gran, anchor) {
        const n = GRAN_COUNT[gran];
        const out = [];
        for (let i = n - 1; i >= 0; i--) {
            let f, t, label, full;
            if (gran === 'year') {
                const y = anchor.getFullYear() - i;
                f = new Date(y, 0, 1); t = new Date(y, 11, 31);
                label = String(y); full = label;
            } else if (gran === 'month') {
                const d = new Date(anchor.getFullYear(), anchor.getMonth() - i, 1);
                f = d; t = new Date(d.getFullYear(), d.getMonth() + 1, 0);
                label = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
                full = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
            } else if (gran === 'week') {
                const base = mondayOf(anchor);
                f = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 7 * i);
                t = new Date(f.getFullYear(), f.getMonth(), f.getDate() + 6);
                label = `${f.getDate()}/${f.getMonth() + 1}`;
                full = `semana de ${pad2(f.getDate())}/${pad2(f.getMonth() + 1)} a ${pad2(t.getDate())}/${pad2(t.getMonth() + 1)}`;
            } else {
                f = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - i);
                t = f;
                label = `${f.getDate()}/${f.getMonth() + 1}`;
                full = f.toLocaleDateString('pt-BR');
            }
            out.push({ from: isoOf(f), to: isoOf(t), label, full });
        }
        return out;
    }

    function chartModel() {
        const today = todayISO();
        let anchorISO = S.to < today ? S.to : today;
        if (anchorISO < S.from) anchorISO = S.to;
        const buckets = makeBuckets(S.gran, dateOf(anchorISO));
        const win = loadData(buckets[0].from, buckets[buckets.length - 1].to, S.account);
        buckets.forEach(b => { b.income = 0; b.expense = 0; b.cats = {}; });
        for (const t of win.tx) {
            const b = buckets.find(x => t.date >= x.from && t.date <= x.to);
            if (!b) continue;
            if (t.type === 'income') b.income += t.amount; else b.expense += t.amount;
            const k = t.type + ':' + (t.categoryId || '');
            b.cats[k] = (b.cats[k] || 0) + t.amount;
        }
        let series;
        if (S.tab === 'general') {
            series = [
                { ...SERIES.income, values: buckets.map(b => b.income) },
                { ...SERIES.expense, values: buckets.map(b => b.expense) },
                { ...SERIES.profit, values: buckets.map(b => Math.max(0, b.income - b.expense)) },
                { ...SERIES.loss, values: buckets.map(b => Math.max(0, b.expense - b.income)) }
            ];
        } else {
            const rangeData = loadData(S.from, S.to, S.account);
            const top = topCategories(rangeData.tx, S.tab, 3).top;
            series = top.map(cat => ({
                label: cat.name, color: cat.color || '#9aa3b5',
                values: buckets.map(b => b.cats[S.tab + ':' + cat.id] || 0)
            }));
        }
        return { buckets, series, anchorISO };
    }

    function renderChart() {
        const host = $('#rep-chart');
        const legend = $('#rep-legend');
        $('#rep-readout').textContent = 'Toque numa barra para ver o valor.';
        let model;
        try { model = chartModel(); } catch (e) { console.warn(e); host.innerHTML = '<div class="rep-empty">Abra uma família para ver os gráficos.</div>'; legend.innerHTML = ''; return; }
        const { buckets, series, anchorISO } = model;
        const maxV = Math.max(0, ...series.flatMap(s => s.values));
        legend.innerHTML = series.map(s => `<span><i class="dot" style="background:${s.color}"></i>- ${esc(s.label)}</span>`).join('');
        if (!series.length || maxV <= 0) {
            host.innerHTML = '<div class="rep-empty">Sem dados neste intervalo.</div>';
            return;
        }
        const W = 360, H = 230, padX = 10, top = 14, bottom = 46;
        const plotH = H - top - bottom, plotW = W - padX * 2;
        const gW = plotW / buckets.length;
        const barW = Math.min(24, (gW * 0.82) / series.length);
        const base = top + plotH;
        let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico">`;
        svg += `<line class="axis" x1="${padX}" y1="${base}" x2="${W - padX}" y2="${base}"/>`;
        for (let i = 0; i <= buckets.length; i++) {
            const x = padX + i * gW;
            svg += `<line class="axis" x1="${x}" y1="${base}" x2="${x}" y2="${base + 5}"/>`;
        }
        buckets.forEach((b, bi) => {
            const gx = padX + bi * gW + (gW - barW * series.length) / 2;
            series.forEach((s, si) => {
                const v = s.values[bi];
                if (v <= 0) return;
                const h = Math.max(2, (v / maxV) * plotH);
                svg += `<rect class="bar" data-b="${bi}" data-s="${si}" x="${gx + si * barW}" y="${base - h}" width="${barW - 1}" height="${h}" rx="2" fill="${s.color}"/>`;
            });
            svg += `<text x="${padX + bi * gW + gW / 2}" y="${base + 20}" text-anchor="middle">${esc(b.label)}</text>`;
        });
        if (S.gran !== 'year') {
            svg += `<text x="${W / 2}" y="${H - 8}" text-anchor="middle" style="font-size:13px">${anchorISO.slice(0, 4)}</text>`;
        }
        svg += '</svg>';
        host.innerHTML = svg;
        $$('.bar', host).forEach(r => r.addEventListener('click', () => {
            $$('.bar.sel', host).forEach(x => x.classList.remove('sel'));
            r.classList.add('sel');
            const s = series[Number(r.dataset.s)], b = buckets[Number(r.dataset.b)];
            $('#rep-readout').textContent = `${s.label} · ${b.full}: ${fmtMoney(s.values[Number(r.dataset.b)])}`;
        }));
    }

    function renderTop() {
        let data;
        try { data = loadData(S.from, S.to, S.account); } catch (e) { data = null; }
        const fill = (id, type) => {
            const host = $(id);
            if (!data) { host.innerHTML = '<div class="rep-empty">Abra uma família.</div>'; return; }
            const { total, top } = topCategories(data.tx, type, 3);
            if (!top.length) { host.innerHTML = '<div class="rep-empty">Sem lançamentos no período.</div>'; return; }
            host.innerHTML = top.map((c, i) => {
                const pct = total > 0 ? (c.total / total) * 100 : 0;
                const color = c.color || '#9aa3b5';
                return `<div class="rep-top-row">
                    <span class="rep-top-rank" style="background:${color}">${i + 1}</span>
                    <span class="rep-top-name">${esc(c.name)}</span>
                    <span class="rep-top-amount">${fmtMoney(c.total)}</span>
                    <div class="rep-top-bar"><span style="width:${pct.toFixed(1)}%;background:${color}"></span></div>
                    <div class="rep-top-pct">${pct.toFixed(1).replace('.', ',')}% do total (${fmtMoney(total)})</div>
                </div>`;
            }).join('');
        };
        fill('#rep-top-expense', 'expense');
        fill('#rep-top-income', 'income');
    }

    function render() {
        $$('.rep-tab').forEach(b => b.classList.toggle('active', b.dataset.repTab === S.tab));
        $$('.rep-gran-btn').forEach(b => b.classList.toggle('active', b.dataset.repGran === S.gran));
        renderChart();
        renderTop();
    }

    // ============== Bibliotecas (CDN, carregadas sob demanda) ==============
    const LIBS = {
        exceljs: { url: 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js', get: () => window.ExcelJS },
        jspdf: { url: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js', get: () => window.jspdf && window.jspdf.jsPDF },
        autotable: {
            url: 'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js',
            get: () => window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API && window.jspdf.jsPDF.API.autoTable
        }
    };
    const _libPromises = {};
    function loadLib(name) {
        const lib = LIBS[name];
        if (lib.get()) return Promise.resolve(lib.get());
        if (!_libPromises[name]) {
            _libPromises[name] = new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = lib.url;
                s.crossOrigin = 'anonymous';
                s.onload = () => (lib.get() ? resolve(lib.get()) : reject(new Error('Biblioteca inválida: ' + name)));
                s.onerror = () => { delete _libPromises[name]; reject(new Error('Não foi possível carregar a biblioteca (' + name + '). Verifique a conexão.')); };
                document.head.appendChild(s);
            });
        }
        return _libPromises[name];
    }

    let _logoPromise = null;
    /** Logo do FIN como PNG (icone com cantos arredondados) para PDF/Excel. */
    function logoDataUrl() {
        if (!_logoPromise) {
            _logoPromise = new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                    try {
                        const size = 256, r = 52;
                        const cv = document.createElement('canvas');
                        cv.width = cv.height = size;
                        const g = cv.getContext('2d');
                        g.beginPath();
                        g.moveTo(r, 0); g.arcTo(size, 0, size, size, r); g.arcTo(size, size, 0, size, r);
                        g.arcTo(0, size, 0, 0, r); g.arcTo(0, 0, size, 0, r); g.closePath();
                        g.clip();
                        g.drawImage(img, 0, 0, size, size);
                        resolve(cv.toDataURL('image/png'));
                    } catch (e) { resolve(null); }
                };
                img.onerror = () => resolve(null);
                img.src = '/icons/icon-dark.jpg';
            });
        }
        return _logoPromise;
    }

    function download(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    }

    function setBusy(on, ids) {
        S.busy = on;
        (ids || ['#btn-report-pdf', '#btn-report-xlsx', '#btn-import-xlsx']).forEach(id => {
            const el = $(id); if (el) el.disabled = on;
        });
    }

    function reportMeta() {
        const d = loadData(S.from, S.to, S.account);
        const labels = new Set();
        d.tx.forEach(t => labels.add(t.account));
        d.transfers.forEach(t => { if (t.from) labels.add(t.from); if (t.to) labels.add(t.to); });
        let accountsText;
        if (S.account) {
            const opt = accountOptions(d.c).find(o => o.value === S.account);
            accountsText = opt ? opt.label : '';
        } else {
            accountsText = Array.from(labels).sort((a, b) => a.localeCompare(b, 'pt-BR')).join(', ');
        }
        const expenses = d.tx.filter(t => t.type === 'expense');
        const incomes = d.tx.filter(t => t.type === 'income');
        return {
            ...d, expenses, incomes, accountsText,
            totalExpense: sumBy(d.tx, 'expense'), totalIncome: sumBy(d.tx, 'income'),
            family: (UI().familyName && UI().familyName()) || 'FIN'
        };
    }
    function fileStamp() { return `${S.from}_a_${S.to}`; }

    // ============== Exportar Excel ==============
    async function exportXlsx() {
        if (S.busy) return;
        readFilters();
        setBusy(true);
        try {
            toast('Gerando Excel…');
            const ExcelJS = await loadLib('exceljs');
            const logo = await logoDataUrl();
            const m = reportMeta();
            const wb = new ExcelJS.Workbook();
            wb.creator = 'FIN';
            wb.created = new Date();
            const imgId = logo ? wb.addImage({ base64: logo, extension: 'png' }) : null;
            const periodTxt = `${longDate(S.from)} – ${longDate(S.to)}`;
            const exportedAt = new Date().toLocaleDateString('pt-BR');

            const sheetOf = (name, title, headers, widths, rows, kinds, totalCol) => {
                const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 5, showGridLines: false }] });
                const nCols = headers.length;
                widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
                // Faixa azul marinho (linhas 1-3) com logo do FIN
                [30, 24, 24].forEach((h, i) => { ws.getRow(i + 1).height = h; });
                for (let r = 1; r <= 3; r++) {
                    for (let c = 1; c <= nCols; c++) {
                        ws.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_ARGB } };
                    }
                }
                if (imgId != null) {
                    ws.addImage(imgId, { tl: { col: 0.1, row: 0.12 }, ext: { width: 80, height: 80 }, editAs: 'oneCell' });
                }
                const t1 = ws.getCell(1, 2);
                t1.value = 'FIN';
                t1.font = { name: 'Calibri', size: 22, bold: true, color: { argb: 'FFFFFFFF' } };
                t1.alignment = { vertical: 'middle' };
                const t2 = ws.getCell(2, 2);
                t2.value = `${m.family} · Relatório financeiro`;
                t2.font = { name: 'Calibri', size: 12, color: { argb: 'FFDCE6F5' } };
                t2.alignment = { vertical: 'middle' };
                const t3 = ws.getCell(3, 2);
                t3.value = `Exportado em ${exportedAt} · Contas: ${m.accountsText || '—'}`;
                t3.font = { name: 'Calibri', size: 10, color: { argb: 'FFDCE6F5' } };
                t3.alignment = { vertical: 'middle' };
                // Titulo da lista (como no modelo)
                ws.getRow(4).height = 22;
                const tt = ws.getCell(4, 1);
                tt.value = `${title} ${periodTxt}`;
                tt.font = { name: 'Calibri', size: 12, bold: true, color: { argb: NAVY_ARGB } };
                tt.alignment = { vertical: 'middle' };
                // Cabecalho das colunas
                const hr = ws.getRow(5);
                hr.height = 34;
                headers.forEach((h, i) => {
                    const c = hr.getCell(i + 1);
                    c.value = h;
                    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_ARGB } };
                    c.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
                    c.alignment = { vertical: 'middle', horizontal: kinds[i] === 'money' || kinds[i] === 'date' ? 'right' : 'left', wrapText: true };
                    c.border = { bottom: { style: 'medium', color: { argb: 'FF5B8DEF' } } };
                });
                // Dados
                let total = 0;
                rows.forEach((row, ri) => {
                    const xr = ws.getRow(6 + ri);
                    row.forEach((val, ci) => {
                        const c = xr.getCell(ci + 1);
                        if (val === null || val === undefined || val === '') return;
                        const k = kinds[ci];
                        if (k === 'date') {
                            const [y, mo, d] = String(val).split('-').map(Number);
                            c.value = new Date(Date.UTC(y, mo - 1, d));
                            c.numFmt = 'dd/mm/yyyy';
                            c.alignment = { horizontal: 'right' };
                        } else if (k === 'money') {
                            c.value = Number(val);
                            c.numFmt = '#,##0.00';
                        } else {
                            c.value = String(val);
                        }
                        c.border = { bottom: { style: 'hair', color: { argb: 'FFD0D7E2' } } };
                    });
                    if (totalCol != null) total += Number(row[totalCol]) || 0;
                });
                if (rows.length && totalCol != null) {
                    const tr = ws.getRow(6 + rows.length);
                    for (let c = 1; c <= nCols; c++) {
                        tr.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EDF5' } };
                        tr.getCell(c).font = { bold: true, color: { argb: NAVY_ARGB } };
                    }
                    tr.getCell(1).value = 'Total';
                    const tc = tr.getCell(totalCol + 1);
                    tc.value = Math.round(total * 100) / 100;
                    tc.numFmt = '#,##0.00';
                }
                ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: nCols } };
                return ws;
            };

            const txRows = (list) => list.map(t => [
                t.date, t.category, t.account, t.amount, 'BRL', t.amount, 'BRL', null, null,
                (t.tags || []).join(', '), t.comment
            ]);
            // etiquetas (so para o Excel)
            const addTags = (list) => list.forEach(t => {
                try { t.tags = (FinDB.tx.get(t.id).tags || []).map(x => x.name); } catch (e) { t.tags = []; }
            });
            addTags(m.expenses); addTags(m.incomes);
            const kinds = ['date', 'text', 'text', 'money', 'text', 'money', 'text', 'money', 'text', 'text', 'text'];
            const widths = [14, 22, 24, 22, 13, 22, 13, 30, 17, 20, 46];
            sheetOf('Despesas', 'Lista de despesas para o período', XLSX_HEADERS, widths, txRows(m.expenses), kinds, 3);
            sheetOf('Renda', 'Lista de renda para o período', XLSX_HEADERS, widths, txRows(m.incomes), kinds, 3);
            sheetOf('Transferências', 'Lista de transferências para o período',
                ['Data e hora', 'De', 'Para', 'Valor na moeda padrão', 'Moeda padrão', 'Comentário'],
                [14, 26, 26, 22, 13, 46],
                m.transfers.map(t => [t.date, t.from, t.to, t.amount, 'BRL', t.comment]),
                ['date', 'text', 'text', 'money', 'text', 'text'], 3);

            const buf = await wb.xlsx.writeBuffer();
            download(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
                `FIN-relatorio-${fileStamp()}.xlsx`);
            toast('Excel gerado.');
        } catch (e) {
            console.error(e);
            toast('Erro ao gerar Excel: ' + (e.message || e));
        } finally { setBusy(false); }
    }

    // ============== Exportar PDF ==============
    function pdfText(s) {
        return String(s == null ? '' : s).normalize('NFC')
            .replace(/[^\u0020-\u007E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u20AC\n]/g, '');
    }

    async function exportPdf() {
        if (S.busy) return;
        readFilters();
        setBusy(true);
        try {
            toast('Gerando PDF…');
            await loadLib('jspdf');
            await loadLib('autotable');
            const logo = await logoDataUrl();
            const m = reportMeta();
            const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
            const W = doc.internal.pageSize.getWidth();
            const MX = 36;
            const exportedAt = new Date().toLocaleDateString('pt-BR');

            let y = 100;
            doc.setTextColor(30, 35, 45);
            doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
            const meta = [
                `Data de exportação: ${exportedAt}`,
                `Período: ${brDate(S.from)}–${brDate(S.to)}`,
                `Contas: ${m.accountsText || '—'}`
            ];
            meta.forEach(line => {
                const parts = doc.splitTextToSize(pdfText(line), W - MX * 2);
                doc.text(parts, MX, y);
                y += parts.length * 13;
            });
            y += 6;
            // Resumo
            const balance = m.totalIncome - m.totalExpense;
            doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
            doc.text(`Despesas: BRL ${fmtNum(m.totalExpense)}   |   Renda: BRL ${fmtNum(m.totalIncome)}   |   Saldo: BRL ${fmtNum(balance)}`, MX, y);
            y += 16;
            doc.setFont('helvetica', 'normal');
            [['Top 3 despesas', 'expense'], ['Top 3 receitas', 'income']].forEach(([label, type]) => {
                const t = topCategories(m.tx, type, 3).top;
                if (!t.length) return;
                const line = `${label}: ` + t.map(c => `${c.name} (BRL ${fmtNum(c.total)})`).join(', ');
                const parts = doc.splitTextToSize(pdfText(line), W - MX * 2);
                doc.text(parts, MX, y);
                y += parts.length * 13;
            });
            y += 8;

            const section = (title, totalText, rowsByDate, emptyText) => {
                if (y > doc.internal.pageSize.getHeight() - 110) { doc.addPage(); y = 60; }
                doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
                doc.setTextColor(11, 37, 69);
                doc.text(pdfText(title), MX, y);
                if (totalText) {
                    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
                    doc.text(pdfText(totalText), W - MX, y, { align: 'right' });
                }
                doc.setTextColor(30, 35, 45);
                y += 8;
                if (!rowsByDate.length) {
                    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
                    doc.text(emptyText, MX, y + 12);
                    y += 34;
                    return;
                }
                const body = [];
                rowsByDate.forEach(g => {
                    body.push([{ content: brDate(g.date), colSpan: 3, styles: { fontStyle: 'bold', fillColor: [226, 234, 246], textColor: [11, 37, 69] } }]);
                    g.items.forEach(it => body.push([pdfText(it.desc), pdfText(it.comment), { content: `BRL ${fmtNum(it.amount)}`, styles: { halign: 'right' } }]));
                });
                doc.autoTable({
                    startY: y,
                    head: [['Movimentação', 'Comentário', 'Valor']],
                    body,
                    margin: { top: 44, left: MX, right: MX, bottom: 40 },
                    theme: 'plain',
                    styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 3, bottom: 3, left: 5, right: 5 }, textColor: [30, 35, 45], overflow: 'linebreak' },
                    headStyles: { fillColor: [11, 37, 69], textColor: [255, 255, 255], fontStyle: 'bold' },
                    columnStyles: { 0: { cellWidth: 235 }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 80, halign: 'right' } },
                    didParseCell: (d) => { if (d.section === 'head' && d.column.index === 2) d.cell.styles.halign = 'right'; },
                    rowPageBreak: 'avoid'
                });
                y = doc.lastAutoTable.finalY + 22;
            };
            const group = (list, descOf) => {
                const byDate = new Map();
                list.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).forEach(t => {
                    if (!byDate.has(t.date)) byDate.set(t.date, []);
                    byDate.get(t.date).push({ desc: descOf(t), comment: t.comment, amount: t.amount });
                });
                return Array.from(byDate.entries()).map(([date, items]) => ({ date, items }));
            };

            section('Lista de transações: Despesas', `Total na moeda padrão: BRL ${fmtNum(m.totalExpense)}`,
                group(m.expenses, t => `De ${t.account} para ${t.category}`), 'Não houve despesas no período selecionado');
            section('Lista de transações: Renda', `Total na moeda padrão: BRL ${fmtNum(m.totalIncome)}`,
                group(m.incomes, t => `De ${t.category} para ${t.account}`), 'Não houve renda no período selecionado');
            section('Lista de transferências', '',
                group(m.transfers, t => `De ${t.from} para ${t.to}`), 'Não houve transações no período selecionado');

            // Cabecalho azul marinho com logo + rodape em todas as paginas
            const pages = doc.internal.getNumberOfPages();
            const H = doc.internal.pageSize.getHeight();
            for (let p = 1; p <= pages; p++) {
                doc.setPage(p);
                doc.setFillColor(11, 37, 69);
                if (p === 1) {
                    doc.rect(0, 0, W, 78, 'F');
                    if (logo) doc.addImage(logo, 'PNG', MX, 15, 48, 48);
                    doc.setTextColor(255, 255, 255);
                    doc.setFont('helvetica', 'bold'); doc.setFontSize(22);
                    doc.text('FIN', MX + 60, 41);
                    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
                    doc.text(pdfText(`${m.family} · Relatório financeiro`), MX + 60, 58);
                } else {
                    doc.rect(0, 0, W, 28, 'F');
                    if (logo) doc.addImage(logo, 'PNG', MX, 5, 18, 18);
                    doc.setTextColor(255, 255, 255);
                    doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
                    doc.text('FIN', MX + 24, 18);
                    doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
                    doc.text(pdfText(`${m.family} · ${brDate(S.from)}–${brDate(S.to)}`), W - MX, 18, { align: 'right' });
                }
                doc.setTextColor(120, 128, 140);
                doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
                doc.text(`Página ${p} de ${pages}`, W / 2, H - 18, { align: 'center' });
            }
            doc.save(`FIN-relatorio-${fileStamp()}.pdf`);
            toast('PDF gerado.');
        } catch (e) {
            console.error(e);
            toast('Erro ao gerar PDF: ' + (e.message || e));
        } finally { setBusy(false); }
    }

    // ============== Importar Excel ==============
    function cellPrim(v) {
        if (v == null) return '';
        if (v instanceof Date) return v;
        if (typeof v === 'object') {
            if (Array.isArray(v.richText)) return v.richText.map(r => r.text).join('');
            if (v.result !== undefined) return cellPrim(v.result);
            if (v.text !== undefined) return cellPrim(v.text);
            return '';
        }
        return v;
    }
    function cellStr(v) {
        const p = cellPrim(v);
        if (p instanceof Date) return '';
        return String(p).trim();
    }
    function parseDateValue(v) {
        const p = cellPrim(v);
        if (p instanceof Date) {
            if (isNaN(p.getTime())) return null;
            return `${p.getUTCFullYear()}-${pad2(p.getUTCMonth() + 1)}-${pad2(p.getUTCDate())}`;
        }
        if (typeof p === 'number') {
            if (p < 20000 || p > 80000) return null;
            const d = new Date(Math.round((p - 25569) * 86400000));
            return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
        }
        const s = String(p).trim();
        let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (m) return `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`;
        m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return `${m[1]}-${m[2]}-${m[3]}`;
        return null;
    }
    function parseAmount(v) {
        const p = cellPrim(v);
        if (typeof p === 'number') return p;
        if (p instanceof Date || p === '') return null;
        let s = String(p).replace(/BRL|R\$|\s/gi, '');
        if (!s) return null;
        if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
        const n = parseFloat(s);
        return isFinite(n) ? n : null;
    }

    /** Le o workbook e devolve { rows, ignoredSheets, invalid }. */
    function parseWorkbook(wb) {
        const rows = [];
        const ignored = [];
        let invalid = 0;
        wb.eachSheet((ws) => {
            const maxScan = Math.min(ws.rowCount, 20);
            let headerRow = 0, cols = null;
            for (let r = 1; r <= maxScan && !headerRow; r++) {
                const row = ws.getRow(r);
                const map = {};
                for (let c = 1; c <= Math.max(ws.columnCount, 12); c++) {
                    const t = norm(cellStr(row.getCell(c).value));
                    if (!t) continue;
                    if (t === 'data e hora' || t === 'data') map.date = c;
                    else if (t === 'categoria') map.category = c;
                    else if (t === 'conta') map.account = c;
                    else if (t.startsWith('valor na moeda padrao')) map.amount = c;
                    else if (t.startsWith('valor na moeda da conta')) map.amountAcc = c;
                    else if (t === 'etiquetas') map.tags = c;
                    else if (t === 'comentario') map.comment = c;
                }
                if (map.date && map.category && (map.amount || map.amountAcc)) { headerRow = r; cols = map; }
            }
            if (!headerRow) { ignored.push(ws.name); return; }
            const titleText = norm(cellStr(ws.getRow(headerRow - 1).getCell(1).value));
            const sheetName = norm(ws.name);
            const typeOf = (txt) => {
                if (txt.includes('transfer')) return 'skip';
                if (txt.includes('despesa')) return 'expense';
                if (txt.includes('renda') || txt.includes('receita')) return 'income';
                return null;
            };
            const type = typeOf(titleText) || typeOf(sheetName);
            if (type === 'skip') return; // aba de transferencias: nao e importada
            if (!type) { ignored.push(ws.name); return; }
            for (let r = headerRow + 1; r <= ws.rowCount; r++) {
                const row = ws.getRow(r);
                const date = parseDateValue(row.getCell(cols.date).value);
                if (!date) continue; // linha vazia / total
                let amount = cols.amount ? parseAmount(row.getCell(cols.amount).value) : null;
                if ((amount == null || amount === 0) && cols.amountAcc) amount = parseAmount(row.getCell(cols.amountAcc).value);
                if (amount == null || !isFinite(amount) || Math.abs(amount) < 0.005) { invalid++; continue; }
                rows.push({
                    type, date,
                    amount: Math.round(Math.abs(amount) * 100) / 100,
                    category: cellStr(row.getCell(cols.category).value),
                    account: cols.account ? cellStr(row.getCell(cols.account).value) : '',
                    tags: cols.tags ? cellStr(row.getCell(cols.tags).value).split(/[,;]/).map(s => s.trim()).filter(Boolean) : [],
                    comment: cols.comment ? cellStr(row.getCell(cols.comment).value) : ''
                });
            }
        });
        return { rows, ignored, invalid };
    }

    /** Tenta casar o texto da coluna "Conta" com uma conta/cartao existente. */
    function matchAccount(name, c) {
        const n = norm(name);
        if (!n) return '';
        const byLabel = c.accounts.filter(a => norm(accountLabelOf(a)) === n);
        if (byLabel.length === 1) return 'a:' + byLabel[0].id;
        const byName = c.accounts.filter(a => norm(a.name) === n);
        if (byName.length === 1) return 'a:' + byName[0].id;
        const mem = c.members.filter(m => norm(m.name) === n);
        if (mem.length === 1) {
            const acc = c.accounts.find(a => a.member_id === mem[0].id);
            if (acc) return 'a:' + acc.id;
        }
        const card = c.cards.find(k => norm(cardLabelOf(k)) === n || norm(k.name) === n);
        if (card) return 'c:' + card.id;
        return '';
    }

    function dupKey(type, date, amount, cat, acct, comment) {
        return [type, date, Number(amount).toFixed(2), norm(cat), acct, norm(comment)].join('|');
    }

    /** Calcula o que sera adicionado, conforme o mapeamento de contas escolhido. */
    function computePlan() {
        const imp = S.imp;
        const c = imp.ctx;
        const existing = new Map();
        const from = imp.minDate, to = imp.maxDate;
        for (const t of FinDB.tx.list({ from, to })) {
            if (t.transfer_id) continue;
            const cat = t.category_id && c.catById[t.category_id] ? c.catById[t.category_id].name : '';
            const acct = t.credit_card_id ? 'c:' + t.credit_card_id : (t.account_id ? 'a:' + t.account_id : '');
            const k = dupKey(t.type, t.date, t.amount, cat, acct, t.comment || '');
            existing.set(k, (existing.get(k) || 0) + 1);
        }
        const toAdd = [];
        let dup = 0;
        for (const r of imp.rows) {
            const target = imp.mapping[r.account] || '__new__';
            if (target !== '__new__') {
                const k = dupKey(r.type, r.date, r.amount, r.category, target, r.comment);
                const left = existing.get(k) || 0;
                if (left > 0) { existing.set(k, left - 1); dup++; continue; }
            }
            toAdd.push(r);
        }
        const catKeys = new Map();
        for (const r of toAdd) {
            if (!r.category) continue;
            const has = c.cats.some(x => x.type === r.type && norm(x.name) === norm(r.category));
            if (!has) catKeys.set(r.type + ':' + norm(r.category), { type: r.type, name: r.category });
        }
        return { toAdd, dup, newCats: Array.from(catKeys.values()) };
    }

    function renderImportBody() {
        const imp = S.imp;
        const plan = computePlan();
        imp.plan = plan;
        const nExp = imp.rows.filter(r => r.type === 'expense').length;
        const nInc = imp.rows.filter(r => r.type === 'income').length;
        const accNames = Array.from(new Set(imp.rows.map(r => r.account)));
        const optHtml = (sel, label) => {
            const opts = imp.ctx.accounts.map(a => `<option value="a:${esc(a.id)}">${esc(accountLabelOf(a))}</option>`)
                .concat(imp.ctx.cards.map(k => `<option value="c:${esc(k.id)}">${esc(cardLabelOf(k))}</option>`));
            opts.push(`<option value="__new__">➕ Criar conta "${esc(label || 'Conta importada')}"</option>`);
            return opts.join('').replace(`value="${esc(sel)}"`, `value="${esc(sel)}" selected`);
        };
        const html = [];
        html.push(`<div class="import-sum">
            <div><b>${nExp}</b><span>despesas no arquivo</span></div>
            <div><b>${nInc}</b><span>receitas no arquivo</span></div>
            <div><b>${plan.toAdd.length}</b><span>novos lançamentos a adicionar</span></div>
            <div><b>${plan.dup}</b><span>já existentes (ignorados)</span></div>
        </div>`);
        html.push(`<div class="field-label">Período no arquivo: ${brDate(imp.minDate)} a ${brDate(imp.maxDate)}</div>`);
        html.push('<div class="import-sec">Contas do arquivo → contas do FIN</div>');
        accNames.forEach(name => {
            const count = imp.rows.filter(r => r.account === name).length;
            const sel = imp.mapping[name] || '__new__';
            html.push(`<div class="import-map">
                <div>${esc(name || '(sem conta)')} <span class="muted small">· ${count} linhas</span></div>
                <select class="text-input" data-imp-acc="${esc(name)}">${optHtml(sel, name)}</select>
            </div>`);
        });
        if (plan.newCats.length) {
            html.push(`<div class="import-sec">Categorias novas que serão criadas (${plan.newCats.length})</div>
                <div class="muted small">${plan.newCats.map(x => esc(x.name) + (x.type === 'income' ? ' (receita)' : '')).join(', ')}</div>`);
        }
        html.push(`<div class="import-note">Somente os lançamentos novos serão <b>adicionados</b>. Nada do que já existe será alterado ou apagado. Linhas idênticas a lançamentos já cadastrados (mesma data, valor, categoria, conta e comentário) são ignoradas.</div>`);
        if (imp.invalid || imp.ignored.length) {
            html.push(`<div class="import-warn">${imp.invalid ? `${imp.invalid} linha(s) sem valor válido foram ignoradas. ` : ''}${imp.ignored.length ? `Abas ignoradas: ${esc(imp.ignored.join(', '))}.` : ''}</div>`);
        }
        $('#import-body').innerHTML = html.join('');
        $$('[data-imp-acc]').forEach(sel => sel.addEventListener('change', () => {
            imp.mapping[sel.dataset.impAcc] = sel.value;
            renderImportBody();
        }));
        $('#btn-import-confirm').disabled = plan.toAdd.length === 0;
    }

    async function onImportFile(file) {
        if (!file || S.busy) return;
        setBusy(true);
        try {
            toast('Lendo planilha…');
            const ExcelJS = await loadLib('exceljs');
            const wb = new ExcelJS.Workbook();
            await wb.xlsx.load(await file.arrayBuffer());
            const parsed = parseWorkbook(wb);
            if (!parsed.rows.length) {
                toast('Nenhuma despesa ou receita encontrada. Use o mesmo formato do relatório em Excel.');
                return;
            }
            const c = context();
            if (!c.members.length) { toast('Cadastre um membro antes de importar.'); return; }
            const mapping = {};
            for (const name of new Set(parsed.rows.map(r => r.account))) {
                mapping[name] = matchAccount(name, c) || '__new__';
            }
            const dates = parsed.rows.map(r => r.date).sort();
            S.imp = { ...parsed, ctx: c, mapping, minDate: dates[0], maxDate: dates[dates.length - 1], plan: null };
            renderImportBody();
            UI().openSheet('sheet-import');
        } catch (e) {
            console.error(e);
            toast('Erro ao ler Excel: ' + (e.message || e));
        } finally { setBusy(false); }
    }

    async function confirmImport() {
        const imp = S.imp;
        if (!imp || S.busy) return;
        const btn = $('#btn-import-confirm');
        setBusy(true);
        btn.disabled = true;
        btn.textContent = 'IMPORTANDO…';
        try {
            const plan = computePlan();
            if (!plan.toAdd.length) { toast('Nada novo para importar.'); return; }
            const c = context();
            const newAccountFor = {};
            const myMember = UI().myMemberId && UI().myMemberId();
            const ownerId = (myMember && c.memberById[myMember]) ? myMember : c.members[0].id;
            // 1) contas novas
            for (const name of new Set(plan.toAdd.map(r => r.account))) {
                if ((imp.mapping[name] || '__new__') !== '__new__') continue;
                const memberByName = c.members.find(m => norm(m.name) === norm(name));
                const created = await FinDB.accounts.create({
                    name: name || 'Conta importada',
                    memberId: memberByName ? memberByName.id : ownerId,
                    icon: 'bank',
                    color: (memberByName && memberByName.color) || '#78d68c'
                });
                newAccountFor[name] = 'a:' + created.id;
            }
            // 2) categorias novas
            const catId = {};
            const colors = UI().colors || ['#78d68c'];
            let ci = c.cats.length;
            const findCat = (type, name) => c.cats.find(x => x.type === type && norm(x.name) === norm(name));
            for (const nc of plan.newCats) {
                const created = await FinDB.categories.create({
                    name: nc.name, type: nc.type,
                    icon: FinDB.categories.suggestIcon ? FinDB.categories.suggestIcon(nc.name) : 'help',
                    color: colors[ci++ % colors.length]
                });
                c.cats.push(created);
            }
            // 3) lancamentos (somente inserts, uma unica persistencia)
            const items = plan.toAdd.map(r => {
                const target = imp.mapping[r.account] && imp.mapping[r.account] !== '__new__'
                    ? imp.mapping[r.account] : newAccountFor[r.account];
                const cat = r.category ? findCat(r.type, r.category) : null;
                return {
                    type: r.type, amount: r.amount, date: r.date, comment: r.comment, tags: r.tags,
                    categoryId: cat ? cat.id : null,
                    accountId: target && target.startsWith('a:') ? target.slice(2) : null,
                    creditCardId: target && target.startsWith('c:') ? target.slice(2) : null
                };
            });
            const res = await FinDB.tx.bulkImport(items);
            UI().closeSheet('sheet-import');
            if (UI().renderAll) UI().renderAll();
            fillAccountSelect();
            render();
            let msg = `${res.added} lançamento(s) importado(s).`;
            if (plan.dup) msg += ` ${plan.dup} já existiam.`;
            if (res.failed.length) msg += ` ${res.failed.length} com erro (ex.: receita em cartão).`;
            toast(msg);
            S.imp = null;
        } catch (e) {
            console.error(e);
            toast('Erro na importação: ' + (e.message || e));
        } finally {
            setBusy(false);
            btn.textContent = 'IMPORTAR';
            btn.disabled = false;
        }
    }

    // ============== Init / eventos ==============
    function defaultRange() {
        const y = new Date().getFullYear();
        return { from: `${y}-01-01`, to: `${y}-12-31` };
    }

    function init() {
        if (S.inited) return;
        S.inited = true;
        const r = defaultRange();
        S.from = r.from; S.to = r.to;
        $('#rep-from').value = S.from;
        $('#rep-to').value = S.to;
        const onFilter = () => { readFilters(); $('#rep-from').value = S.from; $('#rep-to').value = S.to; render(); };
        $('#rep-from').addEventListener('change', onFilter);
        $('#rep-to').addEventListener('change', onFilter);
        $('#rep-account').addEventListener('change', onFilter);
        $$('.rep-tab').forEach(b => b.addEventListener('click', () => { S.tab = b.dataset.repTab; render(); }));
        $$('.rep-gran-btn').forEach(b => b.addEventListener('click', () => { S.gran = b.dataset.repGran; render(); }));
        $('#btn-report-pdf').addEventListener('click', exportPdf);
        $('#btn-report-xlsx').addEventListener('click', exportXlsx);
        const file = $('#rep-import-file');
        $('#btn-import-xlsx').addEventListener('click', () => file.click());
        file.addEventListener('change', () => {
            const f = file.files && file.files[0];
            file.value = '';
            onImportFile(f);
        });
        $('#btn-import-confirm').addEventListener('click', confirmImport);
    }

    function onShow() {
        init();
        fillAccountSelect();
        render();
    }

    window.FinReports = { init, onShow, render };
})();
