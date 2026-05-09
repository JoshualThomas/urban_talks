// ===== UrbanTalk App Logic =====
let role = localStorage.getItem("role");
let issues = JSON.parse(localStorage.getItem("issues")) || [];
let adminLocation = localStorage.getItem("adminLocation") || "";
let currentStatusFilter = "All";

// === DEVICE FINGERPRINT ===
function getDeviceId() {
  let id = localStorage.getItem("deviceId");
  if (!id) {
    const n = navigator, s = window.screen;
    const raw = [n.userAgent,n.language,n.hardwareConcurrency,s.width,s.height,s.colorDepth,new Date().getTimezoneOffset(),n.platform].join("|");
    let h = 0; for (let i=0;i<raw.length;i++){h=((h<<5)-h)+raw.charCodeAt(i);h|=0}
    id = "dev_"+Math.abs(h).toString(36)+"_"+Date.now().toString(36);
    localStorage.setItem("deviceId", id);
  }
  return id;
}

// === REWARD POINTS ===
function getRewardPoints() {
  const did = getDeviceId(), my = issues.filter(i=>i.deviceId===did);
  let pts = 0;
  my.forEach(i=>{pts+=10;if(i.image)pts+=5;if(i.votes>2)pts+=i.votes*2;if(i.status==="Completed")pts+=15});
  return {count:my.length, points:pts};
}

// === IMPACT BY VOTES ===
function calculateImpact(issue) {
  if (issue.status === "Completed") return "completed";
  const v = issue.votes || 0;
  if (v >= 5) return "high";
  if (v >= 2) return "medium";
  return "low";
}

// === MERGE SIMILAR ===
function getMergedIssues() {
  const g = {};
  issues.forEach(issue => {
    const k = issue.category+"|||"+(issue.location||"").toLowerCase().trim();
    if (!g[k]) {
      g[k] = {...issue, mergedIds:[issue.id], mergedCount:1, allComments:[...issue.comments], totalVotes:issue.votes};
    } else {
      const m = g[k]; m.mergedIds.push(issue.id); m.mergedCount++;
      m.votes += issue.votes; m.totalVotes += issue.votes;
      m.allComments = m.allComments.concat(issue.comments);
      if (issue.image && !m.image) m.image = issue.image;
      if (issue.id > m.id) m.date = issue.date;
      if (issue.response && !m.response) m.response = issue.response;
      if (issue.proof && !m.proof) m.proof = issue.proof;
      if (issue.checklist && !m.checklist) m.checklist = issue.checklist;
      if (issue.dailyUpdates) m.dailyUpdates = (m.dailyUpdates||[]).concat(issue.dailyUpdates);
      // Status priority: Completed > Verification Pending > In Progress > Pending
      const sp = {"Completed":4,"Verification Pending":3,"In Progress":2,"Pending":1};
      if ((sp[issue.status]||0) > (sp[m.status]||0)) m.status = issue.status;
      if (issue.verifiedBy) m.verifiedBy = [...(m.verifiedBy||[]),...issue.verifiedBy];
      if (issue.voterDevices) m.voterDevices = [...(m.voterDevices||[]),...issue.voterDevices];
    }
  });
  return Object.values(g);
}

// === INIT ===
(function(){if(role)showAppView();else showLoginView()})();

// === LOGIN ===
document.getElementById("login-role").addEventListener("change", function(){
  const isAdmin = this.value === "admin";
  document.getElementById("password-group").style.display = isAdmin ? "block" : "none";
  document.getElementById("admin-location-group").style.display = isAdmin ? "block" : "none";
});

document.getElementById("login-btn").addEventListener("click", function(){
  const r = document.getElementById("login-role").value;
  const p = document.getElementById("login-password").value;
  const hint = document.getElementById("login-hint");
  if (r==="admin" && p!=="admin123"){hint.textContent="❌ Wrong password!";return}
  if (r==="admin") {
    const loc = document.getElementById("admin-location-input").value.trim();
    if (loc) {adminLocation=loc;localStorage.setItem("adminLocation",loc)}
  }
  localStorage.setItem("role",r); role=r; hint.textContent="";
  if (window.particleBurst) window.particleBurst();
  setTimeout(showAppView,300);
});

