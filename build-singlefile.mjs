/**
 * 把 dist-single/ 的产物内联成单个 HTML 文件。
 * 产出: dist-single/地理工具箱-单文件版.html
 *
 * 处理内容:
 *  1. JS/CSS 内联进 HTML
 *  2. content/ 下的 JSON/GeoJSON 数据 → 内联 + fetch 拦截器
 *  3. content/ 下的图片 → base64 data URI
 * 结果: 双击即可用,不依赖服务器/端口/网络(file:// 协议)
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('dist-single');
const OUT = path.join(ROOT, '地理工具箱-单文件版.html');

// ---------- 1. 收集要内联的数据文件 ----------
const dataFiles = [];
function collectData(dir) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) collectData(full);
    else if (/\.(json|geojson)$/i.test(name)) {
      dataFiles.push(path.relative(ROOT, full).split(path.sep).join('/'));
    }
  }
}
collectData(path.join(ROOT, 'content'));
console.log(`发现 ${dataFiles.length} 个数据文件:`);
dataFiles.forEach((f) => console.log('  ' + f));

// ---------- 2. 收集图片 → base64 ----------
const images = [];
function collectImages(dir) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) collectImages(full);
    else if (/\.(jpe?g|png|webp|gif|svg)$/i.test(name)) {
      images.push(path.relative(ROOT, full).split(path.sep).join('/'));
    }
  }
}
collectImages(path.join(ROOT, 'content'));
console.log(`发现 ${images.length} 张图片`);

// ---------- 3. 读取 HTML / JS / CSS ----------
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
let js = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
let css = '';
const cssMatch = html.match(/<link[^>]+href="\.?\/?(app\.css)"[^>]*>/);
if (cssMatch) {
  css = fs.readFileSync(path.join(ROOT, 'app.css'), 'utf8');
}

// ---------- 4. 图片 → base64 映射(运行时替换,不改源码字符串) ----------
// 注意:不能直接替换 JS 里的路径字符串——应用会拼上 BASE_URL('./'),
// 结果变成 './data:image/...' 这种非法 URL。改为运行时给 <img> 换 src。
const imgMap = {};
for (const rel of images) {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  const ext = path.extname(rel).slice(1).toLowerCase();
  const mime = ext === 'jpg' ? 'jpeg' : ext === 'svg' ? 'svg+xml' : ext;
  imgMap[rel] = `data:image/${mime};base64,${buf.toString('base64')}`;
}
console.log(`内联图片 ${Object.keys(imgMap).length} 张`);

// ---------- 5. 构造 fetch 拦截器 + 内联数据 ----------
const dataObj = {};
for (const rel of dataFiles) {
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  dataObj[rel] = text; // 存 JSON 文本,运行时 parse(比字面量快且安全)
  // 同时按去掉 content/ 前缀的短路径存一份,兼容不同拼接方式
  const short = rel.replace(/^content\//, '');
  if (short !== rel) dataObj[short] = text;
}
const dataScript = `<script>
(function(){
  var RAW = ${JSON.stringify(dataObj)};
  var IMGS = ${JSON.stringify(imgMap)};
  var CACHE = {};
  function find(map, key){
    if (!key) return null;
    if (map[key] !== undefined) return map[key];
    var k = key.replace(/^\\.?\\//, '');           // 去掉 ./ 前缀
    if (map[k] !== undefined) return map[k];
    if (map['content/' + k] !== undefined) return map['content/' + k];
    var m = key.match(/content\\/(.+)$/);          // 取 content/ 之后的部分
    if (m) {
      var short = m[1];
      if (map['content/' + short] !== undefined) return map['content/' + short];
      if (map[short] !== undefined) return map[short];
    }
    return null;
  }
  // —— 离线数据:拦截 fetch ——
  var _fetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function(url, opts){
    var u = String(url);
    var hit = find(RAW, u);
    if (hit !== null && hit !== undefined) {
      return Promise.resolve(new Response(hit, { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    if (_fetch) return _fetch(url, opts);
    return Promise.reject(new Error('offline: ' + u));
  };
  // —— 离线图片:运行时把 <img> 的 src 换成内联 base64 ——
  window.__IMGS__ = IMGS;
  function fixImg(img){
    var s = img.getAttribute('src');
    if (!s || s.indexOf('data:') === 0) return;
    var uri = find(IMGS, s);
    if (uri) img.setAttribute('src', uri);
  }
  function scan(root){
    if (!root || root.nodeType !== 1) return;
    if (root.tagName === 'IMG') fixImg(root);
    if (root.querySelectorAll) {
      var list = root.querySelectorAll('img');
      for (var i = 0; i < list.length; i++) fixImg(list[i]);
    }
  }
  function start(){
    scan(document.body);
    new MutationObserver(function(muts){
      for (var i = 0; i < muts.length; i++) {
        var mu = muts[i];
        if (mu.type === 'attributes') { fixImg(mu.target); continue; }
        for (var j = 0; j < mu.addedNodes.length; j++) scan(mu.addedNodes[j]);
      }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
</script>`;

// ---------- 6. 组装最终 HTML ----------
// 注意:必须用「函数形式」做替换。若直接传字符串,内容里的 $' / $& / $` 会被
// 当成替换模式特殊处理,导致内容被反复复制(曾产生 200MB+ 的畸形文件)。
html = html.replace(/<script[^>]+src="\.?\/?app\.js"[^>]*><\/script>/g, () => '');
html = html.replace(/<link[^>]+href="\.?\/?app\.css"[^>]*>/g, () => '');
html = html.replace('</head>', () => `${dataScript}\n<style>\n${css}\n</style>\n</head>`);
html = html.replace('</body>', () => `<script>\n${js}\n</script>\n</body>`);
if (!/<base\s/i.test(html)) {
  html = html.replace('<head>', () => '<head>\n<base href="./">');
}

// favicon 内联,避免 file:// 下请求不存在的 favicon.svg
const icoPath = path.join(ROOT, 'favicon.svg');
if (fs.existsSync(icoPath) && html.includes('favicon.svg')) {
  const ico = 'data:image/svg+xml;base64,' + fs.readFileSync(icoPath).toString('base64');
  html = html.split('./favicon.svg').join(ico);
  html = html.split('favicon.svg').join(ico);   // 兜底:无前缀写法
  console.log('favicon 已内联');
}

fs.writeFileSync(OUT, html, 'utf8');
const mb = (fs.statSync(OUT).size / 1024 / 1024).toFixed(2);
console.log(`\n✅ 已生成: ${OUT}`);
console.log(`   体积: ${mb} MB`);
console.log(`   残留外链脚本: ${/src="\.?\/?app\.js"/.test(html) ? '是(异常)' : '无'}`);
