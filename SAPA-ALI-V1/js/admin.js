(() => {
  const $ = id => document.getElementById(id);
  const api = () => window.SAPA_CONFIG.API_URL;
  let token = sessionStorage.getItem("sapaAdminToken") || "";
  let reports = [], selected = null, adminName = "Administrator";
  const statusClass = s => ({BARU:"new",DIVERIFIKASI:"verified",DIPROSES:"processing",SELESAI:"done",DITOLAK:"rejected"}[s] || "new");
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  async function request(action, payload={}) {
    if (!api() || api().includes("PASTE_URL")) throw new Error("URL API belum diatur di js/config.js.");
    const isGet = ["getDashboard","getReports","logout"].includes(action);
    let url = api();
    let options = {redirect:"follow"};
    if (isGet) {
      const params = new URLSearchParams({action, token, ...payload});
      url += (url.includes("?") ? "&" : "?") + params.toString();
    } else {
      options.method = "POST"; options.headers = {"Content-Type":"text/plain;charset=utf-8"};
      options.body = JSON.stringify({action, token, ...payload});
    }
    const res = await fetch(url, options);
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.message || "Permintaan gagal.");
    return data;
  }
  function showLogin(message="") {
    $("loginView").classList.remove("hidden"); $("dashboardView").classList.add("hidden");
    if(message) { $("loginMessage").textContent=message; $("loginMessage").className="form-message error"; }
  }
  function showDashboard() { $("loginView").classList.add("hidden"); $("dashboardView").classList.remove("hidden"); $("adminName").textContent=adminName; }
  $("loginForm").addEventListener("submit", async e => {
    e.preventDefault(); const btn=$("loginBtn"); btn.disabled=true; btn.textContent="Memeriksa...";
    try {
      const data = await request("login",{username:$("username").value.trim(),password:$("password").value});
      token=data.token; adminName=data.adminName || "Administrator"; sessionStorage.setItem("sapaAdminToken",token);
      $("password").value=""; showDashboard(); await loadDashboard();
    } catch(err) { showLogin(err.message); }
    finally { btn.disabled=false; btn.innerHTML='Masuk Dashboard <span>➜</span>'; }
  });
  $("logoutBtn").addEventListener("click", async () => {
    try { await request("logout"); } catch(_) {}
    token=""; sessionStorage.removeItem("sapaAdminToken"); showLogin();
  });
  async function loadDashboard() {
    try {
      const data = await request("getDashboard");
      const s=data.stats || {};
      $("totalStat").textContent=s.total ?? 0; $("newStat").textContent=s.baru ?? 0;
      $("processStat").textContent=s.diproses ?? 0; $("doneStat").textContent=s.selesai ?? 0;
      renderRwChart(data.byRw || {}); renderStatus(data.byStatus || {});
      await loadReports();
    } catch(err) { if(/login|token|sesi|akses/i.test(err.message)){token="";sessionStorage.removeItem("sapaAdminToken");showLogin("Sesi berakhir. Silakan login kembali.");} else alert(err.message); }
  }
  function renderRwChart(values) {
    const max=Math.max(1,...Object.values(values).map(Number));
    $("rwChart").innerHTML=Object.keys(values).sort().map(k=>`<div class="bar-row"><span>RW ${String(k).padStart(2,"0")}</span><div class="bar-track"><i style="width:${Math.max(2,Number(values[k])/max*100)}%"></i></div><b>${Number(values[k])||0}</b></div>`).join("") || '<p class="muted">Belum ada data.</p>';
  }
  function renderStatus(values) {
    const labels=["BARU","DIVERIFIKASI","DIPROSES","SELESAI","DITOLAK"];
    $("statusSummary").innerHTML=labels.map(s=>`<div class="status-line"><span class="status-badge ${statusClass(s)}">${s}</span><b>${Number(values[s]||0)}</b></div>`).join("");
  }
  async function loadReports() {
    const data=await request("getReports"); reports=data.reports || [];
    $("filterRw").innerHTML='<option value="">Semua RW</option>'+Array.from({length:10},(_,i)=>`<option value="${String(i+1).padStart(2,"0")}">RW ${String(i+1).padStart(2,"0")}</option>`).join("");
    renderReports();
  }
  function renderReports() {
    const q=$("searchInput").value.toLowerCase(), rw=$("filterRw").value, st=$("filterStatus").value;
    const filtered=reports.filter(r=>(!rw||String(r.rw).padStart(2,"0")===rw)&&(!st||r.status===st)&&(!q||[r.id,r.nama,r.komentar].join(" ").toLowerCase().includes(q)));
    $("resultCount").textContent=filtered.length+" dari "+reports.length+" laporan";
    $("reportsBody").innerHTML=filtered.length?filtered.map(r=>`<tr>
      <td><b>${escapeHtml(r.id)}</b><small>${escapeHtml(r.tanggal||"")} ${escapeHtml(r.waktu||"")}</small></td>
      <td><b>${escapeHtml(r.nama)}</b><small>${r.wa?escapeHtml(r.wa):"Tanpa WhatsApp"}</small></td>
      <td>RW ${String(r.rw).padStart(2,"0")}<small>RT ${String(r.rt).padStart(2,"0")}</small></td>
      <td class="comment-cell">${escapeHtml(r.komentar)}</td>
      <td><span class="status-badge ${statusClass(r.status)}">${escapeHtml(r.status)}</span></td>
      <td><button class="btn btn-small btn-outline" data-id="${escapeHtml(r.id)}">Detail</button></td></tr>`).join(""):'<tr><td colspan="6" class="empty-cell">Tidak ada laporan yang cocok.</td></tr>';
    $("reportsBody").querySelectorAll("[data-id]").forEach(b=>b.addEventListener("click",()=>openDetail(b.dataset.id)));
  }
  function openDetail(id) {
    selected=reports.find(r=>r.id===id); if(!selected)return;
    $("modalTitle").textContent=selected.id;
    $("detailContent").innerHTML=`<div class="detail-grid"><div><small>Nama</small><b>${escapeHtml(selected.nama)}</b></div><div><small>Wilayah</small><b>RW ${String(selected.rw).padStart(2,"0")} / RT ${String(selected.rt).padStart(2,"0")}</b></div><div><small>Tanggal</small><b>${escapeHtml(selected.tanggal)} ${escapeHtml(selected.waktu)}</b></div><div><small>WhatsApp</small><b>${selected.wa?escapeHtml(selected.wa):"Tidak dicantumkan"}</b></div></div><div class="detail-comment"><small>Isi aspirasi / pengaduan</small><p>${escapeHtml(selected.komentar)}</p></div>`;
    $("statusEdit").value=selected.status||"BARU"; $("noteEdit").value=selected.catatanAdmin||"";
    $("detailMessage").textContent=""; $("detailModal").classList.remove("hidden");
  }
  $("closeModal").addEventListener("click",()=>$("detailModal").classList.add("hidden"));
  $("detailModal").addEventListener("click",e=>{if(e.target===$("detailModal"))$("detailModal").classList.add("hidden");});
  $("saveReportBtn").addEventListener("click",async()=>{
    if(!selected)return; const btn=$("saveReportBtn"); btn.disabled=true; btn.textContent="Menyimpan...";
    try { await request("updateReport",{id:selected.id,status:$("statusEdit").value,catatanAdmin:$("noteEdit").value.trim()}); $("detailMessage").textContent="Perubahan berhasil disimpan."; $("detailMessage").className="form-message success"; await loadDashboard(); setTimeout(()=>$("detailModal").classList.add("hidden"),650); }
    catch(err){$("detailMessage").textContent=err.message;$("detailMessage").className="form-message error";}
    finally{btn.disabled=false;btn.textContent="Simpan Perubahan";}
  });
  ["searchInput","filterRw","filterStatus"].forEach(id=>$(id).addEventListener(id==="searchInput"?"input":"change",renderReports));
  $("clearFilters").addEventListener("click",()=>{$("searchInput").value="";$("filterRw").value="";$("filterStatus").value="";renderReports();});
  $("refreshBtn").addEventListener("click",loadDashboard);
  $("exportBtn").addEventListener("click",()=>{
    const headers=["ID","Tanggal","Waktu","Nama","RW","RT","WhatsApp","Komentar","Status","Catatan Admin"];
    const rows=reports.map(r=>[r.id,r.tanggal,r.waktu,r.nama,r.rw,r.rt,r.wa,r.komentar,r.status,r.catatanAdmin]);
    const csv=[headers,...rows].map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
    const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),a=document.createElement("a");
    a.href=URL.createObjectURL(blob);a.download="sapa-ali-laporan.csv";a.click();URL.revokeObjectURL(a.href);
  });
  if(token){showDashboard();loadDashboard();} else showLogin();
})();