function showLoginView(){document.getElementById("login-view").style.display="";document.getElementById("app-view").style.display="none"}
function showAppView(){
  document.getElementById("login-view").style.display="none";
  document.getElementById("app-view").style.display="";
  document.getElementById("role-badge").textContent=role==="admin"?"🔐 Admin":"🧑 User";
  document.getElementById("admin-nav-item").style.display=role==="admin"?"":"none";
  document.getElementById("report-nav-item").style.display=role==="admin"?"none":"";
  if (adminLocation) {
    const el=document.getElementById("admin-location-display");if(el)el.textContent=adminLocation+" Admin Panel";
    const sub=document.getElementById("admin-subtitle");if(sub)sub.textContent="Jurisdiction: "+adminLocation;
  }
  updateStats();initReveal();
}

// LOGOUT
document.getElementById("logout-btn").addEventListener("click",function(){localStorage.removeItem("role");role=null;showLoginView()});

// THEME TOGGLE
document.getElementById("theme-toggle").addEventListener("click",function(){
  const html=document.documentElement;
  const isDark=html.getAttribute("data-theme")==="dark";
  html.setAttribute("data-theme",isDark?"light":"dark");
  this.textContent=isDark?"☀️":"🌙";
  localStorage.setItem("theme",isDark?"light":"dark");
});
// Restore theme
(function(){const t=localStorage.getItem("theme");if(t){document.documentElement.setAttribute("data-theme",t);const btn=document.getElementById("theme-toggle");if(btn)btn.textContent=t==="light"?"☀️":"🌙"}})();

// PAGE NAV
function showPage(id,e){if(e)e.preventDefault();document.querySelectorAll(".page").forEach(p=>p.classList.remove("active-page"));document.getElementById("page-"+id).classList.add("active-page");document.querySelectorAll(".nav-link").forEach(l=>l.classList.remove("active"));const l=document.querySelector(`.nav-link[data-page="${id}"]`);if(l)l.classList.add("active");window.scrollTo({top:0,behavior:"smooth"});if(id==="track")displayIssues();if(id==="admin")displayAdminPanel()}
window.showPage=showPage;

// FILE INPUT LABEL
document.getElementById("input-image")?.addEventListener("change",function(){
  const label=document.getElementById("file-label");
  label.textContent=this.files[0]?this.files[0].name:"Choose a file...";
});

// SUBMIT ISSUE
document.getElementById("issue-form").addEventListener("submit",function(e){
  e.preventDefault();
  const file=document.getElementById("input-image").files[0];
  const reader=new FileReader();
  reader.onload=function(){
    issues.push({
      id:Date.now(),title:document.getElementById("input-title").value,
      category:document.getElementById("input-category").value,
      description:document.getElementById("input-description").value,
      location:document.getElementById("input-location").value,
      deviceId:getDeviceId(),date:new Date().toLocaleString(),
      status:"Pending",votes:0,comments:[],response:"",image:reader.result||"",
      proof:null,checklist:null,dailyUpdates:[],verifiedBy:[],voterDevices:[]
    });
    saveIssues();showToast("✅ Issue submitted anonymously!");
    document.getElementById("issue-form").reset();
    document.getElementById("file-label").textContent="Choose a file...";
    updateStats();showPage("track");
  };
  if(file)reader.readAsDataURL(file);else{reader.result="";reader.onload()}
});

