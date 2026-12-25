#!/usr/bin/env node
/**
 * Applies deterministic FullView (1632x720) & Cockpit+ ecosystem patches to pinned
 * upstream open-source trees (`robertnisipeanu/idrive-apps` & `robertnisipeanu/mgu-store`)
 * during cloud CI/Release builds so the repository stays compact (<100 files) while
 * compiling authentic GPL-3.0 / MPL-2.0 native MGU binaries.
 *
 * Usage:
 *   node native/fullview-patch.js --idrive-apps <dir> [--mgu-store <dir>]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const UPSTREAM_PINS = {
  idriveAppsRepo: 'robertnisipeanu/idrive-apps',
  idriveAppsCommit: '4709af7d2d6bd7dfa6f348548f699338619dfc25',
  mguStoreRepo: 'robertnisipeanu/mgu-store',
  mguStoreCommit: '37702a880f1ed5fd346f4c944127fb276920be9c',
  clusterRenderVersion: '2.9.19',
  wazeOnClusterVersion: '2.9.11',
  robertnWazeAppVersion: '0.7.5',
  mguRenderVersion: '0.6.26'
};

function replaceExactOrThrow(text, target, replacement, label) {
  if (text.indexOf(target) === -1) {
    throw new Error('fullview-patch: expected snippet not found in ' + label);
  }
  return text.split(target).join(replacement);
}

function setIniLine(text, key, newValue) {
  const re = new RegExp('^(' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*=).*$', 'm');
  if (!re.test(text)) {
    throw new Error('fullview-patch: INI key not found: ' + key);
  }
  return text.replace(re, '$1 ' + newValue);
}

function patchMapGeometry(crDir) {
  const hPath = path.join(crDir, 'kit', 'map_geometry.h');
  const cppPath = path.join(crDir, 'kit', 'map_geometry.cpp');

  let hText = fs.readFileSync(hPath, 'utf8');
  if (hText.indexOf('kMaxMapTexWidth') === -1) {
    hText = replaceExactOrThrow(
      hText,
      'constexpr uint32_t kMapAreaHeight = 480;',
      'constexpr uint32_t kMapAreaHeight = 480;\nconstexpr uint32_t kMaxMapTexWidth = 1632;\nconstexpr uint32_t kMaxMapTexHeight = 720;',
      'kit/map_geometry.h'
    );
    fs.writeFileSync(hPath, hText, 'utf8');
  }

  let cppText = fs.readFileSync(cppPath, 'utf8');
  if (cppText.indexOf('kMaxMapTexWidth') === -1) {
    cppText = replaceExactOrThrow(
      cppText,
      'if (tex_w > kMapAreaWidth || tex_h > kMapAreaHeight)\n        return "texture larger than the 1088x480 map area";',
      'if (tex_w > kMaxMapTexWidth || tex_h > kMaxMapTexHeight)\n        return "texture larger than 1632x720";',
      'kit/map_geometry.cpp'
    );
    fs.writeFileSync(cppPath, cppText, 'utf8');
  }
}

const MASK_VIDEO_SHADERS_CPP = [
  'const char *const kMaskAtlasFragmentShader = R"(#version 100',
  'precision highp float;',
  'uniform sampler2D u_image;',
  'uniform vec2 u_size;',
  'uniform float u_opacity;',
  'uniform vec4 u_mask;',
  'uniform vec2 u_mask_sz;',
  'varying vec2 v_uv;',
  'float smin_m(float a, float b, float k) {',
  '    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);',
  '    return mix(b, a, h) - k * h * (1.0 - h);',
  '}',
  'void main() {',
  '    float ma = 1.0;',
  '    if (u_mask.x > 0.5) {',
  '        float wx = u_mask.z + v_uv.x * u_mask_sz.x;',
  '        float wy = u_mask.w + v_uv.y * u_mask_sz.y;',
  '        float ax = abs(wx - 960.0);',
  '        float fPx = clamp(u_mask.y, 0.0, 160.0);',
  '        if (u_mask.x < 1.5) {',
  '            if (ax > 836.0 || wy < 48.0 || wy > 636.0) discard;',
  '            float fEdge = fPx < 0.5 ? 2.0 : clamp(fPx * 1.15, 28.0, 180.0);',
  '            float fSide = fEdge * 1.2;',
  '            if ((ax < 560.0 - fSide && wy > 116.0 + fEdge && wy < 606.0 - fEdge) || (ax < 710.0 - fSide && wy > 210.0 + fEdge && wy < 510.0 - fEdge)) {',
  '                ma = 1.0;',
  '            } else {',
  '                float halfW;',
  '                float dHalf;',
  '                if (wy <= 335.0) {',
  '                    float u = clamp((335.0 - wy) * (1.0 / 225.0), 0.0, 1.4);',
  '                    float den = 0.39 + 0.61 * u;',
  '                    halfW = 834.0 - 208.0 * u * u / den;',
  '                    dHalf = (208.0 * u * (0.78 + 0.61 * u) / (den * den)) * (1.0 / 225.0);',
  '                } else {',
  '                    float v = clamp((wy - 335.0) * (1.0 / 270.0), 0.0, 1.4);',
  '                    float den = 0.33 + 0.67 * v;',
  '                    halfW = 834.0 - 134.0 * v * v / den;',
  '                    dHalf = (-134.0 * v * (0.66 + 0.67 * v) / (den * den)) * (1.0 / 270.0);',
  '                }',
  '                float sdSide = (ax - halfW) * inversesqrt(1.0 + dHalf * dHalf);',
  '                float tTop = clamp(ax * (1.0 / 620.0), 0.0, 1.0);',
  '                float topY = 50.0 + 64.0 * tTop * tTop;',
  '                float sdTop = topY - wy;',
  '                float tBot = clamp(ax * (1.0 / 680.0), 0.0, 1.0);',
  '                float botY = 634.0 - 12.0 * tBot * tBot;',
  '                float sdBot = wy - botY;',
  '                float sd = -smin_m(-sdSide, -sdTop, 20.0);',
  '                sd = -smin_m(-sd, -sdBot, 22.0);',
  '                float ma0 = 1.0 - smoothstep(-fEdge, 0.0, sd);',
  '                ma = fPx < 0.5 ? ma0 : (ma0 * (0.40 + 0.60 * ma0));',
  '            }',
  '        } else {',
  '            if (ax > 562.0 || wy < 110.0 || wy > 610.0) discard;',
  '            float dy = (wy - 360.0) / 248.0;',
  '            float sdTop = 112.0 - wy;',
  '            float sdBot = wy - 608.0;',
  '            float fC = clamp(fPx * 0.85, 24.0, 88.0);',
  '            float aDy = sqrt(dy * dy + 0.025);',
  '            float halfW = 560.0 - 220.0 * aDy;',
  '            float dHalf = (-220.0 * (dy / aDy)) / 248.0;',
  '            float sdSide = (ax - halfW) / sqrt(1.0 + dHalf * dHalf);',
  '            float sd = -smin_m(-sdSide, -sdTop, 30.0);',
  '            sd = -smin_m(-sd, -sdBot, 30.0);',
  '            ma = 1.0 - smoothstep(-fC, 0.0, sd);',
  '        }',
  '        if (ma <= 0.002) discard;',
  '    }',
  '    vec2 l = v_uv * u_size;',
  '    float th = u_size.y * 1.5;',
  '    vec2 c = clamp(vec2(l.x * 0.5 + 0.25, l.y * 0.5), vec2(0.5), u_size * 0.5 - 0.5);',
  '    float y = texture2D(u_image, vec2(v_uv.x, clamp(l.y, 0.5, u_size.y - 0.5) / th)).r;',
  '    float u = texture2D(u_image, vec2(c.x / u_size.x, (u_size.y + c.y) / th)).r - 128.0 / 255.0;',
  '    float v = texture2D(u_image, vec2((u_size.x * 0.5 + c.x) / u_size.x, (u_size.y + c.y) / th)).r - 128.0 / 255.0;',
  '    vec3 rgb = vec3(y + 1.402 * v, y - 0.344136 * u - 0.714136 * v, y + 1.772 * u);',
  '    gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), u_opacity * ma);',
  '})";',
  '',
  'std::string mask_block_shader(bool indexed)',
  '{',
  '    return std::string(R"(#version 100',
  'precision highp float;',
  'uniform sampler2D u_image;',
  'uniform vec2 u_size;',
  'uniform float u_opacity;',
  'uniform vec4 u_mask;',
  'uniform vec2 u_mask_sz;',
  'varying vec2 v_uv;',
  'float byte_of(float s) { return floor(s * 255.0 + 0.5); }',
  'float smin_m(float a, float b, float k) {',
  '    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);',
  '    return mix(b, a, h) - k * h * (1.0 - h);',
  '}',
  'vec3 rgb565(float lo, float hi) {',
  '    float r = floor(hi * 0.125);',
  '    float g_hi = hi - r * 8.0;',
  '    float g_lo = floor(lo * 0.03125);',
  '    float b = lo - g_lo * 32.0;',
  '    float g = g_hi * 8.0 + g_lo;',
  '    return vec3(r * (1.0 / 31.0), g * (1.0 / 63.0), b * (1.0 / 31.0));',
  '}',
  ')") + (indexed ? crk::kMapLookup : "vec2 map_block(vec2 b) { return b; }") + R"(',
  'void main() {',
  '    float ma = 1.0;',
  '    if (u_mask.x > 0.5) {',
  '        float wx = u_mask.z + v_uv.x * u_mask_sz.x;',
  '        float wy = u_mask.w + v_uv.y * u_mask_sz.y;',
  '        float ax = abs(wx - 960.0);',
  '        float fPx = clamp(u_mask.y, 0.0, 160.0);',
  '        if (u_mask.x < 1.5) {',
  '            if (ax > 836.0 || wy < 48.0 || wy > 636.0) discard;',
  '            float fEdge = fPx < 0.5 ? 2.0 : clamp(fPx * 1.15, 28.0, 180.0);',
  '            float fSide = fEdge * 1.2;',
  '            if ((ax < 560.0 - fSide && wy > 116.0 + fEdge && wy < 606.0 - fEdge) || (ax < 710.0 - fSide && wy > 210.0 + fEdge && wy < 510.0 - fEdge)) {',
  '                ma = 1.0;',
  '            } else {',
  '                float halfW;',
  '                float dHalf;',
  '                if (wy <= 335.0) {',
  '                    float u = clamp((335.0 - wy) * (1.0 / 225.0), 0.0, 1.4);',
  '                    float den = 0.39 + 0.61 * u;',
  '                    halfW = 834.0 - 208.0 * u * u / den;',
  '                    dHalf = (208.0 * u * (0.78 + 0.61 * u) / (den * den)) * (1.0 / 225.0);',
  '                } else {',
  '                    float v = clamp((wy - 335.0) * (1.0 / 270.0), 0.0, 1.4);',
  '                    float den = 0.33 + 0.67 * v;',
  '                    halfW = 834.0 - 134.0 * v * v / den;',
  '                    dHalf = (-134.0 * v * (0.66 + 0.67 * v) / (den * den)) * (1.0 / 270.0);',
  '                }',
  '                float sdSide = (ax - halfW) * inversesqrt(1.0 + dHalf * dHalf);',
  '                float tTop = clamp(ax * (1.0 / 620.0), 0.0, 1.0);',
  '                float topY = 50.0 + 64.0 * tTop * tTop;',
  '                float sdTop = topY - wy;',
  '                float tBot = clamp(ax * (1.0 / 680.0), 0.0, 1.0);',
  '                float botY = 634.0 - 12.0 * tBot * tBot;',
  '                float sdBot = wy - botY;',
  '                float sd = -smin_m(-sdSide, -sdTop, 20.0);',
  '                sd = -smin_m(-sd, -sdBot, 22.0);',
  '                float ma0 = 1.0 - smoothstep(-fEdge, 0.0, sd);',
  '                ma = fPx < 0.5 ? ma0 : (ma0 * (0.40 + 0.60 * ma0));',
  '            }',
  '        } else {',
  '            if (ax > 562.0 || wy < 110.0 || wy > 610.0) discard;',
  '            float dy = (wy - 360.0) / 248.0;',
  '            float sdTop = 112.0 - wy;',
  '            float sdBot = wy - 608.0;',
  '            float fC = clamp(fPx * 0.85, 24.0, 88.0);',
  '            float aDy = sqrt(dy * dy + 0.025);',
  '            float halfW = 560.0 - 220.0 * aDy;',
  '            float dHalf = (-220.0 * (dy / aDy)) / 248.0;',
  '            float sdSide = (ax - halfW) / sqrt(1.0 + dHalf * dHalf);',
  '            float sd = -smin_m(-sdSide, -sdTop, 30.0);',
  '            sd = -smin_m(-sd, -sdBot, 30.0);',
  '            ma = 1.0 - smoothstep(-fC, 0.0, sd);',
  '        }',
  '        if (ma <= 0.002) discard;',
  '    }',
  '    vec2 p = clamp(floor(v_uv * u_size), vec2(0.0), u_size - 1.0);',
  '    vec2 blk = floor(p * 0.25);',
  '    vec2 q = p - blk * 4.0;',
  '    vec2 mb = map_block(blk);',
  '    vec2 inv_tex = vec2(2.0, 4.0) / u_size;',
  '    float ty = (mb.y + 0.5) * inv_tex.y;',
  '    vec4 e = texture2D(u_image, vec2((mb.x * 2.0 + 0.5) * inv_tex.x, ty));',
  '    vec4 s = texture2D(u_image, vec2((mb.x * 2.0 + 1.5) * inv_tex.x, ty));',
  '    vec3 c0 = rgb565(byte_of(e.r), byte_of(e.g));',
  '    vec3 c1 = rgb565(byte_of(e.b), byte_of(e.a));',
  '    float row = byte_of(q.y < 1.0 ? s.r : q.y < 2.0 ? s.g : q.y < 3.0 ? s.b : s.a);',
  '    float mul = q.x < 1.0 ? 1.0 : q.x < 2.0 ? 0.25 : q.x < 3.0 ? 0.0625 : 0.015625;',
  '    float shifted = floor(row * mul);',
  '    float sel = shifted - floor(shifted * 0.25) * 4.0;',
  '    float w = sel < 0.5 ? 0.0 : sel < 1.5 ? 1.0 : sel < 2.5 ? (1.0 / 3.0) : (2.0 / 3.0);',
  '    vec3 c = mix(c0, c1, w);',
  '    gl_FragColor = vec4(c, u_opacity * ma);',
  '})";',
  '}',
  ''
].join('\n');

function patchHostVideoMask(crDir) {
  // Keep kit/yuv_atlas.cpp and kit/block_pack.cpp 100% untouched so upstream TraceGpu
  // golden shader/call hashes match byte-for-byte; lazily compile dedicated mask shaders
  // only when a host requests mask_mode > 0 (matching Compositor::edge_effects()).

  // 1. src/video_layer.h: mask_mode & mask_feather + dedicated mask shaders + set_mask()
  const vlHPath = path.join(crDir, 'src', 'video_layer.h');
  let vlH = fs.readFileSync(vlHPath, 'utf8');
  if (vlH.indexOf('kMaskAtlasFragmentShader') === -1) {
    vlH = replaceExactOrThrow(
      vlH,
      [
        'struct VideoEdge {',
        '    uint32_t top = 0, bottom = 0, fade = 0, dim = 0, blur = 0;',
        '    bool on() const { return top || bottom; }',
        '    bool operator==(const VideoEdge &o) const',
        '    {',
        '        return top == o.top && bottom == o.bottom && fade == o.fade && dim == o.dim && blur == o.blur;',
        '    }',
        '    bool operator!=(const VideoEdge &o) const { return !(*this == o); }',
        '};'
      ].join('\n'),
      [
        'struct VideoEdge {',
        '    uint32_t top = 0, bottom = 0, fade = 0, dim = 0, blur = 0, mask_mode = 0, mask_feather = 52;',
        '    bool on() const { return top || bottom; }',
        '    bool has_mask() const { return mask_mode > 0; }',
        '    bool any() const { return on() || has_mask(); }',
        '    bool operator==(const VideoEdge &o) const',
        '    {',
        '        return top == o.top && bottom == o.bottom && fade == o.fade && dim == o.dim && blur == o.blur &&',
        '               mask_mode == o.mask_mode && mask_feather == o.mask_feather;',
        '    }',
        '    bool operator!=(const VideoEdge &o) const { return !(*this == o); }',
        '};'
      ].join('\n'),
      'src/video_layer.h VideoEdge'
    );
    vlH = replaceExactOrThrow(
      vlH,
      'extern const char *const kEdgeAtlasFragmentShader;\nstd::string edge_block_shader(bool indexed);',
      'extern const char *const kEdgeAtlasFragmentShader;\nstd::string edge_block_shader(bool indexed);\nextern const char *const kMaskAtlasFragmentShader;\nstd::string mask_block_shader(bool indexed);',
      'src/video_layer.h mask shader decls'
    );
    vlH = replaceExactOrThrow(
      vlH,
      'bool set_edge(const VideoEdge &e, int atlas_effect, int block_effect);',
      'bool set_edge(const VideoEdge &e, int atlas_effect, int block_effect, int mask_atlas = 0, int mask_block = 0);',
      'src/video_layer.h set_edge decl'
    );
    vlH = replaceExactOrThrow(
      vlH,
      '    void make_edge_quads();\n    void drop_edge_quads();',
      '    void make_edge_quads();\n    void drop_edge_quads();\n    int mask_fx_[2] = {0, 0};\n    bool masked_quads_ = false;\n    void set_mask();',
      'src/video_layer.h set_mask'
    );
    fs.writeFileSync(vlHPath, vlH, 'utf8');
  }

  // 2. src/video_layer.cpp: define mask shaders, swap quads lazily on mask_mode > 0, skip occlude() when masked
  const vlCppPath = path.join(crDir, 'src', 'video_layer.cpp');
  let vlCpp = fs.readFileSync(vlCppPath, 'utf8');
  if (vlCpp.indexOf('kMaskAtlasFragmentShader') === -1) {
    vlCpp = replaceExactOrThrow(
      vlCpp,
      'VideoLayer::VideoLayer(uint32_t id, int target, uint64_t seq, crk::UploadPacer &pacer, int atlas_effect,',
      MASK_VIDEO_SHADERS_CPP + '\nVideoLayer::VideoLayer(uint32_t id, int target, uint64_t seq, crk::UploadPacer &pacer, int atlas_effect,',
      'src/video_layer.cpp mask shaders'
    );
    vlCpp = replaceExactOrThrow(
      vlCpp,
      'if (g_ && s.drawn && opaque_ && s.opacity * s.fade >= 1.0f && !s.turned)',
      'if (g_ && s.drawn && opaque_ && s.opacity * s.fade >= 1.0f && !s.turned && !edge_.has_mask())',
      'src/video_layer.cpp occlude'
    );
    vlCpp = replaceExactOrThrow(
      vlCpp,
      [
        'bool VideoLayer::make_atlas_quads(Graph *g)',
        '{',
        '    const float size[2] = {(float)p_.w, (float)p_.h}, zero = 0.0f;',
        '    atlas_quad_ = g->quad(atlas_effect_, drawn_params().rect);',
        '    return atlas_quad_ && g->turn(atlas_quad_, drawn_params().turn()) && g->texture(atlas_quad_, "u_image", atlas_buf_) &&',
        '           g->uniform(atlas_quad_, "u_size", size, 2) && g->uniform(atlas_quad_, "u_opacity", &zero, 1) &&',
        '           g->show(atlas_quad_, false) && g->order(atlas_quad_, order_);',
        '}',
        '',
        'bool VideoLayer::make_block_quads(Graph *g)',
        '{',
        '    const float size[2] = {(float)p_.w, (float)p_.h}, zero = 0.0f;',
        '    block_quad_ = g->quad(block_effect_, drawn_params().rect);',
        '    return block_quad_ && g->turn(block_quad_, drawn_params().turn()) && g->texture(block_quad_, "u_image", block_buf_[0]) &&',
        '           (!dictionary_ || g->uniform(block_quad_, "u_indexed", &zero, 1)) &&',
        '           g->uniform(block_quad_, "u_size", size, 2) && g->uniform(block_quad_, "u_opacity", &zero, 1) &&',
        '           g->show(block_quad_, false) && g->order(block_quad_, order_ + 1);',
        '}',
        '',
        'void VideoLayer::drop_quads()',
        '{',
        '    if (atlas_quad_) g_->drop_quad(atlas_quad_);',
        '    if (block_quad_) g_->drop_quad(block_quad_);',
        '    drop_edge_quads();',
        '}',
        '',
        'bool VideoLayer::set_edge(const VideoEdge &e, int atlas_effect, int block_effect)',
        '{',
        '    if (e == edge_ && (!e.on() || (atlas_effect == edge_fx_[0] && block_effect == edge_fx_[1])))',
        '        return false;',
        '    edge_ = e;',
        '    edge_fx_[0] = atlas_effect;',
        '    edge_fx_[1] = block_effect;',
        '    if (g_) {',
        '        drop_edge_quads();',
        '        make_edge_quads();',
        '    }',
        '    return true;',
        '}'
      ].join('\n'),
      [
        'bool VideoLayer::make_atlas_quads(Graph *g)',
        '{',
        '    const Rect r = drawn_params().rect;',
        '    const float size[2] = {(float)p_.w, (float)p_.h}, zero = 0.0f;',
        '    const bool masked = edge_.has_mask() && mask_fx_[0] && (!p_.pan_blocks || mask_fx_[1]);',
        '    atlas_quad_ = g->quad(masked ? mask_fx_[0] : atlas_effect_, r);',
        '    bool ok = atlas_quad_ && g->turn(atlas_quad_, drawn_params().turn()) && g->texture(atlas_quad_, "u_image", atlas_buf_) &&',
        '              g->uniform(atlas_quad_, "u_size", size, 2) && g->uniform(atlas_quad_, "u_opacity", &zero, 1) &&',
        '              g->show(atlas_quad_, false) && g->order(atlas_quad_, order_);',
        '    if (ok && masked) {',
        '        const float mask[4] = {(float)edge_.mask_mode, (float)edge_.mask_feather, (float)r.x, (float)r.y};',
        '        const float mask_sz[2] = {(float)r.w, (float)r.h};',
        '        ok = g->uniform(atlas_quad_, "u_mask", mask, 4) && g->uniform(atlas_quad_, "u_mask_sz", mask_sz, 2);',
        '    }',
        '    masked_quads_ = ok && masked;',
        '    return ok;',
        '}',
        '',
        'bool VideoLayer::make_block_quads(Graph *g)',
        '{',
        '    const Rect r = drawn_params().rect;',
        '    const float size[2] = {(float)p_.w, (float)p_.h}, zero = 0.0f;',
        '    const bool masked = edge_.has_mask() && mask_fx_[1] && (p_.always_packed || mask_fx_[0]);',
        '    block_quad_ = g->quad(masked ? mask_fx_[1] : block_effect_, r);',
        '    bool ok = block_quad_ && g->turn(block_quad_, drawn_params().turn()) && g->texture(block_quad_, "u_image", block_buf_[0]) &&',
        '              (!dictionary_ || g->uniform(block_quad_, "u_indexed", &zero, 1)) &&',
        '              g->uniform(block_quad_, "u_size", size, 2) && g->uniform(block_quad_, "u_opacity", &zero, 1) &&',
        '              g->show(block_quad_, false) && g->order(block_quad_, order_ + 1);',
        '    if (ok && masked) {',
        '        const float mask[4] = {(float)edge_.mask_mode, (float)edge_.mask_feather, (float)r.x, (float)r.y};',
        '        const float mask_sz[2] = {(float)r.w, (float)r.h};',
        '        ok = g->uniform(block_quad_, "u_mask", mask, 4) && g->uniform(block_quad_, "u_mask_sz", mask_sz, 2);',
        '    }',
        '    if (p_.always_packed) masked_quads_ = ok && masked;',
        '    return ok;',
        '}',
        '',
        'void VideoLayer::set_mask()',
        '{',
        '    if (!g_ || (!atlas_quad_ && !block_quad_) || !masked_quads_)',
        '        return;',
        '    const Rect r = drawn_params().rect;',
        '    const float mask[4] = {(float)edge_.mask_mode, (float)edge_.mask_feather, (float)r.x, (float)r.y};',
        '    const float mask_sz[2] = {(float)r.w, (float)r.h};',
        '    if (atlas_quad_) {',
        '        g_->uniform(atlas_quad_, "u_mask", mask, 4);',
        '        g_->uniform(atlas_quad_, "u_mask_sz", mask_sz, 2);',
        '    }',
        '    if (block_quad_) {',
        '        g_->uniform(block_quad_, "u_mask", mask, 4);',
        '        g_->uniform(block_quad_, "u_mask_sz", mask_sz, 2);',
        '    }',
        '}',
        '',
        'void VideoLayer::drop_quads()',
        '{',
        '    if (atlas_quad_) g_->drop_quad(atlas_quad_);',
        '    if (block_quad_) g_->drop_quad(block_quad_);',
        '    drop_edge_quads();',
        '}',
        '',
        'bool VideoLayer::set_edge(const VideoEdge &e, int atlas_effect, int block_effect, int mask_atlas, int mask_block)',
        '{',
        '    if (e == edge_ && (!e.on() || (atlas_effect == edge_fx_[0] && block_effect == edge_fx_[1])) &&',
        '        (!e.has_mask() || (mask_atlas == mask_fx_[0] && mask_block == mask_fx_[1])))',
        '        return false;',
        '    edge_ = e;',
        '    edge_fx_[0] = atlas_effect;',
        '    edge_fx_[1] = block_effect;',
        '    mask_fx_[0] = mask_atlas;',
        '    mask_fx_[1] = mask_block;',
        '    if (g_) {',
        '        const bool want_mask = edge_.has_mask() && (p_.always_packed ? (mask_fx_[1] != 0) : (mask_fx_[0] != 0 && (!p_.pan_blocks || mask_fx_[1] != 0)));',
        '        if (want_mask != masked_quads_ && (atlas_quad_ || block_quad_)) {',
        '            if (atlas_quad_) {',
        '                g_->drop_quad(atlas_quad_);',
        '                atlas_quad_ = 0;',
        '            }',
        '            if (block_quad_) {',
        '                g_->drop_quad(block_quad_);',
        '                block_quad_ = 0;',
        '            }',
        '            if (!p_.always_packed && atlas_buf_) {',
        '                make_atlas_quads(g_);',
        '            }',
        '            if (p_.pan_blocks && block_buf_[0]) {',
        '                make_block_quads(g_);',
        '                if (block_quad_ && block_bank_)',
        '                    g_->texture(block_quad_, "u_image", block_buf_[block_bank_]);',
        '                if (block_quad_ && dictionary_) {',
        '                    const float indexed = map_.indexed(block_bank_) ? 1.f : 0.f;',
        '                    g_->uniform(block_quad_, "u_indexed", &indexed, 1);',
        '                }',
        '            }',
        '            show_quads(blocks_shown_);',
        '            set_opacity();',
        '        } else if (masked_quads_) {',
        '            set_mask();',
        '        }',
        '        drop_edge_quads();',
        '        make_edge_quads();',
        '    }',
        '    return true;',
        '}'
      ].join('\n'),
      'src/video_layer.cpp quads/set_edge'
    );
    vlCpp = replaceExactOrThrow(
      vlCpp,
      '    blocks_shown_ = parked_ = false;',
      '    blocks_shown_ = parked_ = masked_quads_ = false;',
      'src/video_layer.cpp detach'
    );
    vlCpp = replaceExactOrThrow(
      vlCpp,
      '    if (edge_.on() && drawn_params().rect != edge_at_) {   /* the edge\'s quads and blur follow the rect */\n        drop_edge_quads();\n        make_edge_quads();\n    }\n    set_opacity();',
      '    if (edge_.on() && drawn_params().rect != edge_at_) {   /* the edge\'s quads and blur follow the rect */\n        drop_edge_quads();\n        make_edge_quads();\n    }\n    set_mask();\n    set_opacity();',
      'src/video_layer.cpp place'
    );
    fs.writeFileSync(vlCppPath, vlCpp, 'utf8');
  }

  // 3. src/compositor.h: lazy mask_fx_[3] & mask_effects() declaration
  const compHPath = path.join(crDir, 'src', 'compositor.h');
  let compH = fs.readFileSync(compHPath, 'utf8');
  if (compH.indexOf('mask_effects()') === -1) {
    compH = replaceExactOrThrow(
      compH,
      '    int edge_fx_[3] = {};   /* atlas, direct blocks, indexed blocks */\n    bool edge_tried_ = false;\n    bool edge_effects();',
      '    int edge_fx_[3] = {};   /* atlas, direct blocks, indexed blocks */\n    bool edge_tried_ = false;\n    bool edge_effects();\n    int mask_fx_[3] = {};\n    bool mask_tried_ = false;\n    bool mask_effects();',
      'src/compositor.h mask_effects'
    );
    fs.writeFileSync(compHPath, compH, 'utf8');
  }

  // 4. src/compositor.cpp: lazy mask_effects() compile/drop & propagate mask_mode/mask_feather
  const compPath = path.join(crDir, 'src', 'compositor.cpp');
  let comp = fs.readFileSync(compPath, 'utf8');
  if (comp.indexOf('Compositor::mask_effects()') === -1) {
    comp = replaceExactOrThrow(
      comp,
      '    for (int fx : edge_fx_)\n        if (fx) gpu_->drop_effect(fx);',
      '    for (int fx : edge_fx_)\n        if (fx) gpu_->drop_effect(fx);\n    for (int fx : mask_fx_)\n        if (fx) gpu_->drop_effect(fx);',
      'src/compositor.cpp dtor'
    );
    comp = replaceExactOrThrow(
      comp,
      '    return edge_fx_[0] != 0;\n}',
      [
        '    return edge_fx_[0] != 0;',
        '}',
        '',
        'bool Compositor::mask_effects()',
        '{',
        '    if (!mask_tried_) {',
        '        mask_tried_ = true;',
        '        std::string why;',
        '        if (!(mask_fx_[0] = gpu_->effect(kQuadVertexShader, kMaskAtlasFragmentShader, &why)))',
        '            log_warn("compositor: no mask for hosts: %s", why.c_str());',
        '        else if (!(mask_fx_[1] = gpu_->effect(kQuadVertexShader, mask_block_shader(false).c_str(), &why)))',
        '            log_warn("compositor: no mask for hosts\' packed videos: %s", why.c_str());',
        '        else if (!(mask_fx_[2] = gpu_->effect(kQuadVertexShader, mask_block_shader(true).c_str(), &why)))',
        '            log_warn("compositor: no mask for hosts\' indexed videos: %s", why.c_str());',
        '    }',
        '    return mask_fx_[0] != 0 && mask_fx_[1] != 0;',
        '}'
      ].join('\n'),
      'src/compositor.cpp mask_effects'
    );
    comp = replaceExactOrThrow(
      comp,
      [
        '                if (ed.on() && !edge_effects())',
        '                    ed = VideoEdge();',
        '                auto *video = static_cast<VideoLayer *>(e.layer.get());',
        '                if (video->set_edge(ed, edge_fx_[0], edge_fx_[video->dictionary() ? 2 : 1])) {'
      ].join('\n'),
      [
        '                if (ed.on() && !edge_effects())',
        '                    ed.top = ed.bottom = ed.fade = ed.dim = ed.blur = 0;',
        '                auto *video = static_cast<VideoLayer *>(e.layer.get());',
        '                if (ed.has_mask() && (!mask_effects() || (video->dictionary() && !mask_fx_[2])))',
        '                    ed.mask_mode = 0;',
        '                if (video->set_edge(ed, edge_fx_[0], edge_fx_[video->dictionary() ? 2 : 1], mask_fx_[0], mask_fx_[video->dictionary() ? 2 : 1])) {'
      ].join('\n'),
      'src/compositor.cpp arrange'
    );
    comp = replaceExactOrThrow(
      comp,
      'if (!h.shown || !h.edge.on() || x0 < h.rect.x',
      'if (!h.shown || !h.edge.any() || x0 < h.rect.x',
      'src/compositor.cpp scene host'
    );
    comp = replaceExactOrThrow(
      comp,
      'return lh && lh->host.edge.on() ? clamped(lh->host.edge) : VideoEdge();',
      'return lh && lh->host.edge.any() ? clamped(lh->host.edge) : VideoEdge();',
      'src/compositor.cpp layer host'
    );
    fs.writeFileSync(compPath, comp, 'utf8');
  }

  // 5. src/server.cpp: advertise host_mask=1 & parse mask_mode / mask_feather in op_host()
  const srvPath = path.join(crDir, 'src', 'server.cpp');
  let srv = fs.readFileSync(srvPath, 'utf8');
  if (srv.indexOf('"host_mask"') === -1) {
    srv = replaceExactOrThrow(
      srv,
      '{"host_edge", "1"},',
      '{"host_edge", "1"},\n                                 {"host_mask", "1"},',
      'src/server.cpp hello'
    );
    srv = replaceExactOrThrow(
      srv,
      [
        '    static const char *const edge_keys[] = {"edge_top", "edge_bottom", "edge_fade", "edge_dim", "edge_blur"};',
        '    static const double edge_max[] = {720, 720, 360, 4096, 32};',
        '    double ev[5] = {0, 0, 0, 0, 0};',
        '    for (size_t i = 0; i < 5; i++)'
      ].join('\n'),
      [
        '    static const char *const edge_keys[] = {"edge_top", "edge_bottom", "edge_fade", "edge_dim", "edge_blur", "mask_mode", "mask_feather"};',
        '    static const double edge_max[] = {720, 720, 360, 4096, 32, 3, 160};',
        '    double ev[7] = {0, 0, 0, 0, 0, 0, 52};',
        '    for (size_t i = 0; i < 7; i++)'
      ].join('\n'),
      'src/server.cpp edge_keys'
    );
    srv = replaceExactOrThrow(
      srv,
      '    h.edge.dim = (uint32_t)ev[3];\n    h.edge.blur = (uint32_t)ev[4];',
      '    h.edge.dim = (uint32_t)ev[3];\n    h.edge.blur = (uint32_t)ev[4];\n    h.edge.mask_mode = (uint32_t)ev[5];\n    h.edge.mask_feather = (uint32_t)ev[6];',
      'src/server.cpp host edge assign'
    );
    fs.writeFileSync(srvPath, srv, 'utf8');
  }

  // 6. Optional boot-time instant FullView host (active only when /var/opt/cluster-render/boot-fullview.conf exists)
  // Releases immediately as soon as a real client (id7_cockpit_plus) sends host/unhost on map.
  const srvHPath = path.join(crDir, 'src', 'server.h');
  if (fs.existsSync(srvHPath)) {
    let srvH = fs.readFileSync(srvHPath, 'utf8');
    if (srvH.indexOf('boot_host_active_') === -1 && srvH.indexOf('void op_unhost(Client &c, uint32_t ref, const cr::Json &j);') !== -1) {
      srvH = replaceExactOrThrow(
        srvH,
        '    void op_unhost(Client &c, uint32_t ref, const cr::Json &j);',
        '    void op_unhost(Client &c, uint32_t ref, const cr::Json &j);\n    bool boot_host_active_ = false;\n    void init_boot_fullview();\n    void release_boot_fullview();',
        'src/server.h boot fullview'
      );
      fs.writeFileSync(srvHPath, srvH, 'utf8');
    }
  }
  if (srv.indexOf('kBootFullviewOwner') === -1 && srv.indexOf('Server::Server(Compositor *comp, SlotManager *slots, const std::string &backend)') !== -1) {
    const bootHelpers = [
      'static const uint64_t kBootFullviewOwner = 0xFFFFFFFFFFFFFFFEULL;',
      '',
      'void Server::init_boot_fullview()',
      '{',
      '    FILE *fp = std::fopen("/var/opt/cluster-render/boot-fullview.conf", "r");',
      '    if (!fp) return;',
      '    int feather = 52;',
      '    if (std::fscanf(fp, "%d", &feather) != 1) feather = 52;',
      '    std::fclose(fp);',
      '    if (feather < 0) feather = 0;',
      '    if (feather > 160) feather = 160;',
      '    const int panel = slots_->index("panel");',
      '    const int map = slots_->index("map");',
      '    if (panel < 0 || map < 0) return;',
      '    const TargetSpec &ms = slots_->targets()[map];',
      '    LayerParams lp;',
      '    lp.rect = Rect{960, 360, 1, 1};',
      '    lp.z = 1;',
      '    lp.visible = true;',
      '    lp.contend = false;',
      '    std::string err;',
      '    const uint32_t id = comp_->add_image(kBootFullviewOwner, panel, lp, 1, 1, 0, Sampling::Nearest, 0, &err);',
      '    if (!id) return;',
      '    Layer *l = comp_->layer(kBootFullviewOwner, id);',
      '    if (l && std::strcmp(l->kind(), "image") == 0) {',
      '        static const uint8_t px[4] = {0, 0, 0, 0};',
      '        static_cast<ImageLayer *>(l)->update({}, px, sizeof px, &err);',
      '    }',
      '    Host h;',
      '    h.rect = Rect{96, 0, 1728, 668};',
      '    const uint32_t src_h = std::max<uint32_t>(32, std::min<uint32_t>(ms.height, (ms.height * 668u / 720u) & ~1u));',
      '    h.src = Rect{0, 0, ms.width, src_h};',
      '    h.shown = true;',
      '    h.edge.mask_mode = 1;',
      '    h.edge.mask_feather = (uint32_t)feather;',
      '    if (comp_->host_layers(kBootFullviewOwner, panel, map, h, &err)) {',
      '        boot_host_active_ = true;',
      '        log_info("server: boot fullview host active (feather=%d)", feather);',
      '    } else {',
      '        comp_->remove_owner(kBootFullviewOwner);',
      '    }',
      '}',
      '',
      'void Server::release_boot_fullview()',
      '{',
      '    if (!boot_host_active_) return;',
      '    comp_->remove_owner(kBootFullviewOwner);',
      '    boot_host_active_ = false;',
      '    log_info("server: boot fullview host handed over to client");',
      '}',
      ''
    ].join('\n');
    srv = replaceExactOrThrow(
      srv,
      'Server::Server(Compositor *comp, SlotManager *slots, const std::string &backend)',
      bootHelpers + '\nServer::Server(Compositor *comp, SlotManager *slots, const std::string &backend)',
      'src/server.cpp Server ctor boot fullview'
    );
    srv = replaceExactOrThrow(
      srv,
      'bool Server::listen(const std::string &path, unsigned mode, const std::string &group, std::string *err)\n{',
      'bool Server::listen(const std::string &path, unsigned mode, const std::string &group, std::string *err)\n{\n    if (!boot_host_active_) init_boot_fullview();',
      'src/server.cpp Server::listen init boot fullview'
    );
    srv = replaceExactOrThrow(
      srv,
      'void Server::op_host(Client &c, uint32_t ref, const cr::Json &j)\n{',
      'void Server::op_host(Client &c, uint32_t ref, const cr::Json &j)\n{\n    if (str(j, "target") == "map") release_boot_fullview();',
      'src/server.cpp op_host release boot'
    );
    srv = replaceExactOrThrow(
      srv,
      'void Server::op_unhost(Client &c, uint32_t ref, const cr::Json &j)\n{',
      'void Server::op_unhost(Client &c, uint32_t ref, const cr::Json &j)\n{\n    if (str(j, "target") == "map") release_boot_fullview();',
      'src/server.cpp op_unhost release boot'
    );
    fs.writeFileSync(srvPath, srv, 'utf8');
  }
}

