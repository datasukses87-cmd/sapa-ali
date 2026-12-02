/**
 * SAPA ALI V1 — Backend Google Apps Script
 * Database Google Sheets + autentikasi admin utama.
 *
 * INSTALASI:
 * 1. Buat Google Spreadsheet kosong.
 * 2. Extensions > Apps Script, tempel seluruh kode ini.
 * 3. Isi SPREADSHEET_ID di Script Properties (Project Settings).
 * 4. Jalankan setupDatabase() sekali dari editor.
 * 5. Periksa Execution log untuk kredensial admin pertama.
 * 6. Deploy sebagai Web App, Execute as: Me, Who has access: Anyone.
 *
 * CATATAN: URL deployment dimasukkan ke js/config.js pada frontend.
 */

const APP = {
  NAME: 'SAPA ALI',
  SESSION_HOURS: 6,
  SHEETS: {
    LAPORAN: 'LAPORAN',
    ADMIN: 'ADMIN',
    KONFIG: 'KONFIGURASI',
    LOG: 'LOG_AKTIVITAS'
  },
  AREAS: {
    '01':['01','02','03','04'], '02':['05','06','07'],
    '03':['08','09','10','11','12'], '04':['13','14','15','16'],
    '05':['17','18','19'], '06':['20','21','22','23','24'],
    '07':['25','26','27'], '08':['28','29'],
    '09':['30','31','32'], '10':['33','34','35']
  }
};

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    const action = p.action || 'health';
    if (action === 'health') return json_({ok:true, app:APP.NAME, message:'API aktif'});
    if (action === 'getDashboard') {
      requireSession_(p.token);
      return json_(getDashboard_());
    }
    if (action === 'getReports') {
      requireSession_(p.token);
      return json_({ok:true, reports:getReports_()});
    }
    if (action === 'logout') {
      logout_(p.token);
      return json_({ok:true, message:'Logout berhasil'});
    }
    return json_({ok:false, message:'Aksi tidak dikenal.'});
  } catch (err) {
    return json_({ok:false, message:err.message || 'Terjadi kesalahan.'});
  }
}

function doPost(e) {
  try {
    const body = e && e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : {};
    const action = body.action;
    if (action === 'submitReport') return json_(submitReport_(body));
    if (action === 'login') return json_(login_(body));
    if (action === 'logout') { logout_(body.token); return json_({ok:true}); }
    requireSession_(body.token);
    if (action === 'updateReport') return json_(updateReport_(body));
    return json_({ok:false, message:'Aksi tidak dikenal.'});
  } catch (err) {
    return json_({ok:false, message:err.message || 'Terjadi kesalahan.'});
  }
}

function setupDatabase() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Isi Script Property SPREADSHEET_ID dengan ID Google Spreadsheet terlebih dahulu.');
  const ss = SpreadsheetApp.openById(id);
  ensureSheet_(ss, APP.SHEETS.LAPORAN, ['ID Laporan','Tanggal','Waktu','Nama','RW','RT','Nomor WhatsApp','Komentar','Status','Catatan Admin']);
  ensureSheet_(ss, APP.SHEETS.ADMIN, ['ID Admin','Username','Password Hash','Salt','Nama Admin','Role','Status Akun']);
  ensureSheet_(ss, APP.SHEETS.KONFIG, ['RW','Daftar RT']);
  ensureSheet_(ss, APP.SHEETS.LOG, ['Tanggal','Waktu','Username','Aktivitas','Keterangan']);
  const cfg = ss.getSheetByName(APP.SHEETS.KONFIG);
  if (cfg.getLastRow() <= 1) {
    Object.keys(APP.AREAS).forEach(rw => cfg.appendRow(['RW '+rw, APP.AREAS[rw].map(rt=>'RT '+rt).join(', ')]));
  }
  const adminSheet = ss.getSheetByName(APP.SHEETS.ADMIN);
  if (adminSheet.getLastRow() <= 1) {
    const username = 'admin';
    const password = randomPassword_();
    const salt = Utilities.getUuid();
    adminSheet.appendRow([Utilities.getUuid(), username, hashPassword_(password,salt), salt, 'Admin Utama', 'SUPER_ADMIN', 'AKTIF']);
    Logger.log('SAPA ALI — KREDENSIAL ADMIN PERTAMA');
    Logger.log('Username: ' + username);
    Logger.log('Password sementara: ' + password);
    Logger.log('Simpan password ini. Setelah login, ganti melalui pengaturan admin (fitur penggantian password perlu ditambahkan pada versi berikutnya).');
  }
  [APP.SHEETS.LAPORAN,APP.SHEETS.ADMIN,APP.SHEETS.KONFIG,APP.SHEETS.LOG].forEach(name=>{
    const sh=ss.getSheetByName(name); sh.setFrozenRows(1); sh.getRange(1,1,1,sh.getLastColumn()).setFontWeight('bold').setBackground('#c91525').setFontColor('#ffffff');
    sh.autoResizeColumns(1,sh.getLastColumn());
  });
  Logger.log('Database SAPA ALI berhasil disiapkan: ' + ss.getUrl());
  return 'Database SAPA ALI berhasil disiapkan.';
}