// DISPLAY ISSUES
function displayIssues(){
  const list=document.getElementById("issue-list"),empty=document.getElementById("no-issues");
  const cat=document.getElementById("filter-category").value;
  list.innerHTML="";
  const ex=document.getElementById("reward-banner");if(ex)ex.remove();
  const merged=getMergedIssues();let count=0;
  merged.forEach(issue=>{
    if(currentStatusFilter!=="All"&&issue.status!==currentStatusFilter)return;
    if(cat!=="All"&&!issue.category.includes(cat))return;
    count++;list.appendChild(createIssueCard(issue));
  });
  empty.style.display=count===0?"":"none";
  if(role==="user"){const rp=getRewardPoints();if(rp.count>0){
    const b=document.createElement("div");b.id="reward-banner";b.className="card";
    b.style.cssText="padding:14px 20px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px";
    b.innerHTML=`<div><strong>⭐ Reward Points:</strong> <span style="font-size:18px;font-weight:700;color:var(--gold)">${rp.points}</span></div><div style="font-size:12px;color:var(--text2)">📊 ${rp.count} reports from this device</div>`;
    list.parentNode.insertBefore(b,list);
  }}
}
window.displayIssues=displayIssues;

function getIcon(c){return c.includes("Garbage")?"🗑️":c.includes("Road")?"🚧":c.includes("Light")?"💡":c.includes("Pollution")?"🌫️":c.includes("Water")?"🚱":c.includes("Stray")?"🐕":c.includes("Safety")?"🚨":"📍"}

function getStatusClass(s){return s==="Pending"?"pending":s==="In Progress"?"progress":s==="Verification Pending"?"verification":"completed"}

