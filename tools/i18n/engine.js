/* ---------- langue de l'interface (FR par défaut, EN via le bouton en haut) ---------- */
const LANG=(()=>{try{const v=JSON.parse(localStorage.getItem('mtb_lang'));if(v==='en'||v==='fr')return v}catch(e){}return /^fr/i.test(navigator.language||'fr')?'fr':'en'})();
document.documentElement.lang=LANG;
const LOC=LANG==='en'?'en-GB':'fr-FR';
const I18N=(()=>{if(LANG!=='en')return null;
  const D=I18N_EN,cache=new Map();
  const NUM=/\d+(?:[.,]\d+)?/g;
  const RULES=[
    [/^Les plus proches dans le commerce : (.+)\. Si la corde grave ne colle pas, elle s’achète à l’unité\.$/,m=>'Closest sets in shops: '+m[1]+'. If the low string doesn’t match, you can buy it individually.'],
    [/^Thèmes des paroles : (.+)$/,m=>'Lyrical themes: '+m[1]],
    [/^À la guitare : (.+)$/,m=>'On guitar: '+tr(m[1])],
    [/^Joue à la manière de (.+)$/,m=>'Play in the style of '+m[1]],
    [/^Jouer à la manière de (.+)$/,m=>'Play in the style of '+m[1]],
    [/^Accords de (.+)$/,m=>'Chords of '+tr(m[1])],
    [/^Gammes fétiches en (.+)$/,m=>'Signature scales in '+tr(m[1])],
    [/^Trois morceaux pour attaquer (.+), du plus abordable au plus exigeant\. Niveaux indicatifs, selon notre avis\.$/,m=>'Three songs to start on '+m[1]+', from easiest to hardest. Levels are indicative.'],
    [/^(.+) · (.+)$/,m=>{const p=m[0].split(' · ');const o=p.map(x=>tr(x));return o.some((x,i)=>x!==p[i])?o.join(' · '):null}],
    [/^(.+) – (.+)$/,m=>{const p=m[0].split(' – ');const o=p.map(x=>tr(x));return o.some((x,i)=>x!==p[i])?o.join(' – '):null}],
    [/^(.+?) \((\d+)\)$/,m=>{const t=tr(m[1]);return t!==m[1]?t+' ('+m[2]+')':null}],
    [/^([A-G][♯♭#b]?m?) (.+)$/,m=>{const t=tr(m[2]);return t!==m[2]?m[1]+' '+t:null}],
    [/^(.+) ([A-G][♯♭#]?)$/,m=>{const t=tr(m[1]);return t!==m[1]?t+' '+m[2]:null}],
  ];
  function look(s){if(D[s]!==undefined)return D[s];
    const nums=s.match(NUM);if(!nums)return undefined;const k=s.replace(NUM,'#');const t=D[k];if(t===undefined)return undefined;
    let i=0;return t.replace(/#/g,()=>nums[i++]??'#')}
  function tr(s){if(!s||!/[A-Za-zÀ-ÿ]/.test(s))return s;if(cache.has(s))return cache.get(s);let r=look(s);
    if(r===undefined)r=ruled(s);
    if(r===undefined){const m=s.match(/^([^A-Za-zÀ-ÿ0-9#]*)(.*?)([\s:…→↗.]*)$/);if(m&&(m[1]||m[3])&&m[2]){const c=look(m[2])??ruled(m[2]);if(c!==undefined)r=m[1]+c+m[3]}}if(r===undefined)r=s;cache.set(s,r);return r}
  function ruled(s){for(const [re,f] of RULES){const m=s.match(re);if(m){const o=f(m);if(o!=null&&o!==s)return o}}return undefined}
  const SKIP='script,style,textarea,input,[contenteditable],.notr,pre,.tab,code';
  function node(n){const v=n.nodeValue;if(!v||v.length>600)return;const t=v.trim();if(!t)return;const p=n.parentElement;if(!p||p.closest(SKIP))return;
    const o=tr(t.replace(/\s+/g,' '));if(o!==t)n.nodeValue=v.replace(t,o)}
  const ATTR=['placeholder','title','aria-label'];
  function el(e){for(const a of ATTR){const v=e.getAttribute&&e.getAttribute(a);if(v){const o=tr(v.trim());if(o!==v.trim())e.setAttribute(a,o)}}}
  function walk(root){if(root.nodeType===3){node(root);return}if(root.nodeType!==1)return;if(root.closest&&root.closest('script,style'))return;el(root);
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())node(n);root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(el)}
  let busy=false;const mo=new MutationObserver(ms=>{if(busy)return;busy=true;try{for(const m of ms){if(m.type==='characterData')node(m.target);else if(m.type==='attributes')el(m.target);else m.addedNodes.forEach(walk)}}finally{mo.takeRecords();busy=false}});
  function start(){walk(document.body);mo.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTR});document.title=tr(document.title)}
  return {tr,start,walk}})();
const T_=s=>I18N?I18N.tr(s):s;