function patchCarplayPhysicalSize(wocDir) {
  const cpPath = path.join(wocDir, 'patch', 'carplay_patch.js');
  if (!fs.existsSync(cpPath)) return;
  let cp = fs.readFileSync(cpPath, 'utf8');
  if (cp.indexOf('COCKPIT_PROPORTIONAL_MM') === -1) {
    cp = replaceExactOrThrow(
      cp,
      '    var g = { w: w, h: h, mmw: RES_DEFAULT.mmw, mmh: RES_DEFAULT.mmh, safew: d.safew, safeh: d.safeh, safex: d.safex, safey: d.safey };',
      [
        '    /* COCKPIT_PROPORTIONAL_MM: configurable CarPlay scale at 1632x720 (default 1x=320x142mm ~130 PPI wide FOV; 2x=207x92mm ~200 PPI crisp) */',
        '    var cockpitScale = (function () {',
        '        try {',
        "            if (fs.existsSync('/dev/shm/cockpit-carplay-scale')) {",
        "                var sv = String(fs.readFileSync('/dev/shm/cockpit-carplay-scale', 'utf8')).trim();",
        "                if (sv === '1x' || sv === '2x') return sv;",
        '            }',
        "            var sp = ['/var/opt/oap/apps/id7_cockpit_plus/data/settings.json', '/var/opt/oap/data/id7_cockpit_plus/settings.json'];",
        '            for (var si = 0; si < sp.length; si++) {',
        '                if (!fs.existsSync(sp[si])) continue;',
        "                var sj = JSON.parse(fs.readFileSync(sp[si], 'utf8'));",
        "                if (sj && (sj.carplayMapScale === '1x' || sj.carplayMapScale === '2x')) return sj.carplayMapScale;",
        '            }',
        '        } catch (e) {}',
        "        return '1x';",
        '    })();',
        "    var mmw = (w === 1632 && h === 720) ? (cockpitScale === '2x' ? 207 : 320) : RES_DEFAULT.mmw;",
        "    var mmh = (w === 1632 && h === 720) ? (cockpitScale === '2x' ? 92 : 142) : RES_DEFAULT.mmh;",
        '    var g = { w: w, h: h, mmw: mmw, mmh: mmh, safew: d.safew, safeh: d.safeh, safex: d.safex, safey: d.safey };'
      ].join('\n'),
      'patch/carplay_patch.js resFor'
    );
    cp = replaceExactOrThrow(
      cp,
      '    var ours = g.mmw === RES_DEFAULT.mmw && g.mmh === RES_DEFAULT.mmh;',
      [
        '    var ours = (g.mmw === RES_DEFAULT.mmw && g.mmh === RES_DEFAULT.mmh) ||',
        '        (g.w === 1632 && g.h === 720 && ((g.mmw === 207 && g.mmh === 92) || (g.mmw === 320 && g.mmh === 142)));'
      ].join('\n'),
      'patch/carplay_patch.js resState'
    );
    fs.writeFileSync(cpPath, cp, 'utf8');
  }
}

