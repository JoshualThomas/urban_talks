// ===== UrbanTalk App =====
let role=localStorage.getItem("role"),issues=JSON.parse(localStorage.getItem("issues"))||[],adminLocation=localStorage.getItem("adminLocation")||"",currentStatusFilter="All";
function getDeviceId(){let id=localStorage.getItem("deviceId");if(!id){const n=navigator,s=window.screen,raw=[n.userAgent,n.language,n.hardwareConcurrency,s.width,s.height,s.colorDepth,new Date().getTimezoneOffset(),n.platform].join("|");let h=0;for(let i=0;i<raw.length;i++){h=((h<<5)-h)+raw.charCodeAt(i);h|=0}id="dev_"+Math.abs(h).toString(36)+"_"+Date.now().toString(36);localStorage.setItem("deviceId",id)}return id}
function getRewardPoints(){const d=getDeviceId(),my=issues.filter(i=>i.deviceId===d);let p=0;my.forEach(i=>{p+=10;if(i.image)p+=5;if(i.votes>2)p+=i.votes*2;if(i.status==="Completed")p+=15});return{count:my.length,points:p}}

// IMPACT: 61-100+=high, 31-60=medium, 0-30=low
function calculateImpact(issue){if(issue.status==="Completed")return"completed";const v=issue.votes||0;if(v>=61)return"high";if(v>=31)return"medium";return"low"}

function getMergedIssues(){const g={};issues.forEach(issue=>{const k=issue.category+"|||"+(issue.location||"").toLowerCase().trim();if(!g[k]){g[k]={...issue,mergedIds:[issue.id],mergedCount:1,allComments:[...issue.comments],totalVotes:issue.votes}}else{const m=g[k];m.mergedIds.push(issue.id);m.mergedCount++;m.votes+=issue.votes;m.totalVotes+=issue.votes;m.allComments=m.allComments.concat(issue.comments);if(issue.image&&!m.image)m.image=issue.image;if(issue.id>m.id)m.date=issue.date;if(issue.response&&!m.response)m.response=issue.response;if(issue.proof&&!m.proof)m.proof=issue.proof;if(issue.checklist&&!m.checklist)m.checklist=issue.checklist;if(issue.dailyUpdates)m.dailyUpdates=(m.dailyUpdates||[]).concat(issue.dailyUpdates);const sp={"Completed":4,"Verification Pending":3,"In Progress":2,"Pending":1};if((sp[issue.status]||0)>(sp[m.status]||0))m.status=issue.status;if(issue.verifiedBy)m.verifiedBy=[...(m.verifiedBy||[]),...issue.verifiedBy];if(issue.voterDevices)m.voterDevices=[...(m.voterDevices||[]),...issue.voterDevices]}});return Object.values(g)}

