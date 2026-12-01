const $ = (id) => document.getElementById(id);
const state = { type: "url", payload: "", qr: null, svg: "", history: [] };
const fields = $("fields");
const templates = {
  url: `<label class="field full"><span>Website URL</span><input id="urlValue" type="text" placeholder="https://example.com" autocomplete="url"></label>`,
  text: `<label class="field full"><span>Your text</span><textarea id="textValue" placeholder="Write something..."></textarea></label>`,
  wifi: `<label class="field"><span>Network name (SSID)</span><input id="ssid" placeholder="My Wi-Fi"></label><label class="field"><span>Password</span><input id="wifiPass" type="text" placeholder="Password"></label><label class="field"><span>Security</span><select id="wifiSecurity"><option value="WPA">WPA / WPA2</option><option value="WEP">WEP</option><option value="nopass">No password</option></select></label><label class="check-row"><input id="wifiHidden" type="checkbox"> Hidden network</label>`,
  email: `<label class="field full"><span>Email address</span><input id="emailTo" type="email" placeholder="hello@example.com"></label><label class="field full"><span>Subject (optional)</span><input id="emailSubject" placeholder="Hello"></label><label class="field full"><span>Message (optional)</span><textarea id="emailBody" placeholder="Your message"></textarea></label>`,
  phone: `<label class="field full"><span>Phone number</span><input id="phoneValue" type="tel" placeholder="+1234567890"></label>`,
  contact: `<label class="field"><span>Full name</span><input id="contactName" placeholder="Alex Morgan"></label><label class="field"><span>Phone</span><input id="contactPhone" type="tel" placeholder="+1234567890"></label><label class="field full"><span>Email (optional)</span><input id="contactEmail" type="email" placeholder="alex@example.com"></label><label class="field full"><span>Organization (optional)</span><input id="contactOrg" placeholder="Company"></label>`
};
const titles = {url:"Website QR",text:"Text QR",wifi:"Wi-Fi QR",email:"Email QR",phone:"Phone QR",contact:"Contact QR"};
function renderFields() {
  fields.innerHTML = templates[state.type];
  fields.querySelectorAll("input,textarea,select").forEach(el => el.addEventListener("input", generate));
  generate();
}
function value(id){return $(id)?.value?.trim() || "";}
function makePayload(){
  switch(state.type){
    case "url": {
      let v=value("urlValue"); if(!v) return "";
      if(!/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(v)) v="https://"+v;
      try { new URL(v); } catch { throw new Error("Please enter a valid website URL."); }
      return v;
    }
    case "text": return value("textValue");
    case "wifi": {
      const ssid=value("ssid"), security=value("wifiSecurity"), pass=value("wifiPass");
      if(!ssid) return "";
      if(security!=="nopass" && !pass) throw new Error("Enter the Wi-Fi password or choose an open network.");
      const esc=s=>s.replace(/([\\;,:"])/g,"\\$1");
      return `WIFI:T:${security};S:${esc(ssid)};${security==="nopass"?"":"P:"+esc(pass)+";"}H:${$("wifiHidden").checked?"true":"false"};;`;
    }
    case "email": {
      const to=value("emailTo"); if(!to) return "";
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new Error("Enter a valid email address.");
      return `mailto:${to}?subject=${encodeURIComponent(value("emailSubject"))}&body=${encodeURIComponent(value("emailBody"))}`;
    }
    case "phone": {const p=value("phoneValue"); if(!p) return ""; return "tel:"+p;}
    case "contact": {
      const n=value("contactName"), p=value("contactPhone"), e=value("contactEmail"), o=value("contactOrg");
      if(!n&&!p&&!e) return "";
      const esc=s=>s.replace(/([\\;,])/g,"\\$1");
      return `BEGIN:VCARD\nVERSION:3.0\nFN:${esc(n)}\n${p?"TEL:"+esc(p)+"\n":""}${e?"EMAIL:"+esc(e)+"\n":""}${o?"ORG:"+esc(o)+"\n":""}END:VCARD`;
    }
  }
}
function generate(){
  $("error").textContent="";
  try {
    const payload=makePayload(); state.payload=payload;
    if(!payload){showPlaceholder(); setButtons(false); return;}
    const size=Number($("size").value), ecc=$("ecc").value, margin=$("margin").checked;
    const qr=qrcode(0,ecc); qr.addData(payload); qr.make();
    const moduleCount=qr.getModuleCount(), quiet=margin?4:0, total=moduleCount+quiet*2;
    const fg=$("fg").value, bg=$("bg").value;
    const cell=size/total;
    let rects="";
    for(let r=0;r<moduleCount;r++) for(let c=0;c<moduleCount;c++) if(qr.isDark(r,c)){
      rects+=`<rect x="${(c+quiet)*cell}" y="${(r+quiet)*cell}" width="${cell+0.02}" height="${cell+0.02}"/>`;
    }
    state.svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="100%" height="100%" fill="${bg}"/><g fill="${fg}">${rects}</g></svg>`;
    $("qrPreview").innerHTML=state.svg;
    $("previewTitle").textContent=titles[state.type];
    $("previewMeta").textContent=`${size} × ${size} px`;
    setButtons(true);
    state.qr=qr;
    saveHistory(payload,state.svg,state.type);
  } catch(err){showPlaceholder();setButtons(false);$("error").textContent=err.message || "This content is too long for a QR code or could not be encoded.";}
}
function showPlaceholder(){ $("qrPreview").innerHTML='<div class="placeholder"><span>▦</span><b>Your QR appears here</b><small>Enter content to generate</small></div>'; $("previewTitle").textContent=titles[state.type]; $("previewMeta").textContent=`${$("size").value} × ${$("size").value} px`; }
function setButtons(on){$("downloadPng").disabled=!on;$("downloadSvg").disabled=!on;$("copyContent").disabled=!on;}
function download(name,blob){const a=document.createElement("a");const url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function downloadSvg(){download("qr-factory.svg",new Blob([state.svg],{type:"image/svg+xml"}));}
function downloadPng(){
  const size=Number($("size").value), img=new Image(), svgBlob=new Blob([state.svg],{type:"image/svg+xml"}), url=URL.createObjectURL(svgBlob);
  img.onload=()=>{const canvas=document.createElement("canvas");canvas.width=size;canvas.height=size;canvas.getContext("2d").drawImage(img,0,0,size,size);canvas.toBlob(blob=>download("qr-factory.png",blob),"image/png");URL.revokeObjectURL(url);};
  img.src=url;
}
function saveHistory(payload,svg,type){
  let items=JSON.parse(localStorage.getItem("qrf-history")||"[]");
  const key=type+"|"+payload;
  if(items[0]?.key===key)return;
  items.unshift({key,payload,svg,type,at:new Date().toLocaleString()}); items=items.slice(0,6);
  localStorage.setItem("qrf-history",JSON.stringify(items)); renderHistory();
}
function renderHistory(){
  const items=JSON.parse(localStorage.getItem("qrf-history")||"[]"), host=$("historyList");
  if(!items.length){host.innerHTML='<div class="empty-history">Your generated codes will appear here.</div>';return;}
  host.innerHTML="";
  items.forEach(item=>{
    const wrap=document.createElement("div");wrap.className="history-item";
    const thumb=document.createElement("div");thumb.className="history-thumb";thumb.innerHTML=item.svg;
    const info=document.createElement("div");info.className="history-info";
    const b=document.createElement("b");b.textContent=titles[item.type];
    const s=document.createElement("small");s.textContent=item.payload.slice(0,45);
    info.append(b,s);wrap.append(thumb,info);wrap.title=item.at;
    wrap.addEventListener("click",()=>{state.type=item.type;document.querySelectorAll(".type-card").forEach(x=>x.classList.toggle("active",x.dataset.type===item.type));renderFields();$("qrPreview").innerHTML=item.svg;state.svg=item.svg;state.payload=item.payload;setButtons(true);});
    host.append(wrap);
  });
}
document.querySelectorAll(".type-card").forEach(btn=>btn.addEventListener("click",()=>{state.type=btn.dataset.type;document.querySelectorAll(".type-card").forEach(x=>x.classList.toggle("active",x===btn));renderFields();}));
["fg","bg","size","ecc","margin"].forEach(id=>$(id).addEventListener("input",()=>{if(id==="fg")$("fgHex").textContent=$("fg").value.toUpperCase();if(id==="bg")$("bgHex").textContent=$("bg").value.toUpperCase();generate();}));
$("downloadPng").addEventListener("click",downloadPng);$("downloadSvg").addEventListener("click",downloadSvg);
$("copyContent").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(state.payload);$("copyContent").textContent="Copied!";setTimeout(()=>$("copyContent").textContent="Copy encoded content",1300);}catch{$("error").textContent="Clipboard access is unavailable in this browser.";}});
$("clearHistory").addEventListener("click",()=>{localStorage.removeItem("qrf-history");renderHistory();});
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>document.getElementById(b.dataset.scroll)?.scrollIntoView({behavior:"smooth"})));
renderFields();renderHistory();