function createIssueCard(issue){
  const sc=getStatusClass(issue.status), impact=calculateImpact(issue), icon=getIcon(issue.category);
  const mc=issue.mergedCount||1, titleExtra=mc>1?` <span style="font-size:11px;color:var(--text3);font-weight:400">(${mc} merged)</span>`:"";
  const did=getDeviceId(), hasVoted=(issue.voterDevices||[]).includes(did);
  const hasVerified=(issue.verifiedBy||[]).includes(did);
  const totalVoters=(issue.voterDevices||[]).length;
  const totalVerified=(issue.verifiedBy||[]).length;
  const majorityNeeded=Math.max(1,Math.ceil(totalVoters*0.5));

  const div=document.createElement("div");div.className=`issue-card impact-${impact}`;

  let proofHtml="";
  if(issue.proof){
    const isVideo=issue.proof.startsWith("data:video");
    proofHtml=`<div class="proof-section"><h4 style="font-size:13px;color:var(--green);margin-bottom:6px">✅ Admin Resolution Proof</h4>
      ${isVideo?`<video src="${issue.proof}" controls style="max-width:100%;border-radius:8px"></video>`:`<img src="${issue.proof}" style="max-width:100%;border-radius:8px">`}
      <div class="verify-bar">
        ${issue.status==="Verification Pending"&&role==="user"&&!hasVerified?`<button class="btn btn-sm btn-green" onclick="verifyResolution('${issue.category}','${esc(issue.location)}')">✅ Verify Resolved</button>`:""}
        <span>✅ ${totalVerified}/${totalVoters} verified (need ${majorityNeeded} for completion)</span>
      </div></div>`;
  }

  let checklistHtml="";
  if(issue.checklist&&issue.checklist.length>0){
    checklistHtml=`<div class="checklist"><h4>📋 Solution Execution Plan</h4>${issue.checklist.map((c,i)=>`<div class="checklist-item"><input type="checkbox" ${c.done?"checked":""} ${role==="admin"?`onchange="toggleChecklist('${issue.category}','${esc(issue.location)}',${i})"`:"disabled"}><span>${c.text}</span></div>`).join("")}</div>`;
  }

  let dailyHtml="";
  if(issue.dailyUpdates&&issue.dailyUpdates.length>0){
    dailyHtml=`<div class="daily-status"><h4 style="font-size:12px;color:var(--gold);margin-bottom:4px">📅 Daily Status Updates</h4>${issue.dailyUpdates.slice(-3).map(u=>`<p>📌 <b>${u.date}:</b> ${u.text}</p>`).join("")}</div>`;
  }

  let adminActions="";
  if(role==="admin"){
    if(issue.status==="Pending"||issue.status==="In Progress"){
      adminActions=`
        <button class="btn btn-sm btn-blue" onclick="startProgress('${issue.category}','${esc(issue.location)}')">🔄 Start Progress</button>
        <button class="btn btn-sm btn-green" onclick="showSolveForm('${issue.category}','${esc(issue.location)}',${issue.id})">✅ Mark Solved</button>
        <button class="btn btn-sm btn-warn" onclick="showChecklistForm('${issue.category}','${esc(issue.location)}',${issue.id})">📋 Add Plan</button>
        <button class="btn btn-sm btn-outline" onclick="showDailyForm(${issue.id},'${issue.category}','${esc(issue.location)}')">📅 Daily Update</button>
        <button class="btn btn-sm btn-danger" onclick="deleteGroup('${issue.category}','${esc(issue.location)}')">❌ Delete</button>`;
    }
  }

  div.innerHTML=`
    <div class="issue-header"><h3>${icon} ${issue.title}${titleExtra}</h3>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <span class="impact-badge ${impact}">${impact} impact</span>
        <span class="badge ${sc}">${issue.status}</span></div></div>
    <div class="issue-meta"><p><b>📂</b> ${issue.category}</p><p><b>📍</b> ${issue.location||"N/A"}</p><p><b>📅</b> ${issue.date}</p><p><b>👍</b> ${issue.votes} votes</p></div>
    ${issue.description?`<p style="font-size:13px;color:var(--text2);margin-bottom:6px">${issue.description}</p>`:""}
    ${issue.image?`<img src="${issue.image}" class="issue-img">`:""}
    <div class="issue-actions">
      ${!hasVoted&&role==="user"?`<button class="btn btn-sm btn-gold" onclick="upvoteGroup('${issue.category}','${esc(issue.location)}')">👍 Vote</button>`:`<button class="btn btn-sm btn-outline" disabled>👍 ${issue.votes} voted</button>`}
      ${adminActions}
    </div>
    ${proofHtml}${checklistHtml}${dailyHtml}
    ${issue.response?`<div class="response-box"><p>🧑‍💼 <b>Admin:</b> ${issue.response}</p></div>`:""}
    <div class="comments-section"><h4>💬 Comments (${(issue.allComments||issue.comments).length})</h4>
      ${(issue.allComments||issue.comments).map(c=>`<p>• ${c}</p>`).join("")}
      <div class="comment-input"><input id="c-${issue.id}" placeholder="Write a comment..."><button onclick="addComment(${issue.id})">Post</button></div></div>`;
  return div;
}