function patchNativeMapZoom(wocDir) {
  const mfPath = path.join(wocDir, 'src', 'map_feed.cpp');
  if (!fs.existsSync(mfPath)) return;
  let mf = fs.readFileSync(mfPath, 'utf8');
  if (mf.indexOf('COCKPIT_NATIVE_MAP_ZOOM') === -1) {
    mf = replaceExactOrThrow(
      mf,
      [
        '        shape_.radius = cfg_.hud_round_corners ? (sh / 12 > 6 ? sh / 12 : 6) : 0;',
        '        shape_.black = cfg_.hud_black_background;',
        '    }'
      ].join('\n'),
      [
        '        shape_.radius = cfg_.hud_round_corners ? (sh / 12 > 6 ? sh / 12 : 6) : 0;',
        '        shape_.black = cfg_.hud_black_background;',
        '    /* COCKPIT_NATIVE_MAP_ZOOM */',
        '    } else if (cfg_.target == "map" && !cfg_.rect.set() && cfg_.video.w > sw && cfg_.video.h > sh && sw >= 64 && sh >= 32) {',
        '        const uint32_t cw = std::min(cfg_.video.w, std::max(sw, (cfg_.video.w * 7u / 10u) & ~3u));',
        '        const uint32_t ch = std::min(cfg_.video.h, std::max(sh, (uint32_t)(((uint64_t)cw * sh) / sw) & ~1u));',
        '        const uint32_t cx = ((cfg_.video.w - cw) / 2u) & ~1u;',
        '        const uint32_t cy = ((cfg_.video.h - ch) / 2u) & ~1u;',
        '        q.x += (q.w - sw) / 2;',
        '        q.y += (q.h - sh) / 2;',
        '        q.w = sw;',
        '        q.h = sh;',
        '        vo.w = sw;',
        '        vo.h = sh;',
        '        scaling_ = true;',
        '        shape_ = ScaleShape();',
        '        shape_.w = cfg_.video.w;',
        '        shape_.h = cfg_.video.h;',
        '        shape_.dw = sw;',
        '        shape_.dh = sh;',
        '        shape_.crop_x = cx;',
        '        shape_.crop_y = cy;',
        '        shape_.crop_w = cw;',
        '        shape_.crop_h = ch;',
        '        shape_.level_bits = cfg_.video.level_bits;',
        '        if (cfg_.vpp_scale)',
        '            part_ = OutputPart{cx, cy, cw, ch, sw, sh};',
        '    }'
      ].join('\n'),
      'waze-on-cluster/src/map_feed.cpp'
    );
    fs.writeFileSync(mfPath, mf, 'utf8');
  }
}