(function(){if(role)showAppView();else showLoginView()})();
document.getElementById("login-role").addEventListener("change",function(){const a=this.value==="admin";document.getElementById("password-group").style.display=a?"block":"none";document.getElementById("admin-location-group").style.display=a?"block":"none"});
document.getElementById("login-btn").addEventListener("click",function(){const r=document.getElementById("login-role").value,p=document.getElementById("login-password").value,h=document.getElementById("login-hint");if(r==="admin"&&p!=="admin123"){h.textContent="❌ Wrong password!";return}if(r==="admin"){const l=document.getElementById("admin-location-input").value.trim();if(l){adminLocation=l;localStorage.setItem("adminLocation",l)}}localStorage.setItem("role",r);role=r;h.textContent="";if(window.particleBurst)window.particleBurst();setTimeout(showAppView,300)});
function showLoginView(){document.getElementById("login-view").style.display="";document.getElementById("app-view").style.display="none"}
function showAppView(){document.getElementById("login-view").style.display="none";document.getElementById("app-view").style.display="";document.getElementById("role-badge").textContent=role==="admin"?"🔐 Admin":"🧑 User";document.getElementById("admin-nav-item").style.display=role==="admin"?"":"none";document.getElementById("report-nav-item").style.display=role==="admin"?"none":"";if(adminLocation){const e=document.getElementById("admin-location-display");if(e)e.textContent=adminLocation+" Admin Panel";const s=document.getElementById("admin-subtitle");if(s)s.textContent="Jurisdiction: "+adminLocation}updateStats();renderCharts();initReveal()}
document.getElementById("logout-btn").addEventListener("click",function(){localStorage.removeItem("role");role=null;showLoginView()});
document.getElementById("theme-toggle").addEventListener("click",function(){const h=document.documentElement,d=h.getAttribute("data-theme")==="dark";h.setAttribute("data-theme",d?"light":"dark");this.textContent=d?"☀️":"🌙";localStorage.setItem("theme",d?"light":"dark")});
(function(){const t=localStorage.getItem("theme");if(t){document.documentElement.setAttribute("data-theme",t);const b=document.getElementById("theme-toggle");if(b)b.textContent=t==="light"?"☀️":"🌙"}})();
function showPage(id,e){if(e)e.preventDefault();document.querySelectorAll(".page").forEach(p=>p.classList.remove("active-page"));document.getElementById("page-"+id).classList.add("active-page");document.querySelectorAll(".nav-link").forEach(l=>l.classList.remove("active"));const l=document.querySelector(`.nav-link[data-page="${id}"]`);if(l)l.classList.add("active");window.scrollTo({top:0,behavior:"smooth"});if(id==="track")displayIssues();if(id==="admin")displayAdminPanel();if(id==="home")renderCharts()}
window.showPage=showPage;
document.getElementById("input-image")?.addEventListener("change",function(){document.getElementById("file-label").textContent=this.files[0]?this.files[0].name:"Choose a file..."});
document.getElementById("issue-form").addEventListener("submit",function(e){e.preventDefault();const f=document.getElementById("input-image").files[0],r=new FileReader();r.onload=function(){let cat=document.getElementById("input-category").value;if(cat==="other")cat="✏️ "+document.getElementById("input-other-category").value;issues.push({id:Date.now(),title:document.getElementById("input-title").value,category:cat,description:document.getElementById("input-description").value,location:document.getElementById("input-location").value,deviceId:getDeviceId(),date:new Date().toLocaleString(),status:"Pending",votes:0,comments:[],response:"",image:r.result||"",proof:null,checklist:null,dailyUpdates:[],verifiedBy:[],voterDevices:[]});saveIssues();showToast("✅ Issue submitted!");document.getElementById("issue-form").reset();document.getElementById("file-label").textContent="Choose a file...";toggleOtherCategory(document.getElementById("input-category"));updateStats();showPage("track")};if(f)r.readAsDataURL(f);else{r.result="";r.onload()}});

function displayIssues(){const list=document.getElementById("issue-list"),empty=document.getElementById("no-issues"),cat=document.getElementById("filter-category").value;list.innerHTML="";const ex=document.getElementById("reward-banner");if(ex)ex.remove();const merged=getMergedIssues();let c=0;merged.forEach(i=>{if(currentStatusFilter!=="All"&&i.status!==currentStatusFilter)return;if(cat!=="All"&&!i.category.includes(cat))return;c++;list.appendChild(createIssueCard(i))});empty.style.display=c===0?"":"none";if(role==="user"){const rp=getRewardPoints();if(rp.count>0){const b=document.createElement("div");b.id="reward-banner";b.className="card";b.style.cssText="padding:14px 20px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px";b.innerHTML=`<div><strong>⭐ Points:</strong> <span style="font-size:18px;font-weight:700;color:var(--gold)">${rp.points}</span></div><div style="font-size:12px;color:var(--text2)">${rp.count} reports from this device</div>`;list.parentNode.insertBefore(b,list)}}}
window.displayIssues=displayIssues;