function esc(s){return (s||"").replace(/'/g,"\\'")}

// ADMIN PANEL
function displayAdminPanel(){
  const list=document.getElementById("admin-list");list.innerHTML="";
  const merged=getMergedIssues();
  const io={high:0,medium:1,low:2,completed:3};
  merged.sort((a,b)=>{const ia=io[calculateImpact(a)]??2,ib=io[calculateImpact(b)]??2;return ia!==ib?ia-ib:b.votes-a.votes});
  merged.forEach(i=>list.appendChild(createIssueCard(i)));
  const t=issues.length,r=issues.filter(i=>i.status==="Completed").length;
  let high=0,med=0,low=0;
  merged.forEach(i=>{const imp=calculateImpact(i);if(imp==="high")high++;else if(imp==="medium")med++;else if(imp==="low")low++});
  setText("admin-total",t);setText("admin-high",high);setText("admin-medium",med);setText("admin-low",low);setText("admin-resolved",r);
}

// === ADMIN ACTIONS ===
function findGroup(cat,loc){return issues.filter(i=>i.category===cat&&(i.location||"").toLowerCase().trim()===loc.toLowerCase().trim())}

function upvoteGroup(cat,loc){
  const g=findGroup(cat,loc),did=getDeviceId();
  if(g.length>0){g[0].votes++;g[0].voterDevices=g[0].voterDevices||[];g[0].voterDevices.push(did);saveIssues();refreshCurrent()}
}
window.upvoteGroup=upvoteGroup;

function startProgress(cat,loc){
  findGroup(cat,loc).forEach(i=>{if(i.status==="Pending")i.status="In Progress"});
  saveIssues();showToast("🔄 Status: In Progress");refreshCurrent();
}
window.startProgress=startProgress;

function showSolveForm(cat,loc,id){
  const modal=document.getElementById("proof-modal");
  document.getElementById("proof-modal-title").textContent="Upload Resolution Proof";
  document.getElementById("proof-modal-body").innerHTML=`
    <p style="font-size:13px;color:var(--text2);margin-bottom:12px">Upload an image or video showing the resolved issue:</p>
    <div class="custom-file-input" style="margin-bottom:12px"><input type="file" id="proof-file" accept="image/*,video/*" onchange="document.getElementById('proof-file-label').textContent=this.files[0]?.name||'Choose file'"><span class="file-label" id="proof-file-label">Choose image or video...</span><span class="file-btn">Browse</span></div>`;
  document.getElementById("proof-modal-actions").innerHTML=`<button class="btn btn-green btn-full" onclick="submitProof('${cat}','${esc(loc)}')">✅ Submit Proof & Mark Solved</button>`;
  modal.style.display="flex";
}
window.showSolveForm=showSolveForm;

function submitProof(cat,loc){
  const file=document.getElementById("proof-file").files[0];
  if(!file){showToast("⚠️ Please upload proof");return}
  const reader=new FileReader();
  reader.onload=function(){
    findGroup(cat,loc).forEach(i=>{i.status="Verification Pending";i.proof=reader.result});
    saveIssues();closeProofModal();showToast("✅ Proof uploaded! Awaiting citizen verification.");refreshCurrent();
  };
  reader.readAsDataURL(file);
}
window.submitProof=submitProof;

function verifyResolution(cat,loc){
  const did=getDeviceId(), g=findGroup(cat,loc);
  g.forEach(i=>{
    i.verifiedBy=i.verifiedBy||[];
    if(!i.verifiedBy.includes(did))i.verifiedBy.push(did);
    const voters=(i.voterDevices||[]).length, verified=i.verifiedBy.length;
    const needed=Math.max(1,Math.ceil(voters*0.5));
    if(verified>=needed)i.status="Completed";
  });
  saveIssues();showToast("✅ Your verification recorded!");refreshCurrent();
}
window.verifyResolution=verifyResolution;

function showChecklistForm(cat,loc,id){
  const modal=document.getElementById("proof-modal");
  document.getElementById("proof-modal-title").textContent="Solution Execution Plan";
  document.getElementById("proof-modal-body").innerHTML=`
    <p style="font-size:13px;color:var(--text2);margin-bottom:12px">Add checklist items (one per line):</p>
    <textarea id="checklist-input" rows="6" style="width:100%;padding:10px;background:var(--input-bg);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:13px" placeholder="e.g.\nInspect the site\nArrange materials\nDeploy repair team\nVerify completion"></textarea>`;
  document.getElementById("proof-modal-actions").innerHTML=`<button class="btn btn-gold btn-full" onclick="submitChecklist('${cat}','${esc(loc)}')">📋 Save Plan</button>`;
  modal.style.display="flex";
}
window.showChecklistForm=showChecklistForm;

function submitChecklist(cat,loc){
  const text=document.getElementById("checklist-input").value.trim();
  if(!text){showToast("⚠️ Enter at least one item");return}
  const items=text.split("\n").filter(l=>l.trim()).map(l=>({text:l.trim(),done:false}));
  findGroup(cat,loc).forEach(i=>{i.checklist=items;if(i.status==="Pending")i.status="In Progress"});
  saveIssues();closeProofModal();showToast("📋 Execution plan saved!");refreshCurrent();
}
window.submitChecklist=submitChecklist;

function toggleChecklist(cat,loc,idx){
  findGroup(cat,loc).forEach(i=>{if(i.checklist&&i.checklist[idx])i.checklist[idx].done=!i.checklist[idx].done});
  saveIssues();refreshCurrent();
}
window.toggleChecklist=toggleChecklist;

function showDailyForm(id,cat,loc){
  const modal=document.getElementById("proof-modal");
  document.getElementById("proof-modal-title").textContent="Daily Status Update";
  document.getElementById("proof-modal-body").innerHTML=`
    <p style="font-size:13px;color:var(--text2);margin-bottom:12px">Add today's progress update:</p>
    <textarea id="daily-input" rows="3" style="width:100%;padding:10px;background:var(--input-bg);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:13px" placeholder="What was done today?"></textarea>`;
  document.getElementById("proof-modal-actions").innerHTML=`<button class="btn btn-gold btn-full" onclick="submitDaily('${cat}','${esc(loc)}')">📅 Submit Update</button>`;
  modal.style.display="flex";
}
window.showDailyForm=showDailyForm;

function submitDaily(cat,loc){
  const text=document.getElementById("daily-input").value.trim();
  if(!text){showToast("⚠️ Enter update");return}
  findGroup(cat,loc).forEach(i=>{i.dailyUpdates=i.dailyUpdates||[];i.dailyUpdates.push({date:new Date().toLocaleDateString(),text})});
  saveIssues();closeProofModal();showToast("📅 Daily update added!");refreshCurrent();
}
window.submitDaily=submitDaily;

function deleteGroup(cat,loc){const g=findGroup(cat,loc);if(!confirm(`Delete ${g.length} issue(s)?`))return;const ids=g.map(i=>i.id);issues=issues.filter(i=>!ids.includes(i.id));saveIssues();showToast("❌ Deleted");refreshCurrent()}
window.deleteGroup=deleteGroup;

function closeProofModal(){document.getElementById("proof-modal").style.display="none"}
window.closeProofModal=closeProofModal;

// SINGLE ACTIONS
function addComment(id){const i=issues.find(x=>x.id===id),inp=document.getElementById("c-"+id);if(!inp||!inp.value.trim())return;i.comments.push(inp.value.trim());saveIssues();refreshCurrent()}
window.addComment=addComment;

function setStatusFilter(s,btn){currentStatusFilter=s;document.querySelectorAll(".filter-btn").forEach(b=>b.classList.remove("active"));if(btn)btn.classList.add("active");displayIssues()}
window.setStatusFilter=setStatusFilter;

// HELPERS
function saveIssues(){localStorage.setItem("issues",JSON.stringify(issues));updateStats()}
function refreshCurrent(){const a=document.querySelector(".page.active-page");if(a&&a.id==="page-track")displayIssues();if(a&&a.id==="page-admin")displayAdminPanel();updateStats()}
function updateStats(){const t=issues.length,r=issues.filter(i=>i.status==="Completed").length,p=issues.filter(i=>i.status==="Pending").length;setText("stat-total",t);setText("stat-resolved",r);setText("stat-pending",p)}
function setText(id,v){const e=document.getElementById(id);if(e)e.textContent=v}
function showToast(m){const c=document.getElementById("toast-container"),t=document.createElement("div");t.className="toast";t.textContent=m;c.appendChild(t);setTimeout(()=>t.remove(),3000)}

// SCROLL/REVEAL
function initReveal(){const o=new IntersectionObserver(e=>{e.forEach(x=>{if(x.isIntersecting)x.target.classList.add("visible")})},{threshold:.15});document.querySelectorAll(".reveal").forEach(el=>o.observe(el))}
window.addEventListener("scroll",()=>{const n=document.getElementById("navbar");if(n)n.classList.toggle("scrolled",window.scrollY>50)});
