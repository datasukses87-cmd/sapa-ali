(() => {
  const areas = {
    "01": ["01","02","03","04"], "02": ["05","06","07"],
    "03": ["08","09","10","11","12"], "04": ["13","14","15","16"],
    "05": ["17","18","19"], "06": ["20","21","22","23","24"],
    "07": ["25","26","27"], "08": ["28","29"],
    "09": ["30","31","32"], "10": ["33","34","35"]
  };
  const $ = id => document.getElementById(id);
  const rw = $("rw"), rt = $("rt"), form = $("reportForm");
  $("year").textContent = new Date().getFullYear();
  Object.keys(areas).forEach(n => rw.add(new Option("RW " + n, n)));
  rw.addEventListener("change", () => {
    rt.innerHTML = '<option value="">Pilih RT</option>';
    (areas[rw.value] || []).forEach(n => rt.add(new Option("RT " + n, n)));
    rt.disabled = !rw.value;
  });
  $("komentar").addEventListener("input", e => $("charCount").textContent = e.target.value.length + "/3000");

  function showMessage(message, type) {
    const el = $("formMessage"); el.textContent = message; el.className = "form-message " + type;
  }
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const btn = $("submitBtn");
    if (!form.reportValidity()) return;
    const api = window.SAPA_CONFIG.API_URL;
    if (!api || api.includes("PASTE_URL")) {
      showMessage("Aplikasi belum dikonfigurasi. Silakan hubungi pengelola.", "error"); return;
    }
    const data = {
      action: "submitReport",
      nama: $("nama").value.trim(),
      rw: rw.value,
      rt: rt.value,
      wa: $("wa").value.trim(),
      komentar: $("komentar").value.trim()
    };
    if (data.nama.length < 2 || data.komentar.length < 5) {
      showMessage("Nama atau komentar terlalu singkat.", "error"); return;
    }
    btn.disabled = true; btn.innerHTML = "Mengirim...";
    showMessage("Sedang mengirim laporan...", "info");
    try {
      const response = await fetch(api, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify(data), redirect:"follow"});
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.message || "Laporan gagal dikirim.");
      showMessage("Terima kasih. Laporan berhasil dikirim. Nomor tiket: " + result.ticketId, "success");
      form.reset(); rt.innerHTML = '<option value="">Pilih RW terlebih dahulu</option>'; rt.disabled = true; $("charCount").textContent = "0/3000";
    } catch (err) {
      showMessage(err.message || "Tidak dapat terhubung ke server. Periksa koneksi dan konfigurasi API.", "error");
    } finally { btn.disabled = false; btn.innerHTML = 'Kirim Aspirasi <span>➜</span>'; }
  });
})();