function getIcon(c){return c.includes("Garbage")?"🗑️":c.includes("Road")?"🚧":c.includes("Light")?"💡":c.includes("Pollution")?"🌫️":c.includes("Water")?"🚱":c.includes("Stray")?"🐕":c.includes("Safety")?"🚨":"📍"}
function getStatusClass(s){return s==="Pending"?"pending":s==="In Progress"?"progress":s==="Verification Pending"?"verification":"completed"}
function esc(s){return(s||"").replace(/'/g,"\\'")}

function createIssueCard(issue){const sc=getStatusClass(issue.status),impact=calculateImpact(issue),icon=getIcon(issue.category),mc=issue.mergedCount||1,te=mc>1?` <span style="font-size:11px;color:var(--text3)">(${mc} merged)</span>`:"",did=getDeviceId(),hv=(issue.voterDevices||[]).includes(did),hVer=(issue.verifiedBy||[]).includes(did),tv=(issue.voterDevices||[]).length,tVer=(issue.verifiedBy||[]).length,mn=Math.max(1,Math.ceil(tv*0.5));
const div=document.createElement("div");div.className=`issue-card impact-${impact}`;
let proof="";if(issue.proof){const isV=issue.proof.startsWith("data:video");proof=`<div class="proof-section"><h4 style="font-size:13px;color:var(--green);margin-bottom:6px">✅ Resolution Proof</h4>${isV?`<video src="${issue.proof}" controls style="max-width:100%;border-radius:8px"></video>`:`<img src="${issue.proof}" style="max-width:100%;border-radius:8px">`}<div class="verify-bar">${issue.status==="Verification Pending"&&role==="user"&&!hVer?`<button class="btn btn-sm btn-green" onclick="verifyResolution('${issue.category}','${esc(issue.location)}')">✅ Verify</button>`:""}<span>✅ ${tVer}/${tv} verified (need ${mn})</span></div></div>`}
let cl="";if(issue.checklist&&issue.checklist.length){cl=`<div class="checklist"><h4>📋 Execution Plan</h4>${issue.checklist.map((c,i)=>`<div class="checklist-item"><input type="checkbox" ${c.done?"checked":""} ${role==="admin"?`onchange="toggleChecklist('${issue.category}','${esc(issue.location)}',${i})"`:"disabled"}><span>${c.text}</span></div>`).join("")}</div>`}
let dl="";if(issue.dailyUpdates&&issue.dailyUpdates.length){dl=`<div class="daily-status"><h4 style="font-size:12px;color:var(--gold);margin-bottom:4px">📅 Daily Updates</h4>${issue.dailyUpdates.slice(-3).map(u=>`<p>📌 <b>${u.date}:</b> ${u.text}</p>`).join("")}</div>`}
let aa="";if(role==="admin"&&issue.status!=="Completed"){aa=`<button class="btn btn-sm btn-blue" onclick="startProgress('${issue.category}','${esc(issue.location)}')">🔄 Progress</button><button class="btn btn-sm btn-green" onclick="showSolveForm('${issue.category}','${esc(issue.location)}',${issue.id})">✅ Solved</button><button class="btn btn-sm btn-warn" onclick="showChecklistForm('${issue.category}','${esc(issue.location)}',${issue.id})">📋 Plan</button><button class="btn btn-sm btn-outline" onclick="showDailyForm(${issue.id},'${issue.category}','${esc(issue.location)}')">📅 Update</button><button class="btn btn-sm btn-danger" onclick="deleteGroup('${issue.category}','${esc(issue.location)}')">❌</button>`}
div.innerHTML=`<div class="issue-header"><h3>${icon} ${issue.title}${te}</h3><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span class="impact-badge ${impact}">${impact} impact</span><span class="badge ${sc}">${issue.status}</span></div></div><div class="issue-meta"><p><b>📂</b> ${issue.category}</p><p><b>📍</b> ${issue.location||"N/A"}</p><p><b>📅</b> ${issue.date}</p><p><b>👍</b> ${issue.votes} votes</p></div>${issue.description?`<p style="font-size:13px;color:var(--text2);margin-bottom:6px">${issue.description}</p>`:""}${issue.image?`<img src="${issue.image}" class="issue-img">`:""}
<div class="issue-actions">${!hv&&role==="user"?`<button class="btn btn-sm btn-gold" onclick="upvoteGroup('${issue.category}','${esc(issue.location)}')">👍 Vote</button>`:`<button class="btn btn-sm btn-outline" disabled>👍 ${issue.votes}</button>`}${aa}</div>${proof}${cl}${dl}${issue.response?`<div class="response-box"><p>🧑‍💼 <b>Admin:</b> ${issue.response}</p></div>`:""}
<div class="comments-section"><h4>💬 Comments (${(issue.allComments||issue.comments).length})</h4>${(issue.allComments||issue.comments).map(c=>`<p>• ${c}</p>`).join("")}<div class="comment-input"><input id="c-${issue.id}" placeholder="Comment..."><button onclick="addComment(${issue.id})">Post</button></div></div>`;return div}

function displayAdminPanel(){const l=document.getElementById("admin-list");l.innerHTML="";const m=getMergedIssues(),io={high:0,medium:1,low:2,completed:3};m.sort((a,b)=>{const ia=io[calculateImpact(a)]??2,ib=io[calculateImpact(b)]??2;return ia!==ib?ia-ib:b.votes-a.votes});m.forEach(i=>l.appendChild(createIssueCard(i)));const t=issues.length,r=issues.filter(i=>i.status==="Completed").length;let h=0,md=0,lo=0;m.forEach(i=>{const p=calculateImpact(i);if(p==="high")h++;else if(p==="medium")md++;else if(p==="low")lo++});setText("admin-total",t);setText("admin-high",h);setText("admin-medium",md);setText("admin-low",lo);setText("admin-resolved",r)}

function findGroup(c,l){return issues.filter(i=>i.category===c&&(i.location||"").toLowerCase().trim()===l.toLowerCase().trim())}
function upvoteGroup(c,l){const g=findGroup(c,l),d=getDeviceId();if(g.length>0){g[0].votes++;g[0].voterDevices=g[0].voterDevices||[];g[0].voterDevices.push(d);saveIssues();refreshCurrent()}}window.upvoteGroup=upvoteGroup;
function startProgress(c,l){findGroup(c,l).forEach(i=>{if(i.status==="Pending")i.status="In Progress"});saveIssues();showToast("🔄 In Progress");refreshCurrent()}window.startProgress=startProgress;
function showSolveForm(c,l,id){const m=document.getElementById("proof-modal");document.getElementById("proof-modal-title").textContent="Upload Proof";document.getElementById("proof-modal-body").innerHTML=`<p style="font-size:13px;color:var(--text2);margin-bottom:12px">Upload image or video proof:</p><div class="custom-file-input" style="margin-bottom:12px"><input type="file" id="proof-file" accept="image/*,video/*" onchange="document.getElementById('proof-file-label').textContent=this.files[0]?.name||'Choose file'"><span class="file-label" id="proof-file-label">Choose file...</span><span class="file-btn">Browse</span></div>`;document.getElementById("proof-modal-actions").innerHTML=`<button class="btn btn-green btn-full" onclick="submitProof('${c}','${esc(l)}')">✅ Submit</button>`;m.style.display="flex"}window.showSolveForm=showSolveForm;
function submitProof(c,l){const f=document.getElementById("proof-file").files[0];if(!f){showToast("⚠️ Upload proof");return}const r=new FileReader();r.onload=function(){findGroup(c,l).forEach(i=>{i.status="Verification Pending";i.proof=r.result});saveIssues();closeProofModal();showToast("✅ Awaiting verification");refreshCurrent()};r.readAsDataURL(f)}window.submitProof=submitProof;
function verifyResolution(c,l){const d=getDeviceId();findGroup(c,l).forEach(i=>{i.verifiedBy=i.verifiedBy||[];if(!i.verifiedBy.includes(d))i.verifiedBy.push(d);const v=(i.voterDevices||[]).length,ver=i.verifiedBy.length;if(ver>=Math.max(1,Math.ceil(v*0.5)))i.status="Completed"});saveIssues();showToast("✅ Verified!");refreshCurrent()}window.verifyResolution=verifyResolution;
function showChecklistForm(c,l,id){const m=document.getElementById("proof-modal");document.getElementById("proof-modal-title").textContent="Execution Plan";document.getElementById("proof-modal-body").innerHTML=`<textarea id="checklist-input" rows="6" style="width:100%;padding:10px;background:var(--input-bg);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:13px" placeholder="One step per line"></textarea>`;document.getElementById("proof-modal-actions").innerHTML=`<button class="btn btn-gold btn-full" onclick="submitChecklist('${c}','${esc(l)}')">Save</button>`;m.style.display="flex"}window.showChecklistForm=showChecklistForm;
function submitChecklist(c,l){const t=document.getElementById("checklist-input").value.trim();if(!t)return;const items=t.split("\n").filter(x=>x.trim()).map(x=>({text:x.trim(),done:false}));findGroup(c,l).forEach(i=>{i.checklist=items;if(i.status==="Pending")i.status="In Progress"});saveIssues();closeProofModal();showToast("📋 Plan saved");refreshCurrent()}window.submitChecklist=submitChecklist;
function toggleChecklist(c,l,idx){findGroup(c,l).forEach(i=>{if(i.checklist&&i.checklist[idx])i.checklist[idx].done=!i.checklist[idx].done});saveIssues();refreshCurrent()}window.toggleChecklist=toggleChecklist;
function showDailyForm(id,c,l){const m=document.getElementById("proof-modal");document.getElementById("proof-modal-title").textContent="Daily Update";document.getElementById("proof-modal-body").innerHTML=`<textarea id="daily-input" rows="3" style="width:100%;padding:10px;background:var(--input-bg);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:13px" placeholder="Today's progress..."></textarea>`;document.getElementById("proof-modal-actions").innerHTML=`<button class="btn btn-gold btn-full" onclick="submitDaily('${c}','${esc(l)}')">Submit</button>`;m.style.display="flex"}window.showDailyForm=showDailyForm;
function submitDaily(c,l){const t=document.getElementById("daily-input").value.trim();if(!t)return;findGroup(c,l).forEach(i=>{i.dailyUpdates=i.dailyUpdates||[];i.dailyUpdates.push({date:new Date().toLocaleDateString(),text:t})});saveIssues();closeProofModal();showToast("📅 Updated");refreshCurrent()}window.submitDaily=submitDaily;
function deleteGroup(c,l){const g=findGroup(c,l);if(!confirm(`Delete ${g.length} issue(s)?`))return;issues=issues.filter(i=>!g.map(x=>x.id).includes(i.id));saveIssues();showToast("❌ Deleted");refreshCurrent()}window.deleteGroup=deleteGroup;
function closeProofModal(){document.getElementById("proof-modal").style.display="none"}window.closeProofModal=closeProofModal;
function addComment(id){const i=issues.find(x=>x.id===id),inp=document.getElementById("c-"+id);if(!inp||!inp.value.trim())return;i.comments.push(inp.value.trim());saveIssues();refreshCurrent()}window.addComment=addComment;
function setStatusFilter(s,b){currentStatusFilter=s;document.querySelectorAll(".filter-btn").forEach(x=>x.classList.remove("active"));if(b)b.classList.add("active");displayIssues()}window.setStatusFilter=setStatusFilter;
function saveIssues(){localStorage.setItem("issues",JSON.stringify(issues));updateStats()}
function refreshCurrent(){const a=document.querySelector(".page.active-page");if(a&&a.id==="page-track")displayIssues();if(a&&a.id==="page-admin")displayAdminPanel();if(a&&a.id==="page-home")renderCharts();updateStats()}
function updateStats(){const t=issues.length,r=issues.filter(i=>i.status==="Completed").length,p=issues.filter(i=>i.status==="Pending").length;setText("stat-total",t);setText("stat-resolved",r);setText("stat-pending",p)}
function setText(id,v){const e=document.getElementById(id);if(e)e.textContent=v}
function showToast(m){const c=document.getElementById("toast-container"),t=document.createElement("div");t.className="toast";t.textContent=m;c.appendChild(t);setTimeout(()=>t.remove(),3000)}
function initReveal(){const o=new IntersectionObserver(e=>{e.forEach(x=>{if(x.isIntersecting)x.target.classList.add("visible")})},{threshold:.15});document.querySelectorAll(".reveal").forEach(el=>o.observe(el))}
window.addEventListener("scroll",()=>{const n=document.getElementById("navbar");if(n)n.classList.toggle("scrolled",window.scrollY>50)});

// ======== CHARTS (Canvas 2D) ========
function renderCharts(){
  const isDark=document.documentElement.getAttribute("data-theme")!=="light";
  const txtCol=isDark?"#F1F5F9":"#1B263B";
  const gridCol=isDark?"rgba(255,255,255,0.08)":"rgba(0,0,0,0.08)";
  const total=issues.length,completed=issues.filter(i=>i.status==="Completed").length;
  const pending=issues.filter(i=>i.status==="Pending").length;
  const inProg=issues.filter(i=>i.status==="In Progress").length;
  const verPend=issues.filter(i=>i.status==="Verification Pending").length;
  const rate=total?Math.round(completed/total*100):0;
  const avgV=total?Math.round(issues.reduce((s,i)=>s+i.votes,0)/total):0;
  setText("analytics-total",total);setText("analytics-resolved",completed);setText("analytics-rate",rate+"%");setText("analytics-avg-votes",avgV);

  // 1: Resolution donut
  drawDonut("chart-resolution",[{v:completed,c:"#16A34A",l:"Completed"},{v:total-completed,c:isDark?"#334155":"#CBD5E1",l:"Remaining"}],txtCol);
  // 2: Category bar
  const cats=["Garbage","Road","Light","Pollution","Water","Stray","Safety"];
  const catData=cats.map(c=>({l:c,v:issues.filter(i=>i.category.includes(c)).length}));
  drawBar("chart-categories",catData,["#D4AF37","#1E3A8A","#F59E0B","#16A34A","#3B82F6","#8B5CF6","#DC2626"],txtCol,gridCol);
  // 3: Status pie
  drawDonut("chart-status",[{v:pending,c:"#F59E0B",l:"Pending"},{v:inProg,c:"#3B82F6",l:"In Progress"},{v:verPend,c:"#8B5CF6",l:"Verification"},{v:completed,c:"#16A34A",l:"Completed"}],txtCol);
  // 4: Impact pie
  const merged=getMergedIssues();let hi=0,md=0,lo=0,co=0;merged.forEach(i=>{const p=calculateImpact(i);if(p==="high")hi++;else if(p==="medium")md++;else if(p==="low")lo++;else co++});
  drawDonut("chart-impact",[{v:hi,c:"#DC2626",l:"High"},{v:md,c:"#F59E0B",l:"Medium"},{v:lo,c:"#D4AF37",l:"Low"},{v:co,c:"#16A34A",l:"Done"}],txtCol);
}

function drawDonut(id,data,txtCol){
  const canvas=document.getElementById(id);if(!canvas)return;
  const ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height,cx=w/2,cy=h/2-10,r=Math.min(w,h)*0.32;
  ctx.clearRect(0,0,w,h);
  const total=data.reduce((s,d)=>s+d.v,0);if(!total){ctx.fillStyle=txtCol;ctx.font="14px Inter";ctx.textAlign="center";ctx.fillText("No data",cx,cy);return}
  let start=-Math.PI/2;
  data.forEach(d=>{const angle=d.v/total*Math.PI*2;ctx.beginPath();ctx.arc(cx,cy,r,start,start+angle);ctx.arc(cx,cy,r*0.55,start+angle,start,true);ctx.closePath();ctx.fillStyle=d.c;ctx.fill();start+=angle});
  // Center text
  ctx.fillStyle=txtCol;ctx.font="bold 20px Poppins";ctx.textAlign="center";ctx.textBaseline="middle";
  const mainVal=data[0]?data[0].v:0;ctx.fillText(mainVal,cx,cy-6);ctx.font="11px Inter";ctx.fillStyle=txtCol;ctx.globalAlpha=0.6;ctx.fillText(data[0]?data[0].l:"",cx,cy+14);ctx.globalAlpha=1;
  // Legend
  let ly=h-20;ctx.font="11px Inter";ctx.textAlign="left";
  data.forEach((d,i)=>{const lx=i*(w/data.length)+10;ctx.fillStyle=d.c;ctx.fillRect(lx,ly,8,8);ctx.fillStyle=txtCol;ctx.globalAlpha=0.7;ctx.fillText(`${d.l} (${d.v})`,lx+12,ly+8);ctx.globalAlpha=1});
}

function drawBar(id,data,colors,txtCol,gridCol){
  const canvas=document.getElementById(id);if(!canvas)return;
  const ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);
  const max=Math.max(...data.map(d=>d.v),1),pad=40,bw=(w-pad*2)/data.length*0.6,gap=(w-pad*2)/data.length;
  // Grid
  for(let i=0;i<=4;i++){const y=pad+(h-pad*2)*(1-i/4);ctx.strokeStyle=gridCol;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(pad,y);ctx.lineTo(w-10,y);ctx.stroke();ctx.fillStyle=txtCol;ctx.globalAlpha=0.5;ctx.font="10px Inter";ctx.textAlign="right";ctx.fillText(Math.round(max*i/4),pad-5,y+3);ctx.globalAlpha=1}
  // Bars
  data.forEach((d,i)=>{const bh=(d.v/max)*(h-pad*2),x=pad+i*gap+(gap-bw)/2,y=h-pad-bh;ctx.fillStyle=colors[i%colors.length];ctx.beginPath();ctx.roundRect(x,y,bw,bh,4);ctx.fill();ctx.fillStyle=txtCol;ctx.font="10px Inter";ctx.textAlign="center";ctx.globalAlpha=0.6;ctx.fillText(d.l.slice(0,5),x+bw/2,h-pad+14);ctx.globalAlpha=1;if(d.v>0){ctx.fillStyle=txtCol;ctx.font="bold 11px Inter";ctx.fillText(d.v,x+bw/2,y-5)}});
}