function submitReport_(data) {
  const nama = cleanText_(data.nama,100);
  const rw = String(data.rw || '').padStart(2,'0');
  const rt = String(data.rt || '').padStart(2,'0');
  const wa = cleanText_(data.wa,20);
  const komentar = cleanText_(data.komentar,3000);
  if (nama.length < 2) throw new Error('Nama lengkap wajib diisi.');
  if (!APP.AREAS[rw] || APP.AREAS[rw].indexOf(rt) === -1) throw new Error('Kombinasi RW dan RT tidak valid.');
  if (komentar.length < 5) throw new Error('Komentar minimal 5 karakter.');
  if (wa && !/^[0-9+()\-\s]{8,20}$/.test(wa)) throw new Error('Format nomor WhatsApp tidak valid.');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const sh = sheet_(APP.SHEETS.LAPORAN);
    const now = new Date(), tz = Session.getScriptTimeZone();
    const id = 'SA-' + Utilities.formatDate(now,tz,'yyyyMMdd') + '-' + Utilities.getUuid().slice(0,6).toUpperCase();
    sh.appendRow([id,Utilities.formatDate(now,tz,'dd/MM/yyyy'),Utilities.formatDate(now,tz,'HH:mm:ss'),nama,rw,rt,wa,komentar,'BARU','']);
    log_('MASYARAKAT','Laporan baru '+id);
    return {ok:true,ticketId:id,message:'Laporan berhasil dikirim.'};
  } finally { lock.releaseLock(); }
}

function login_(data) {
  const username = cleanText_(data.username,60);
  const password = String(data.password || '');
  if (!username || !password) throw new Error('Username dan password wajib diisi.');
  const rows = sheet_(APP.SHEETS.ADMIN).getDataRange().getValues();
  for (let i=1;i<rows.length;i++) {
    const r=rows[i];
    if (String(r[1])===username && String(r[6]).toUpperCase()==='AKTIF') {
      if (hashPassword_(password,String(r[3])) !== String(r[2])) break;
      const token=Utilities.getUuid()+Utilities.getUuid();
      CacheService.getScriptCache().put('sapa_session_'+token,JSON.stringify({username:r[1],name:r[4],role:r[5]}),APP.SESSION_HOURS*3600);
      log_(username,'Login admin');
      return {ok:true,token:token,adminName:r[4] || 'Administrator'};
    }
  }
  throw new Error('Username atau password salah.');
}

function requireSession_(token) {
  if (!token) throw new Error('Sesi tidak ditemukan. Silakan login kembali.');
  const raw=CacheService.getScriptCache().get('sapa_session_'+token);
  if (!raw) throw new Error('Sesi berakhir. Silakan login kembali.');
  const session=JSON.parse(raw);
  if (session.role!=='SUPER_ADMIN') throw new Error('Akses tidak diizinkan.');
  return session;
}

function logout_(token) {
  if (token) CacheService.getScriptCache().remove('sapa_session_'+token);
}

function getDashboard_() {
  const reports=getReports_(), byRw={}, byStatus={BARU:0,DIVERIFIKASI:0,DIPROSES:0,SELESAI:0,DITOLAK:0};
  for(let i=1;i<=10;i++) byRw[String(i).padStart(2,'0')]=0;
  reports.forEach(r=>{const rw=String(r.rw).padStart(2,'0');byRw[rw]=(byRw[rw]||0)+1;byStatus[r.status]=(byStatus[r.status]||0)+1;});
  return {ok:true,stats:{total:reports.length,baru:byStatus.BARU||0,diproses:byStatus.DIPROSES||0,selesai:byStatus.SELESAI||0},byRw:byRw,byStatus:byStatus};
}

function getReports_() {
  const sh=sheet_(APP.SHEETS.LAPORAN), values=sh.getDataRange().getValues();
  if(values.length<2)return [];
  return values.slice(1).filter(r=>r[0]).reverse().map(r=>({
    id:String(r[0]),tanggal:String(r[1]),waktu:String(r[2]),nama:String(r[3]),rw:String(r[4]),rt:String(r[5]),
    wa:String(r[6]||''),komentar:String(r[7]||''),status:String(r[8]||'BARU'),catatanAdmin:String(r[9]||'')
  }));
}

function updateReport_(data) {
  const id=cleanText_(data.id,80), status=String(data.status||'');
  const allowed=['BARU','DIVERIFIKASI','DIPROSES','SELESAI','DITOLAK'];
  if(!id || allowed.indexOf(status)===-1) throw new Error('Data perubahan tidak valid.');
  const sh=sheet_(APP.SHEETS.LAPORAN), values=sh.getDataRange().getValues();
  for(let i=1;i<values.length;i++) if(String(values[i][0])===id) {
    sh.getRange(i+1,9).setValue(status);
    sh.getRange(i+1,10).setValue(cleanText_(data.catatanAdmin,2000));
    log_('ADMIN','Ubah '+id+' menjadi '+status);
    return {ok:true,message:'Laporan berhasil diperbarui.'};
  }
  throw new Error('Laporan tidak ditemukan.');
}

function ensureSheet_(ss,name,headers) {
  let sh=ss.getSheetByName(name); if(!sh)sh=ss.insertSheet(name);
  if(sh.getLastRow()===0)sh.appendRow(headers);
  return sh;
}
function sheet_(name) {
  const id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if(!id)throw new Error('SPREADSHEET_ID belum dikonfigurasi.');
  const sh=SpreadsheetApp.openById(id).getSheetByName(name);
  if(!sh)throw new Error('Sheet '+name+' belum tersedia. Jalankan setupDatabase().');
  return sh;
}
function cleanText_(value,max) {
  return String(value==null?'':value).replace(/[<>]/g,'').trim().slice(0,max);
}
function hashPassword_(password,salt) {
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(salt)+'|'+String(password),Utilities.Charset.UTF_8);
  return bytes.map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');
}
function randomPassword_() {
  return Utilities.getUuid().replace(/-/g,'')+'A9!';
}
function log_(username,activity) {
  try { const now=new Date(),tz=Session.getScriptTimeZone();sheet_(APP.SHEETS.LOG).appendRow([Utilities.formatDate(now,tz,'dd/MM/yyyy'),Utilities.formatDate(now,tz,'HH:mm:ss'),username,activity,'']); } catch(err) {}
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}