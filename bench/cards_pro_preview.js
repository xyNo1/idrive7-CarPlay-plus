'use strict';
/**
 * bench/cards_pro_preview.js
 * Generates a realistic synthetic 1920x720 BGRA center-screen CarPlay AMAP frame
 * and runs the real tools/cockpit-fullview/files/dashboard_cards.js `renderCard()`
 * so http://127.0.0.1:8078/ previews the exact pixel output of AMAP/Baidu Cards Pro.
 */

const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const { Canvas } = require(path.join(ROOT_DIR, 'vendor', 'cauliflowermossgrape-idrive7-apps', 'kit', 'runtime', 'canvas'));
const { installStockBmwFonts } = require(path.join(ROOT_DIR, 'apps', 'id7_cockpit_plus', 'bmw_font'));
const cardsPro = require(path.join(ROOT_DIR, 'tools', 'cockpit-fullview', 'files', 'dashboard_cards'));

const FRAME_W = 1920;
const FRAME_H = 720;
let fontsReady = false;

function ensureFonts() {
    if (fontsReady) return;
    fontsReady = true;
    try { installStockBmwFonts(); } catch (e) { /* fallback to built-in kit fonts */ }
}

function fillRectBGRA(buf, x0, y0, w, h, r, g, b) {
    const x1 = Math.min(FRAME_W, x0 + w);
    const y1 = Math.min(FRAME_H, y0 + h);
    for (let y = Math.max(0, y0); y < y1; y++) {
        let off = (y * FRAME_W + Math.max(0, x0)) * 4;
        for (let x = Math.max(0, x0); x < x1; x++) {
            buf[off] = b;
            buf[off + 1] = g;
            buf[off + 2] = r;
            buf[off + 3] = 255;
            off += 4;
        }
    }
}

function blitCanvasToBGRA(cv, dst, dx, dy) {
    const src = cv.d;
    for (let y = 0; y < cv.h; y++) {
        const ty = dy + y;
        if (ty < 0 || ty >= FRAME_H) continue;
        for (let x = 0; x < cv.w; x++) {
            const tx = dx + x;
            if (tx < 0 || tx >= FRAME_W) continue;
            const si = (y * cv.w + x) * 4;
            const sa = src[si + 3];
            if (sa === 0) continue;
            const di = (ty * FRAME_W + tx) * 4;
            if (sa === 255) {
                dst[di] = src[si + 2];
                dst[di + 1] = src[si + 1];
                dst[di + 2] = src[si];
                dst[di + 3] = 255;
            } else {
                const a = sa / 255;
                dst[di] = Math.round(src[si + 2] * a + dst[di] * (1 - a));
                dst[di + 1] = Math.round(src[si + 1] * a + dst[di + 1] * (1 - a));
                dst[di + 2] = Math.round(src[si] * a + dst[di + 2] * (1 - a));
                dst[di + 3] = 255;
            }
        }
    }
}

function drawRightTurnArrow(cv, cx, cy, col) {
    // Vertical stem + right-turn horizontal arm + crisp arrowhead
    cv.fillRect(cx - 20, cy + 4, 12, 34, col);
    cv.fillRect(cx - 20, cy - 8, 36, 12, col);
    for (let i = 0; i < 16; i++) {
        cv.fillRect(cx + 12 + i, cy - 22 + i, 2, 40 - i * 2, col);
    }
}

function buildSyntheticCenterFrame(isDaylight) {
    ensureFonts();
    const frame = Buffer.alloc(FRAME_W * FRAME_H * 4);
    // 1. Center-screen map background (drives frameIsDaylight() inside dashboard_cards.js)
    if (isDaylight) {
        fillRectBGRA(frame, 0, 0, FRAME_W, FRAME_H, 236, 240, 246);
    } else {
        fillRectBGRA(frame, 0, 0, FRAME_W, FRAME_H, 18, 28, 42);
    }

    const cardBg = isDaylight ? [246, 248, 252, 255] : [16, 24, 38, 255];
    const ink = isDaylight ? [18, 28, 42, 255] : [248, 250, 252, 255];

    // 2. Main Turn Card (dashboardTurn: x=1326, y=40, w=576, h=148)
    const turnCv = new Canvas(576, 150);
    turnCv.clear(cardBg);
    drawRightTurnArrow(turnCv, 74, 48, ink);
    turnCv.text('350 米', 124, 60, 48, ink, { font: 'bold' });
    turnCv.text('进入 天府大道中段', 52, 114, 30, ink, { font: 'bold' });
    blitCanvasToBGRA(turnCv, frame, 1326, 40);

    // 3. Sub-Turn Card (subturn: x=1326, y=194, w=576, h=64) - AMAP green lane/next-turn bar
    const subCv = new Canvas(576, 64);
    subCv.clear([18, 128, 78, 255]);
    subCv.text('随后 左转  世纪城路', 288, 44, 30, [255, 255, 255, 255], { font: 'bold', align: 'center' });
    blitCanvasToBGRA(subCv, frame, 1326, 194);

    // 4. Bottom ETA Bar (dashboardEta: x=345, y=637, w=760, h=42)
    const etaCv = new Canvas(760, 42);
    etaCv.clear(cardBg);
    etaCv.text('18分钟   9.4公里   14:05到达', 380, 31, 28, ink, { font: 'bold', align: 'center' });
    blitCanvasToBGRA(etaCv, frame, 345, 637);

    return frame;
}

function renderPreviewLayers(opts) {
    const o = opts || {};
    const isDaylight = Boolean(o.isDaylight);
    const target = (o.target === 'map') ? 'map' : 'panel';
    const pos = o.pos === 'right' ? 'right' : 'top';
    const frame = buildSyntheticCenterFrame(isDaylight);

    const turnCard = isDaylight
        ? { name: 'turn', source: 'dashboard', x: 1326, y: 40, baseY: 40, width: 576, height: 150, rows: [[8, 80], [82, 132]], darkInk: true }
        : { name: 'turn', source: 'dashboard', x: 1326, y: 40, baseY: 40, width: 576, height: 150, rows: [[8, 80], [82, 132]] };
    const subCard = { name: 'subturn', source: 'dashboard', x: 1326, y: 194, width: 576, height: 64 };
    const etaCard = isDaylight
        ? { name: 'eta', source: 'dashboard', x: 345, y: 637, width: 760, height: 42, darkInk: true }
        : { name: 'eta', source: 'dashboard', x: 345, y: 637, width: 760, height: 42 };

    const defs = [
        { name: 'turn', card: turnCard, z: 22 },
        { name: 'subturn', card: subCard, z: 22 },
        { name: 'eta', card: etaCard, z: 21 },
    ];
    const out = [];
    for (let i = 0; i < defs.length; i++) {
        const d = defs[i];
        const style = cardsPro.appearance[d.name];
        const pixels = cardsPro.renderCard(frame, d.card, target);
        if (!pixels) continue;
        const rect = (target === 'panel' && pos !== 'right' && cardsPro.COCKPIT_PANEL_RECTS[d.name])
            ? cardsPro.COCKPIT_PANEL_RECTS[d.name]
            : style[target];
        out.push({
            key: 'cards_pro:' + d.name,
            connId: 0,
            ref: 900 + i,
            target,
            klass: 'overlay',
            kind: 'image',
            z: d.z,
            x: rect.x,
            y: rect.y,
            w: rect.w,
            h: rect.h,
            iw: style.width,
            ih: style.height,
            visible: true,
            contend: false,
            pixels,
            initialized: true,
        });
    }
    return out;
}

module.exports = { renderPreviewLayers };