function patchIdriveApps(rootDir) {
  const crDir = path.join(rootDir, 'native', 'cluster-render');
  const wocDir = path.join(rootDir, 'native', 'waze-on-cluster');
  const wocAppDir = path.join(rootDir, 'apps', 'robertn_waze_cluster');

  // 1. Unlock native 1632x720 map texture ceiling while keeping 1088x480 map_quad default
  patchMapGeometry(crDir);
  // 1b. Embed alpha-cutout dial/bezel mask + discard directly in video shaders so KOMBI4 dials stay 100% intact
  patchHostVideoMask(crDir);

  // 2. Bump cluster-render SemVer cleanly (> 2.0.29 forks) & ensure uninstallable in MGU Store
  const crCompPath = path.join(crDir, 'component.json');
  const crComp = JSON.parse(fs.readFileSync(crCompPath, 'utf8'));
  crComp.version = UPSTREAM_PINS.clusterRenderVersion;
  crComp.uninstallable = true;
  fs.writeFileSync(crCompPath, JSON.stringify(crComp, null, 2) + '\n', 'utf8');

  // 3. Configure waze-on-cluster defaults for crisp 1:1 1632x720 @ 207x92mm (~200 PPI @2x -> 816x360pt wide map FOV)
  const wocConfPath = path.join(wocDir, 'waze-on-cluster.conf');
  let wocConf = fs.readFileSync(wocConfPath, 'utf8');
  wocConf = setIniLine(wocConf, 'tex_size', '1632x720');
  wocConf = setIniLine(wocConf, 'idle_ms', '600000');
  wocConf = setIniLine(wocConf, 'stall_ms', '60000');
  if (/^dirty_threshold\s*=/m.test(wocConf)) wocConf = setIniLine(wocConf, 'dirty_threshold', '8');
  if (/^freeze_ms\s*=/m.test(wocConf)) wocConf = setIniLine(wocConf, 'freeze_ms', '20000');
  fs.writeFileSync(wocConfPath, wocConf, 'utf8');

  // 3b. Scale/crop unhosted 1632x720 frame to crisp ~1.33x centered zoom in native 1088x480 mode
  patchNativeMapZoom(wocDir);
  // 3c. Scale CarPlay physical mm proportionally with 1632x720 (207x92mm) so iOS stays on @2x (816x360pt)
  patchCarplayPhysicalSize(wocDir);

  // 4. Patch patchd.js so --panel high defaults to 1632x720 + centered 280pt @2x safe area (560x500+536+110)
  // (Leaving mock unit tests without that conf expecting 1088x480 passing 100%)
  const patchdPath = path.join(wocDir, 'patch', 'patchd.js');
  let patchd = fs.readFileSync(patchdPath, 'utf8');
  if (patchd.indexOf('COCKPIT_FULLVIEW_RES') === -1) {
    const resHelper = [
      'function cockpitFullviewResArgs() {',
      '    try {',
      "        var cf = fs.existsSync('/var/opt/waze-on-cluster/current/waze-on-cluster.conf')",
      "            ? '/var/opt/waze-on-cluster/current/waze-on-cluster.conf'",
      "            : '/var/opt/waze-on-cluster/waze-on-cluster.conf';",
      "        if (fs.existsSync(cf) && /^\\s*tex_size\\s*=\\s*1632x720\\b/m.test(fs.readFileSync(cf, 'utf8'))) {",
      "            return ['--res', '1632x720', '--safe', '560x500+536+110'];",
      '        }',
      '    } catch (e) {}',
      '    return [];',
      '}',
      '/* COCKPIT_FULLVIEW_RES */'
    ].join('\n');
    if (patchd.indexOf('function planArgs(panel, mode) {') !== -1) {
      patchd = replaceExactOrThrow(
        patchd,
        'function planArgs(panel, mode) {',
        resHelper + '\nfunction planArgs(panel, mode) {',
        'patch/patchd.js'
      );
      patchd = replaceExactOrThrow(
        patchd,
        "    var args = ['--panel', panel];",
        "    var args = ['--panel', panel].concat(panel === 'high' ? cockpitFullviewResArgs() : []);",
        'patch/patchd.js args'
      );
    } else {
      patchd = replaceExactOrThrow(
        patchd,
        'function planArgs(panel, mode, unproven) {',
        resHelper + '\nfunction planArgs(panel, mode, unproven) {',
        'patch/patchd.js'
      );
      patchd = replaceExactOrThrow(
        patchd,
        "    var args = ['--panel', panel, '--coding', CODING].concat(unproven ? ['--unproven'] : []);",
        "    var args = ['--panel', panel, '--coding', CODING].concat(unproven ? ['--unproven'] : []).concat(panel === 'high' ? cockpitFullviewResArgs() : []);",
        'patch/patchd.js args'
      );
    }
    if (patchd.indexOf('var keep = rec && rec.enabled === true && Array.isArray(rec.args) && rec.args.length ? rec.args : null;') !== -1) {
      patchd = replaceExactOrThrow(
        patchd,
        'var keep = rec && rec.enabled === true && Array.isArray(rec.args) && rec.args.length ? rec.args : null;',
        "var keep = rec && rec.enabled === true && Array.isArray(rec.args) && rec.args.length ? rec.args.map(function (a) { if (a === '1224x540') return '1632x720'; if (a === '630x428+296+30' || a === '690x490+380+110' || a === '840x570+396+40') return '560x500+536+110'; return a; }) : null;",
        'patch/patchd.js keep migration'
      );
    }
    fs.writeFileSync(patchdPath, patchd, 'utf8');
  }

  // 4b. Patch carplay_locate.js on older upstream trees where SHOWUI_URL defaulted to ?showETA=yes.
  // Upstream >= 0.15.0 already ships `var SHOWUI_URL = MAP_URL;` (maps:/car/instrumentcluster/map) natively.
  const locatePath = path.join(wocDir, 'patch', 'carplay_locate.js');
  if (fs.existsSync(locatePath)) {
    let loc = fs.readFileSync(locatePath, 'utf8');
    if (loc.indexOf('COCKPIT_MAP_ONLY_SHOWUI') === -1 && loc.indexOf("var SHOWUI_URL = ALT_URL + '?showETA=yes';") !== -1) {
      loc = replaceExactOrThrow(
        loc,
        "var SHOWUI_URL = ALT_URL + '?showETA=yes';",
        [
          'var COCKPIT_MAP_ONLY_SHOWUI = (function () {',
          '    try {',
          "        var _fs = require('fs');",
          "        var cf = _fs.existsSync('/var/opt/waze-on-cluster/current/waze-on-cluster.conf')",
          "            ? '/var/opt/waze-on-cluster/current/waze-on-cluster.conf'",
          "            : '/var/opt/waze-on-cluster/waze-on-cluster.conf';",
          "        return _fs.existsSync(cf) && /^\\s*tex_size\\s*=\\s*(?:1224x540|1632x720)\\b/m.test(_fs.readFileSync(cf, 'utf8'));",
          '    } catch (e) { return false; }',
          '})();',
          '/* COCKPIT_MAP_ONLY_SHOWUI */',
          "var SHOWUI_URL = COCKPIT_MAP_ONLY_SHOWUI ? (ALT_URL + '/map') : (ALT_URL + '?showETA=yes');"
        ].join('\n'),
        'patch/carplay_locate.js'
      );
      fs.writeFileSync(locatePath, loc, 'utf8');
    }
  }

  // 5. Bump waze-on-cluster SemVer (> 2.0.29 forks), ensure uninstallable & align app release/UI
  const wocCompPath = path.join(wocDir, 'component.json');
  const wocComp = JSON.parse(fs.readFileSync(wocCompPath, 'utf8'));
  wocComp.version = UPSTREAM_PINS.wazeOnClusterVersion;
  wocComp.uninstallable = true;
  wocComp.requires = Object.assign({}, wocComp.requires || {}, {
    'cluster-render': UPSTREAM_PINS.clusterRenderVersion
  });
  fs.writeFileSync(wocCompPath, JSON.stringify(wocComp, null, 2) + '\n', 'utf8');

  const wocRelPath = path.join(wocAppDir, 'release.json');
  if (fs.existsSync(wocRelPath)) {
    const wocRel = JSON.parse(fs.readFileSync(wocRelPath, 'utf8'));
    wocRel.requires = Object.assign({}, wocRel.requires || {}, {
      'waze-on-cluster': UPSTREAM_PINS.wazeOnClusterVersion
    });
    fs.writeFileSync(wocRelPath, JSON.stringify(wocRel, null, 2) + '\n', 'utf8');
  }

  // 6. Patch Maps on cluster UI (_outdated) so 1632x720 + 560x500+536+110 shows "Patched" instead of "Update needed"
  const wocCtrlPath = path.join(wocAppDir, 'src', 'waze_cluster_control.js');
  if (fs.existsSync(wocCtrlPath)) {
    let wocCtrl = fs.readFileSync(wocCtrlPath, 'utf8');
    if (wocCtrl.indexOf("'1632x720'") === -1) {
      if (wocCtrl.indexOf("(ps.res && ps.res !== SIZE) || ps.safe || ps.mapurl === 'outdated'") !== -1) {
        wocCtrl = replaceExactOrThrow(
          wocCtrl,
          "(ps.res && ps.res !== SIZE) || ps.safe || ps.mapurl === 'outdated'",
          "(ps.res && ps.res !== SIZE && ps.res !== '1632x720') || (ps.safe && ps.safe !== '560x500+536+110') || ps.mapurl === 'outdated'",
          'apps/robertn_waze_cluster/src/waze_cluster_control.js'
        );
      } else {
        wocCtrl = replaceExactOrThrow(
          wocCtrl,
          "(ps.res && ps.res !== SIZE) || (ps.safe && ps.safe !== SAFE) || ps.mapurl === 'no-eta'",
          "(ps.res && ps.res !== SIZE && ps.res !== '1632x720') || (ps.safe && ps.safe !== SAFE && ps.safe !== '560x500+536+110') || ps.mapurl === 'no-eta'",
          'apps/robertn_waze_cluster/src/waze_cluster_control.js'
        );
      }
      fs.writeFileSync(wocCtrlPath, wocCtrl, 'utf8');
    }
  }
  const wocAppMetaPaths = [
    path.join(wocAppDir, 'package', 'package.json'),
    path.join(wocAppDir, 'mgu-app.json')
  ];
  for (const mp of wocAppMetaPaths) {
    if (fs.existsSync(mp)) {
      const mj = JSON.parse(fs.readFileSync(mp, 'utf8'));
      mj.version = UPSTREAM_PINS.robertnWazeAppVersion;
      fs.writeFileSync(mp, JSON.stringify(mj, null, 2) + '\n', 'utf8');
    }
  }

  return {
    clusterRenderVersion: crComp.version,
    wazeOnClusterVersion: wocComp.version,
    robertnWazeAppVersion: UPSTREAM_PINS.robertnWazeAppVersion
  };
}

function patchMguStore(rootDir) {
  const mrCompPath = path.join(rootDir, 'native', 'mgu-render', 'component.json');
  const mrComp = JSON.parse(fs.readFileSync(mrCompPath, 'utf8'));
  if (!mrComp.mguHmi) mrComp.mguHmi = ['ID7', 'ID8'];
  mrComp.version = mrComp.version || UPSTREAM_PINS.mguRenderVersion;
  fs.writeFileSync(mrCompPath, JSON.stringify(mrComp, null, 2) + '\n', 'utf8');
  return { mguRenderVersion: mrComp.version };
}

function parseCli(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--idrive-apps' && argv[i + 1]) out.idriveApps = argv[++i];
    else if (argv[i] === '--mgu-store' && argv[i + 1]) out.mguStore = argv[++i];
  }
  return out;
}

if (require.main === module) {
  const opts = parseCli(process.argv.slice(2));
  if (!opts.idriveApps && !opts.mguStore) {
    process.stderr.write('Usage: node native/fullview-patch.js --idrive-apps <dir> [--mgu-store <dir>]\n');
    process.exit(2);
  }
  const summary = {};
  if (opts.idriveApps) summary.idriveApps = patchIdriveApps(path.resolve(opts.idriveApps));
  if (opts.mguStore) summary.mguStore = patchMguStore(path.resolve(opts.mguStore));
  console.log('[fullview-patch]', JSON.stringify(summary));
}

module.exports = {
  UPSTREAM_PINS,
  patchMapGeometry,
  patchHostVideoMask,
  patchNativeMapZoom,
  patchIdriveApps,
  patchMguStore
};
