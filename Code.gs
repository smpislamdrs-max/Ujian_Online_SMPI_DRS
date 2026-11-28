// =====================================================================
// DATABASE & FOLDER GAMBAR DIBUAT OTOMATIS (auto-provisioning)
// ---------------------------------------------------------------------
// Saat pertama dijalankan, Code.gs otomatis:
//  1. Membuat Google Spreadsheet "DB CBT Online" lengkap dengan 5 sheet
//     dan baris header: User_DB, Jadwal_DB, Bank_Soal, Hasil_Ujian, Konfigurasi.
//  2. Membuat folder Google Drive "CBT_ASSETS" dengan subfolder:
//     gambar_soal, foto_user, logo_sekolah.
//
// SPREADSHEET_ID di bawah BOLEH DIKOSONGKAN ("") -> spreadsheet baru dibuat
// otomatis saat aplikasi pertama dipakai. Jika diisi (spreadsheet lama berisi
// data), data lama TIDAK ditimpa; hanya sheet/header yang belum ada yang dibuat.
// ID hasil pembuatan disimpan di ScriptProperties, jadi tidak dibuat ulang.
// =====================================================================
const SPREADSHEET_ID = "1jiScvCplTlD2Smnzp7etbsx-83hBxkdj3RxbwouaVXc";

const DB_NAME = "DB CBT Online";
const DRIVE_ROOT_FOLDER = "CBT_ASSETS";

// Definisi sheet database: nama persis + urutan kolom header baris 1
const DB_SHEETS = [
  { name: "User_DB",     headers: ["Username","Nama","Role","Password","Kelas","Tugas","Foto","Ruang"] },
  { name: "Jadwal_DB",   headers: ["ID","Mapel","Kelas","Mulai","Selesai","Token","Status","Durasi"] },
  { name: "Bank_Soal",   headers: ["ID","Mapel","Tipe","Gambar","Pertanyaan","OpsiA","OpsiB","OpsiC","OpsiD","OpsiE","Kunci","Kelas","JawabanEssay"] },
  { name: "Hasil_Ujian", headers: ["Waktu","Nama","Kelas","Mapel","Token","Nilai","Status","TotalSoal","Dijawab","Benar","DetailJawaban"] },
  { name: "Konfigurasi", headers: ["Judul","Logo","WarnaMenu","WarnaSidebar","AlamatSekolah","LinkUjian","JudulKartu"] }
];

// Subfolder gambar di dalam CBT_ASSETS (prop ScriptProperties, nama folder)
const FOLDER_MAP = [
  { prop: "FOLDER_SOAL_ID",  name: "gambar_soal"  },
  { prop: "FOLDER_FOTO_ID",  name: "foto_user"    },
  { prop: "FOLDER_LOGO_ID",  name: "logo_sekolah" }
];

// Batas ukuran upload gambar (2 MB) — divalidasi di client maupun server
const MAX_FILE_BYTES = 2 * 1024 * 1024;

// Daftar fungsi yang BOLEH dipanggil dari halaman web (mode fetch / GitHub Pages).
// Selain daftar ini ditolak demi keamanan.
const WEB_ALLOWED_FUNCTIONS = [
  "prosesLogin", "getDashboardData", "getUserList", "simpanUser", "updateUser", "hapusUser",
  "getJadwalList", "ambilDataJadwal", "hapusJadwalUjian", "simpanJadwalUjian",
  "updateJadwalEksistingCBT", "simpanJadwalBaruCBT",
  "uploadGambarDrive", "simpanSoalManual", "updateSoalManual", "getSoalSiswa",
  "ambilDataBankSoal", "hapusButirSoalTeks", "hapusPaketSoalTeks",
  "salinButirSoalTeks", "salinPaketSoalTeks", "importSoalBulk",
  "submitJawaban", "getHasilUjian", "ambilDataHasilUjianAdmin",
  "getKonfigurasi", "simpanKonfigurasi", "setupOtomatis"
];

// ================= ENTRY POINT WEB (MODE FETCH / HOSTING GITHUB PAGES) =================
// doGet lama tetap dipakai saat halaman dibuka dari dalam editor Apps Script.
// doPost + doOptions dipakai halaman statis (GitHub Pages) via fetch().

function doOptions(e) {
  return ContentService.createTextOutput("")
    .setMimeType(ContentService.MimeType.TEXT)
    .setHeader("Access-Control-Allow-Origin", "*")
    .setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
    .setHeader("Access-Control-Allow-Headers", "Content-Type")
    .setHeader("Access-Control-Max-Age", "86400");
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var fn = payload.fn;
    var args = Array.isArray(payload.args) ? payload.args : [];

    if (!fn || WEB_ALLOWED_FUNCTIONS.indexOf(fn) === -1) {
      return jsonOutput_({ __error: "Fungsi tidak diizinkan atau tidak ditemukan: " + fn });
    }
    var fnRef = (typeof globalThis !== "undefined" && globalThis[fn]) || this[fn];
    if (typeof fnRef !== "function") {
      return jsonOutput_({ __error: "Fungsi tidak ditemukan: " + fn });
    }
    var result = fnRef.apply(null, args);
    return jsonOutput_(result);
  } catch (err) {
    return jsonOutput_({ __error: err.toString() });
  }
}

function jsonOutput_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON)
    .setHeader("Access-Control-Allow-Origin", "*")
    .setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
    .setHeader("Access-Control-Allow-Headers", "Content-Type");
}

// Normalisasi berbagai bentuk link Google Drive menjadi URL gambar lh3.googleusercontent.com
// yang bisa langsung ditampilkan di <img>. Link gambar luar (http/https langsung) dibiarkan.
function normalisasiUrlGambar_(url) {
  var s = (url === null || url === undefined) ? "" : String(url).trim();
  if (s === "") return "";

  // Sudah format lh3 / lh4 / drive thumbnail langsung
  if (/^https?:\/\/(lh3|lh4|lh5)\.googleusercontent\.com\//i.test(s)) return s;

  // Ekstrak ID dari pola Drive yang umum:
  // 1) /file/d/<ID>/view  atau  /file/d/<ID>?usp=sharing
  // 2) ?id=<ID>  (uc?export=view&id=, thumbnail?id=)
  // 3) /drive/folders/<ID> (folder tidak bisa ditampilkan sebagai gambar -> dikembalikan apa adanya)
  var m = s.match(/\/file\/d\/([A-Za-z0-9_\-]+)/) ||
          s.match(/[?&]id=([A-Za-z0-9_\-]+)/);
  if (m && m[1]) {
    return "https://lh3.googleusercontent.com/d/" + m[1];
  }
  return s;
}

// doGet diakses saat URL /exec dibuka langsung di browser.
// Arsitektur GitHub Pages: HALAMAN HTML TIDAK PERLU ADA di Apps Script —
// backend cukup Code.gs ini; halaman statis di GitHub Pages memanggil doPost.
// Bila file 'Index.html' tidak ada, tampilkan pesan sederhana (bukan error 500).
function doGet() {
  try {
    if (typeof HtmlService !== "undefined") {
      return HtmlService.createHtmlOutputFromFile('Index')
          .setTitle('CBT Online - Ujian Sekolah')
          .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
          .addMetaTag('viewport', 'width=device-width, initial-scale=1');
    }
    throw new Error("HtmlService tidak tersedia");
  } catch (err) {
    return ContentService.createTextOutput(
        "Backend CBT Online aktif. Halaman ujian dibuka dari GitHub Pages; " +
        "endpoint API dipanggil lewat POST ke URL /exec ini.")
      .setMimeType(ContentService.MimeType.TEXT)
      .setHeader("Access-Control-Allow-Origin", "*");
  }
}

// ================= AUTO-PROVISIONING DATABASE SHEETS =================
var _ssCache = null;

function getSheets() {
  return getDatabase_();
}

// Resolusi spreadsheet: ScriptProperties (hasil auto-create) -> konstanta
// SPREADSHEET_ID -> buat spreadsheet baru bila keduanya tidak dapat dibuka.
function getDatabase_() {
  if (_ssCache) return _ssCache;
  var props = PropertiesService.getScriptProperties();
  var kandidat = [];
  var propId = (props.getProperty("DB_SPREADSHEET_ID") || "").trim();
  var constId = (typeof SPREADSHEET_ID !== "undefined" && SPREADSHEET_ID)
    ? String(SPREADSHEET_ID).trim() : "";
  if (propId) kandidat.push(propId);
  if (constId && kandidat.indexOf(constId) === -1) kandidat.push(constId);

  var ss = null;
  for (var i = 0; i < kandidat.length; i++) {
    try {
      ss = SpreadsheetApp.openById(kandidat[i]);
      break;
    } catch (err) {
      ss = null;
    }
  }
  if (!ss) ss = buatDatabaseBaru_(props);
  ensureSheets_(ss, props);
  _ssCache = ss;
  return ss;
}

// Buat spreadsheet baru + rename sheet default ke sheet pertama pada spec.
function buatDatabaseBaru_(props) {
  var ss = SpreadsheetApp.create(DB_NAME);
  var defaultSheet = ss.getSheetByName("Sheet1");
  if (defaultSheet) defaultSheet.setName(DB_SHEETS[0].name);
  props.setProperty("DB_SPREADSHEET_ID", ss.getId());
  return ss;
}

// Pastikan semua sheet + header ada; data baris lama TIDAK pernah ditimpa.
function ensureSheets_(ss, props) {
  if (props.getProperty("DB_READY") === "1") return;
  for (var i = 0; i < DB_SHEETS.length; i++) {
    var spec = DB_SHEETS[i];
    var sh = ss.getSheetByName(spec.name);
    if (!sh) sh = ss.insertSheet(spec.name);
    if (sh.getLastRow() === 0) sh.appendRow(spec.headers);
  }
  props.setProperty("DB_READY", "1");
}

// ================= AUTO-PROVISIONING FOLDER DRIVE =================
function getFolderById_(id) {
  try {
    if (!id) return null;
    return DriveApp.getFolderById(id);
  } catch (e) {
    return null;
  }
}

// Cari folder induk + subfolder berdasarkan ID tersimpan -> nama -> buat baru.
function provisionFolders_() {
  var props = PropertiesService.getScriptProperties();

  var root = getFolderById_(props.getProperty("FOLDER_ROOT_ID"));
  if (!root) {
    var cariRoot = DriveApp.getFoldersByName(DRIVE_ROOT_FOLDER);
    if (cariRoot.hasNext()) root = cariRoot.next();
    else root = DriveApp.createFolder(DRIVE_ROOT_FOLDER);
    props.setProperty("FOLDER_ROOT_ID", root.getId());
  }

  var subs = {};
  for (var i = 0; i < FOLDER_MAP.length; i++) {
    var entri = FOLDER_MAP[i];
    var folder = getFolderById_(props.getProperty(entri.prop));
    if (!folder) {
      var cariSub = root.getFoldersByName(entri.name);
      if (cariSub.hasNext()) folder = cariSub.next();
      else folder = root.createFolder(entri.name);
      props.setProperty(entri.prop, folder.getId());
    }
    subs[entri.name] = folder;
  }
  return { root: root, subs: subs };
}

// ================= LOGIN & AUTH =================
function prosesLogin(username, password, token, isGuru) {
  const ss = getSheets();
  const userSheet = ss.getSheetByName("User_DB");
  const userData = userSheet.getDataRange().getValues();
  
  let userFound = null;
  for(let i = 1; i < userData.length; i++) {
    if(userData[i][0].toString() === username && userData[i][3].toString() === password) {
      userFound = {
        username: userData[i][0],
        nama: userData[i][1],
        role: userData[i][2],
        kelas: userData[i][4],
        tugas: userData[i][5],
        foto: userData[i][6] || 'https://via.placeholder.com/150',
        ruang: userData[i][7] || ""
      };
      break;
    }
  }
  
  if (!userFound) return { status: "error", msg: "Username atau Password salah!" };
  
  if (isGuru) {
    if (userFound.role.toLowerCase() !== "guru" && userFound.role.toLowerCase() !== "admin") {
      return { status: "error", msg: "Anda tidak memiliki akses sebagai Guru/Admin!" };
    }
    return { status: "success", role: "admin", user: userFound };
  } else {
    if (userFound.role.toLowerCase() !== "siswa") {
      return { status: "error", msg: "Akses Siswa ditolak!" };
    }
    
    const jadwalSheet = ss.getSheetByName("Jadwal_DB");
    const jadwalData = jadwalSheet.getDataRange().getDisplayValues(); 
    let jadwalFound = null;
    
    const sekarang = new Date();
    const waktuSekarangWIB = new Date(sekarang.toLocaleString("en-US", {timeZone: "Asia/Jakarta"}));
    
    for(let i = 1; i < jadwalData.length; i++) {
      let mentahMulai = jadwalData[i][3].toString().replace(/-/g, "/");
      let mentahSelesai = jadwalData[i][4].toString().replace(/-/g, "/");
      
      let waktuMulai = new Date(mentahMulai);
      let waktuSelesai = new Date(mentahSelesai);
      let stringMulai = jadwalData[i][3].toString();
      
      if(jadwalData[i][5].toString() === token && 
         jadwalData[i][2].toString() === userFound.kelas && 
         jadwalData[i][6].toString() === "Aktif") {
        
        if (waktuSekarangWIB < waktuMulai) {
          return { status: "error", msg: "Ujian belum dimulai! Jadwal ujian ini adalah pada: " + stringMulai + " WIB" };
        }
        if (waktuSekarangWIB > waktuSelesai) {
          return { status: "error", msg: "Waktu ujian untuk jadwal ini telah berakhir!" };
        }
        
        // --- BAGIAN YANG DIPERBAIKI (MEMBERSIHKAN DARI KATA 'MENIT') ---
        let mentahTimer = jadwalData[i][7] ? jadwalData[i][7].toString() : "";
        let angkaTimer = mentahTimer.replace(/[^0-9]/g, ""); // Filter: Ambil angka saja
        let durasiFinal = parseInt(angkaTimer) || 30;       // Jadikan angka murni, jika gagal pakai 30

        jadwalFound = {
          id: jadwalData[i][0],
          mapel: jadwalData[i][1],
          kelas: jadwalData[i][2],
          timer: durasiFinal, 
          durasi: durasiFinal,
          waktuSelesai: jadwalData[i][4].toString() // Batas akhir jadwal (untuk perhitungan otomatis berhenti)
        };
        break;
        // -------------------------------------------------------------
      }
    }
    
    if(!jadwalFound) return { status: "error", msg: "Token salah atau Ujian belum aktif/salah kelas!" };
    return { status: "success", role: "siswa", user: userFound, jadwal: jadwalFound };
  }
}

// ================= DASHBOARD DATA =================
function getDashboardData() {
  const ss = getSheets();
  const users = ss.getSheetByName("User_DB").getLastRow() - 1;
  const jadwal = ss.getSheetByName("Jadwal_DB").getLastRow() - 1;
  const soal = ss.getSheetByName("Bank_Soal").getLastRow() - 1;
  
  const hasilData = ss.getSheetByName("Hasil_Ujian").getDataRange().getValues();
  let siswaAktif = 0;
  for(let i = 1; i < hasilData.length; i++) {
    if(hasilData[i][6] === "Mengerjakan") siswaAktif++;
  }
  
  return { totalUser: users, siswaAktif: siswaAktif, totalJadwal: jadwal, totalSoal: soal };
}

// ================= MANAJEMEN USER =================
function getUserList() {
  return getSheets().getSheetByName("User_DB").getDataRange().getValues().slice(1);
}

function simpanUser(data) {
  const sheet = getSheets().getSheetByName("User_DB");
  sheet.appendRow([data.username, data.nama, data.role, data.password, data.kelas, data.tugas, data.foto, data.ruang || ""]);
  return true;
}

function updateUser(oldUsername, data) {
  const sheet = getSheets().getSheetByName("User_DB");
  const values = sheet.getDataRange().getValues();
  
  for (let i = 1; i < values.length; i++) {
    if (values[i][0].toString() === oldUsername.toString()) {
      let row = i + 1;
      let fotoFinal = data.foto ? data.foto : values[i][6];
      let ruangFinal = data.ruang ? data.ruang : (values[i][7] || "");
      sheet.getRange(row, 1, 1, 8).setValues([[
        data.username, data.nama, data.role, data.password, data.kelas, data.tugas, fotoFinal, ruangFinal
      ]]);
      return { status: "success", msg: "Data user berhasil diperbarui!" };
    }
  }
  return { status: "error", msg: "User tidak ditemukan!" };
}

function hapusUser(username) {
  const sheet = getSheets().getSheetByName("User_DB");
  const data = sheet.getDataRange().getValues();
  for(let i = 1; i < data.length; i++) {
    if(data[i][0].toString() === username) {
      sheet.deleteRow(i + 1);
      return true;
    }
  }
  return false;
}

// ================= MANAJEMEN JADWAL =================
function getJadwalList() {
  return getSheets().getSheetByName("Jadwal_DB").getDataRange().getValues().slice(1);
}

function ambilDataJadwal() {
  try {
    var ss = getSheets();
    var sheet = ss.getSheetByName("Jadwal_DB");
    if (!sheet) return [];
    var data = sheet.getDataRange().getValues();
    if (data.length <= 1) return [];
    
    var dataBersih = [];
    for (var i = 1; i < data.length; i++) {
      var baris = data[i];
      var waktuMulaiTeks = (baris[3] instanceof Date) ? Utilities.formatDate(baris[3], ss.getSpreadsheetTimeZone(), "yyyy-MM-dd HH:mm") : baris[3].toString();
      var waktuSelesaiTeks = (baris[4] instanceof Date) ? Utilities.formatDate(baris[4], ss.getSpreadsheetTimeZone(), "yyyy-MM-dd HH:mm") : baris[4].toString();
      
      dataBersih.push([
        baris[0], baris[1], baris[2], waktuMulaiTeks, waktuSelesaiTeks, baris[5], baris[6], baris[7]
      ]);
    }
    return dataBersih;
  } catch(e) {
    return [];
  }
}

function hapusJadwalUjian(idJadwal) {
  try {
    var sheet = getSheets().getSheetByName("Jadwal_DB");
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (data[i][0].toString() === idJadwal.toString()) {
        sheet.deleteRow(i + 1);
        return true;
      }
    }
    return false;
  } catch(e) {
    return false;
  }
}

// --- TAMBAHKAN DUA FUNGSI BARU DI BAWAH INI ---

// 1. Fungsi untuk Menyimpan (Buat Baru ATAU Edit) Jadwal Ujian
function simpanJadwalUjian(idJadwal, mapel, kelas, mulai, selesai, token, durasi) {
  try {
    var ss = getSheets();
    var sheet = ss.getSheetByName("Jadwal_DB");
    var data = sheet.getDataRange().getValues();
    
    // Pastikan durasi yang masuk adalah angka murni
    var durasiAngka = parseInt(durasi.toString().replace(/[^0-9]/g, "")) || 30;
    
    // Cek apakah ini EDIT (idJadwal adaisinya) atau BUAT BARU (idJadwal kosong)
    if (idJadwal && idJadwal.toString().trim() !== "") {
      // MODE EDIT: Cari baris berdasarkan ID Jadwal
      for (var i = 1; i < data.length; i++) {
        if (data[i][0].toString().trim() === idJadwal.toString().trim()) {
          var barisKe = i + 1;
          sheet.getRange(barisKe, 2).setValue(mapel);        // Kolom B: Mapel
          sheet.getRange(barisKe, 3).setValue(kelas);        // Kolom C: Kelas
          sheet.getRange(barisKe, 4).setValue(mulai);        // Kolom D: Mulai
          sheet.getRange(barisKe, 5).setValue(selesai);      // Kolom E: Selesai
          sheet.getRange(barisKe, 6).setValue(token);        // Kolom F: Token
          sheet.getRange(barisKe, 7).setValue("Aktif");      // Kolom G: Status
          sheet.getRange(barisKe, 8).setValue(durasiAngka);  // Kolom H: Timer / Durasi
          return { status: "success", msg: "Jadwal berhasil diperbarui!" };
        }
      }
    } else {
      // MODE BUAT BARU: Generasi ID Baru
      var idBaru = "JDW-" + Math.floor(1000 + Math.random() * 9000);
      sheet.appendRow([idBaru, mapel, kelas, mulai, selesai, token, "Aktif", durasiAngka]);
      return { status: "success", msg: "Jadwal baru berhasil dibuat!" };
    }
    
    return { status: "error", msg: "ID Jadwal tidak ditemukan!" };
  } catch(e) {
    return { status: "error", msg: "Gagal menyimpan: " + e.toString() };
  }
}

// FUNGSI PENYELESAI "PROSES..." GANTUNG
function updateJadwalEksistingCBT(idJadwal, dataJadwal) {
  try {
    var ss = getSheets();
    var sheet = ss.getSheetByName("Jadwal_DB");
    var data = sheet.getDataRange().getValues();
    
    var durasiAngka = parseInt(dataJadwal.durasi.toString().replace(/[^0-9]/g, "")) || 90;
    
    for (var i = 1; i < data.length; i++) {
      if (data[i][0].toString().trim() === idJadwal.toString().trim()) {
        var barisKe = i + 1;
        sheet.getRange(barisKe, 2).setValue(dataJadwal.mapel);        // Kolom B
        sheet.getRange(barisKe, 3).setValue(dataJadwal.kelasSiswa);   // Kolom C
        sheet.getRange(barisKe, 4).setValue(dataJadwal.waktuMulai);   // Kolom D
        sheet.getRange(barisKe, 5).setValue(dataJadwal.waktuSelesai); // Kolom E
        sheet.getRange(barisKe, 6).setValue(dataJadwal.token);        // Kolom F
        sheet.getRange(barisKe, 7).setValue("Aktif");                 // Kolom G
        sheet.getRange(barisKe, 8).setValue(durasiAngka);             // Kolom H (Durasi)
        
        return { success: true };
      }
    }
    return { success: false, error: "ID Jadwal tidak ditemukan di Spreadsheet!" };
  } catch(e) {
    return { success: false, error: e.toString() };
  }
}

function simpanJadwalBaruCBT(dataJadwal) {
  try {
    var ss = getSheets();
    var sheet = ss.getSheetByName("Jadwal_DB");
    var durasiAngka = parseInt(dataJadwal.durasi.toString().replace(/[^0-9]/g, "")) || 90;
    
    sheet.appendRow([
      dataJadwal.idJadwal,
      dataJadwal.mapel,
      dataJadwal.kelasSiswa,
      dataJadwal.waktuMulai,
      dataJadwal.waktuSelesai,
      dataJadwal.token,
      "Aktif",
      durasiAngka
    ]);
    return { success: true };
  } catch(e) {
    return { success: false, error: e.toString() };
  }
}

// ================= BANK SOAL =================

// 1. FUNGSI UPLOAD GAMBAR KE GOOGLE DRIVE
function uploadGambarDrive(base64Data, namaFile, jenisFolder) {
  try {
    var splitBase = String(base64Data).split(",");
    var contentType = splitBase[0].split(";")[0].replace("data:", "");
    if (!/^image\//.test(contentType)) {
      throw new Error("File yang diizinkan hanya gambar (JPG/PNG/WebP/GIF).");
    }
    var fileData = Utilities.base64Decode(splitBase[1]);

    // Validasi server: maksimal 2 MB setelah decode
    if (fileData.length === 0) throw new Error("File gambar kosong.");
    if (fileData.length > MAX_FILE_BYTES) {
      throw new Error("Ukuran gambar melebihi batas maksimal 2 MB (" +
        (fileData.length / 1024 / 1024).toFixed(2) + " MB). Silakan kompres terlebih dahulu.");
    }

    // Rapikan nama file + pastikan ekstensi sesuai mime
    var ext = contentType === "image/png" ? ".png" :
              contentType === "image/webp" ? ".webp" :
              contentType === "image/gif" ? ".gif" : ".jpg";
    var namaBersih = String(namaFile || "gambar").replace(/[^\w\-.]/g, "_")
                      .replace(/\.(png|jpe?g|webp|gif|jpg)$/i, "") + ext;

    var blob = Utilities.newBlob(fileData, contentType, namaBersih);

    // Folder dibuat otomatis (jika belum ada): CBT_ASSETS + subfolder.
    // Jenis yang dipakai frontend: "gambar_soal", "foto_user", "logo_sekolah".
    var folders = provisionFolders_();
    var petaJenisFolder = {
      "gambar_soal": folders.subs.gambar_soal,
      "foto_user": folders.subs.foto_user,
      "logo_sekolah": folders.subs.logo_sekolah
    };
    var targetFolder = petaJenisFolder[jenisFolder] || folders.subs.gambar_soal;

    // Simpan file di folder target dan bagikan ke siapa pun yang memiliki tautan
    var file = targetFolder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    // Format tautan tampil: https://lh3.googleusercontent.com/d/<FILE_ID>
    return "https://lh3.googleusercontent.com/d/" + file.getId();
  } catch (err) {
    throw new Error("Gagal mengunggah gambar ke Drive: " + err.toString());
  }
}

// 2. FUNGSI SIMPAN SOAL BARU (DIBETULKAN UNTUK GAMBAR)
function simpanSoalManual(data) {
  try {
    const sheet = getSheets().getSheetByName("Bank_Soal");
    const id = "SOAL-" + Math.floor(1000 + Math.random() * 9000);

    // Normalkan tipe: terima "PG", "Pilihan Ganda", "Essay", "Esai", "Uraian"
    var tipeMentah = String(data.tipe || "PG").trim().toLowerCase();
    var tipeFinal = (tipeMentah === "essay" || tipeMentah.indexOf("esai") >= 0 ||
                     tipeMentah.indexOf("uraian") >= 0) ? "Essay" : "PG";

    sheet.appendRow([
      id,                          // Kolom A: ID
      data.mapel || "",            // Kolom B: Mapel
      tipeFinal,                   // Kolom C: Tipe
      normalisasiUrlGambar_(data.gambar || ""),  // Kolom D: Gambar (URL Drive)
      data.pertanyaan || "",       // Kolom E: Pertanyaan
      data.opsiA || "",            // Kolom F: Opsi A
      data.opsiB || "",            // Kolom G: Opsi B
      data.opsiC || "",            // Kolom H: Opsi C
      data.opsiD || "",            // Kolom I: Opsi D
      data.opsiE || "",            // Kolom J: Opsi E
      data.kunci || "",            // Kolom K: Kunci
      data.kelas || "",            // Kolom L: Kelas
      data.jawabanEssay || data.essay || ""      // Kolom M: Essay
    ]);
    return { success: true, msg: "Soal berhasil ditambahkan!" };
  } catch(e) {
    return { success: false, error: e.toString() };
  }
}

// 3. FUNGSI EDIT / UPDATE SOAL EKSISTING (BARU)
function updateSoalManual(data) {
  try {
    const sheet = getSheets().getSheetByName("Bank_Soal");
    const allData = sheet.getDataRange().getValues();
    
    let targetRow = -1;

    // Cari baris berdasarkan rowNum jika ada, atau cari berdasarkan ID Soal
    if (data.rowNum && parseInt(data.rowNum) > 1) {
      targetRow = parseInt(data.rowNum);
    } else if (data.id) {
      for (let i = 1; i < allData.length; i++) {
        if (allData[i][0].toString().trim() === data.id.toString().trim()) {
          targetRow = i + 1;
          break;
        }
      }
    }

    if (targetRow <= 1) {
      return { success: false, error: "Baris data soal tidak ditemukan!" };
    }

    // Update data di sheet
    sheet.getRange(targetRow, 2).setValue(data.mapel);
    var tipeMentahU = String(data.tipe || "PG").trim().toLowerCase();
    var tipeFinalU = (tipeMentahU === "essay" || tipeMentahU.indexOf("esai") >= 0 ||
                       tipeMentahU.indexOf("uraian") >= 0) ? "Essay" : "PG";
    sheet.getRange(targetRow, 3).setValue(tipeFinalU);
    
    // Jika ada gambar baru diupload/ ditempel, update Kolom D (link Drive dinormalisasi).
    // Jika tidak ada gambar baru, pertahankan gambar lama.
    if (data.gambar && data.gambar !== "") {
      sheet.getRange(targetRow, 4).setValue(normalisasiUrlGambar_(data.gambar));
    }

    sheet.getRange(targetRow, 5).setValue(data.pertanyaan);
    sheet.getRange(targetRow, 6).setValue(data.opsiA);
    sheet.getRange(targetRow, 7).setValue(data.opsiB);
    sheet.getRange(targetRow, 8).setValue(data.opsiC);
    sheet.getRange(targetRow, 9).setValue(data.opsiD);
    sheet.getRange(targetRow, 10).setValue(data.opsiE);
    sheet.getRange(targetRow, 11).setValue(data.kunci);
    sheet.getRange(targetRow, 12).setValue(data.kelas);
    sheet.getRange(targetRow, 13).setValue(data.jawabanEssay || data.essay || "");

    return { success: true, msg: "Soal berhasil diperbarui!" };
  } catch(e) {
    return { success: false, error: e.toString() };
  }
}

function getSoalSiswa(mapel, kelas) {
  const data = getSheets().getSheetByName("Bank_Soal").getDataRange().getValues();
  let listSoal = [];
  for(let i = 1; i < data.length; i++) {
    if(data[i][1].toString().trim() === mapel.toString().trim() && data[i][11].toString().trim() === kelas.toString().trim()) {
      listSoal.push({
        id: data[i][0], mapel: data[i][1], tipe: data[i][2], gambar: data[i][3],
        pertanyaan: data[i][4], opsiA: data[i][5], opsiB: data[i][6], opsiC: data[i][7],
        opsiD: data[i][8], opsiE: data[i][9]
      });
    }
  }
  return listSoal;
}

function ambilDataBankSoal() {
  try {
    const sheet = getSheets().getSheetByName("Bank_Soal");
    if (!sheet) return {};
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return {}; 

    let paketSoal = {};
    for (let i = 1; i < data.length; i++) {
      let row = data[i];
      let idSoal = row[0].toString();
      let mapel = row[1].toString();
      let tipeRaw = row[2].toString();
      let gambar = row[3].toString();
      let pertanyaan = row[4].toString();
      let opsiA = row[5].toString();
      let opsiB = row[6].toString();
      let opsiC = row[7].toString();
      let opsiD = row[8].toString();
      let opsiE = row[9].toString();
      let kunci = row[10].toString();
      let kelas = row[11].toString();

      if (!mapel || !kelas) continue;
      let tipeTerpilih = (tipeRaw === "PG" || tipeRaw.includes("Pilihan Ganda")) ? "PG" : "Essay";
      let key = mapel + " | " + kelas;

      if (!paketSoal[key]) {
        paketSoal[key] = { mapel: mapel, kelas: kelas, daftarSoal: [] };
      }
      paketSoal[key].daftarSoal.push({
        rowNum: i + 1, id: idSoal, tipe: tipeTerpilih, gambar: gambar, pertanyaan: pertanyaan,
        opsi: [opsiA, opsiB, opsiC, opsiD, opsiE], kunci: kunci
      });
    }
    return paketSoal;
  } catch (e) {
    return { error: e.toString() };
  }
}

function hapusButirSoalTeks(rowNum) {
  try {
    getSheets().getSheetByName("Bank_Soal").deleteRow(parseInt(rowNum));
    return { success: true };
  } catch (e) { return { success: false, error: e.toString() }; }
}

function hapusPaketSoalTeks(mapel, kelas) {
  try {
    const sheet = getSheets().getSheetByName("Bank_Soal");
    const data = sheet.getDataRange().getValues();
    for (let i = data.length - 1; i >= 1; i--) {
      if (data[i][1] == mapel && data[i][11] == kelas) {
        sheet.deleteRow(i + 1);
      }
    }
    return { success: true };
  } catch (e) { return { success: false, error: e.toString() }; }
}

function salinButirSoalTeks(rowNum) {
  try {
    const sheet = getSheets().getSheetByName("Bank_Soal");
    const dataRow = sheet.getRange(rowNum, 1, 1, 13).getValues()[0];
    dataRow[0] = "SOAL_" + Math.floor(Math.random() * 100000);
    dataRow[4] = "[SALINAN] " + dataRow[4];
    sheet.appendRow(dataRow);
    return { success: true };
  } catch (e) { return { success: false, error: e.toString() }; }
}

function salinPaketSoalTeks(mapelAsal, kelasAsal, mapelBaru, kelasBaru) {
  try {
    const sheet = getSheets().getSheetByName("Bank_Soal");
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (data[i][1] == mapelAsal && data[i][11] == kelasAsal) {
        let rowData = [...data[i]];
        rowData[0] = "SOAL_" + Math.floor(Math.random() * 100000);
        rowData[1] = mapelBaru;
        rowData[11] = kelasBaru;
        sheet.appendRow(rowData);
      }
    }
    return { success: true };
  } catch (e) { return { success: false, error: e.toString() }; }
}

// ================= PERBAIKAN: FUNGSI SUBMIT JAWABAN & HITUNG NILAI =================
function submitJawaban(nama, kelas, mapel, jawabanSiswa, alasan) {
  try {
    const ss = getSheets();
    const sheet = ss.getSheetByName("Hasil_Ujian");
    
    // 1. Ambil Data dari Bank Soal untuk Kalkulasi & Urutan Nomor
    const soalData = ss.getSheetByName("Bank_Soal").getDataRange().getValues();
    let totalSoal = 0;
    let soalDijawab = 0;
    let benar = 0;
    let totalPG = 0;        // Hanya menghitung soal tipe Pilihan Ganda
    let arrayJawabanRapi = []; // Menampung teks jawaban dengan nomor urut
    
    for(let i = 1; i < soalData.length; i++) {
      // Filter soal yang sesuai dengan mapel dan kelas siswa
      if(soalData[i][1].toString().trim() === mapel.toString().trim() && soalData[i][11].toString().trim() === kelas.toString().trim()) {
        totalSoal++; // Menentukan nomor urut soal (1, 2, 3...)
        // Hitung khusus soal tipe PG saja
        let tipeSoal = soalData[i][2].toString().trim();
        if (tipeSoal === "PG" || tipeSoal.includes("Pilihan Ganda")) {
          totalPG++;
        }
        
        let idSoal = soalData[i][0].toString();
        let kunciJawaban = soalData[i][10].toString().toUpperCase().trim();
        let jwbanSiswa = jawabanSiswa[idSoal];
        
        // Periksa apakah siswa mengisi jawaban untuk soal ini
        if(jwbanSiswa && jwbanSiswa.toString().trim() !== "") {
          soalDijawab++;
          
          // Jika tipenya PG, ubah ke huruf kapital untuk standarisasi
          let teksJawaban = jwbanSiswa.toString().trim();
          if(teksJawaban.length === 1) {
            teksJawaban = teksJawaban.toUpperCase();
          }
          
          // Cek kebenaran (terutama untuk PG)
          if(teksJawaban.toUpperCase() === kunciJawaban) {
            benar++;
          }
          
          // Format menjadi: "1: A" atau "2: Ir. Soekarno"
          arrayJawabanRapi.push(totalSoal + ": " + teksJawaban);
        } else {
          // Jika kosong / dilewati oleh siswa
          arrayJawabanRapi.push(totalSoal + ": -");
        }
      }
    }
    
    // Gabungkan array menjadi satu baris teks dipisahkan oleh koma
    // Contoh hasil: "1: A, 2: C, 3: Ir. Soekarno, 4: -"
    let stringJawabanSiswa = arrayJawabanRapi.join(", "); 
    
    // 2. Kalkulasi Nilai Akhir
    let nilaiAkhir = totalSoal > 0 ? Math.round((benar / totalSoal) * 100) : 0;
    let statusFix = alasan || "Normal";
    
    // Ambil Waktu Pengiriman
    let timestamp = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
    
    // 3. SISTEM TIMPA (UPSERT): Cari apakah data siswa sudah ada
    const hasilData = sheet.getDataRange().getValues();
    let barisTarget = -1;
    
    for (let i = 1; i < hasilData.length; i++) {
      if (hasilData[i][1].toString().trim() === nama.toString().trim() &&
          hasilData[i][2].toString().trim() === kelas.toString().trim() &&
          hasilData[i][3].toString().trim() === mapel.toString().trim()) {
        barisTarget = i + 1;
        break;
      }
    }
    
    // Susunan data baris A sampai K
    const dataBaris = [
      timestamp,          // A: Waktu
      nama,               // B: Nama
      kelas,              // C: Kelas
      mapel,              // D: Mapel
      "-",                // E: Token placeholder
      nilaiAkhir,         // F: Nilai
      statusFix,          // G: Status Keamanan
      totalSoal,          // H: Jumlah Soal
      soalDijawab,        // I: Soal Dijawab
      benar,              // J: Benar
      stringJawabanSiswa  // K: Detail Jawaban Format Rapi (BARU)
    ];
    
    if (barisTarget !== -1) {
      // Jika data ditemukan, overwrite baris lama
      sheet.getRange(barisTarget, 1, 1, dataBaris.length).setValues([dataBaris]);
    } else {
      // Jika data belum ada, buat baris baru
      sheet.appendRow(dataBaris);
    }
    
    return {
      status: "success",
      nama: nama,
      kelas: kelas,
      mapel: mapel,
      nilai: nilaiAkhir,
      total: totalSoal,
      dijawab: soalDijawab,
      benar: benar,
      totalPG: totalPG
    };
    
  } catch (err) {
    return { status: "error", message: err.toString() };
  }
}

function ambilDataHasilUjianAdmin() {
  try {
    const sheet = getSheets().getSheetByName("Hasil_Ujian");
    if (!sheet) return [];
    const data = sheet.getDataRange().getValues();
    let hasil = [];
    for(let i = 1; i < data.length; i++) {
      // Pastikan baris tidak kosong
      if (!data[i][1] && !data[i][2]) continue;

      hasil.push({
        nama: data[i][1],        // Kolom B
        kelas: data[i][2],       // Kolom C
        mapel: data[i][3],       // Kolom D
        nilai: data[i][5],       // Kolom F
        status: data[i][6],      // Kolom G
        totalSoal: data[i][7] || 0, // Kolom H
        total: data[i][7] || 0,  // Properti tambahan untuk kompatibilitas
        dijawab: data[i][8] || 0,// Kolom I
        benar: data[i][9] || 0,  // Kolom J
        jawaban: data[i][10] || "" // Kolom K (Jawaban: "1: B, 2: A, ...")
      });
    }
    return hasil;
  } catch(e) { return []; }
}

// Alias agar pemanggilan google.script.run.getHasilUjian() tetap berjalan
function getHasilUjian() {
  return ambilDataHasilUjianAdmin();
}
// Mengembalikan fungsi getKonfigurasi ke format bawaan asli Anda agar login normal kembali
// ================= AMBIL KONFIGURASI DARI SPREADSHEET =================
function getKonfigurasi() {
  try {
    const ss = getSheets();
    const sheet = ss.getSheetByName("Konfigurasi");
    
    if (!sheet || sheet.getLastRow() < 2) {
      return { judul: "", logo: "", warnaMenu: "", warnaSidebar: "", alamatSekolah: "", linkUjian: "", judulKartu: "" };
    }
    
    // Mengambil baris ke-2 kolom 1 sampai 7 (A-G)
    const data = sheet.getRange(2, 1, 1, 7).getValues()[0];
    
    return {
      judul: data[0] || "",
      logo: data[1] || "",
      warnaMenu: data[2] || "",
      warnaSidebar: data[3] || "",
      alamatSekolah: data[4] || "",
      linkUjian: data[5] || "",
      judulKartu: data[6] || ""
    };
  } catch (e) {
    Logger.log("Error getKonfigurasi: " + e.toString());
    return { judul: "", logo: "", warnaMenu: "", warnaSidebar: "", alamatSekolah: "", linkUjian: "", judulKartu: "" };
  }
}

// ================= SIMPAN KONFIGURASI KE SPREADSHEET =================
function simpanKonfigurasi(p) {
  try {
    const ss = getSheets();
    let sheet = ss.getSheetByName("Konfigurasi");
    
    if (!sheet) {
      sheet = ss.insertSheet("Konfigurasi");
      sheet.appendRow(["Judul", "Logo", "Warna Menu", "Warna Sidebar", "Alamat Sekolah", "Link Ujian", "Judul Kartu"]);
    }
    
    // Proteksi Server: Potong string jika melebihi limit sel Google Sheets (50.000 karakter)
    let logoData = p.logo || "";
    if (logoData.length > 49900) {
      return false;
    }
    
    let alamatData = p.alamatSekolah || "";
    let linkData = p.linkUjian || "";
    let judulKartuData = p.judulKartu || "";
    
    if (sheet.getLastRow() > 1) {
      sheet.getRange(2, 1, 1, 7).setValues([[p.judul, logoData, p.warnaMenu, p.warnaSidebar, alamatData, linkData, judulKartuData]]);
    } else {
      sheet.appendRow([p.judul, logoData, p.warnaMenu, p.warnaSidebar, alamatData, linkData, judulKartuData]);
    }
    return true;
  } catch(e) {
    Logger.log("Error simpanKonfigurasi: " + e.toString());
    return false;
  }
}
function tesIzinDrive() {
  // Pemicu izin pembuatan folder di Drive
  var testFolder = DriveApp.createFolder("TES_IZIN_CBT");
  testFolder.setTrashed(true); // Langsung hapus folder tes
}

// ================= SETUP OTOMATIS (database + folder gambar) =================
// Menjalankan seluruh pembuatan spreadsheet, sheet/header, dan folder Drive,
// lalu mengembalikan ringkasan. Boleh dipanggil:
//  - dari editor Apps Script: pilih fungsi setupOtomatis -> Run (untuk izin awal),
//  - dari halaman web: tombol "Siapkan Database & Folder Gambar Otomatis"
//    pada menu Konfigurasi (sudah masuk allowlist doPost).
function setupOtomatis() {
  try {
    var props = PropertiesService.getScriptProperties();
    var ss = getDatabase_();
    // Jalankan ulang pemastian sheet agar sheet yang terhapus bisa diperbaiki.
    props.deleteProperty("DB_READY");
    ensureSheets_(ss, props);
    var folders = provisionFolders_();

    var ringkasanFolder = folders.root.getName() + " (" + folders.root.getId() + ")\n" +
      "  └─ " + folders.subs.gambar_soal.getName()  + "\n" +
      "  └─ " + folders.subs.foto_user.getName()    + "\n" +
      "  └─ " + folders.subs.logo_sekolah.getName();

    return {
      success: true,
      pesan: "Database dan folder gambar sudah siap.",
      judulSpreadsheet: ss.getName(),
      spreadsheetId: ss.getId(),
      spreadsheetUrl: ss.getUrl(),
      sheets: DB_SHEETS.map(function (s) { return s.name; }),
      folderRingkasan: ringkasanFolder,
      folders: {
        rootId: folders.root.getId(),
        gambar_soal: folders.subs.gambar_soal.getId(),
        foto_user: folders.subs.foto_user.getId(),
        logo_sekolah: folders.subs.logo_sekolah.getId()
      }
    };
  } catch (err) {
    return { success: false, error: err.toString() };
  }
}

// FUNGSI UNTUK IMPORT DATA SOAL DARI EXCEL (ARRAY)
function importSoalBulk(dataArray) {
  try {
    var ss = getSheets();
    var sheet = ss.getSheetByName("Bank_Soal");
    if (!sheet) throw new Error("Sheet 'Bank_Soal' tidak ditemukan!");

    var rowsToAdd = [];
    var dilewati = 0;
    var timeStamp = new Date().getTime();

    function normTipe(v) {
      var t = String(v || "").trim().toLowerCase();
      if (t === "pg" || t.indexOf("pilihan") >= 0 || t.indexOf("pilgan") >= 0 || t === "b") return "PG";
      if (t.indexOf("essay") >= 0 || t.indexOf("esai") >= 0 || t.indexOf("uraian") >= 0) return "Essay";
      return "PG";
    }
    function normHeader(v) {
      return String(v || "").toLowerCase().replace(/[^a-z]/g, "");
    }
    function sel(v) { return (v === null || v === undefined) ? "" : String(v); }

    dataArray.forEach(function(row, index) {
      if (!Array.isArray(row)) { dilewati++; return; }

      // Deteksi & lewati baris header apa pun posisinya
      var h0 = normHeader(row[0]);
      var h3 = normHeader(row[3]);
      if (h0 === "mapel" || h3 === "pertanyaan" || h3 === "soal") { return; }

      var mapel = sel(row[0]).trim();
      var tipe = normTipe(row[1]);
      var gambar = normalisasiUrlGambar_(sel(row[2]).trim());
      var pertanyaan = sel(row[3]).trim();
      var opsiA = sel(row[4]).trim();
      var opsiB = sel(row[5]).trim();
      var opsiC = sel(row[6]).trim();
      var opsiD = sel(row[7]).trim();
      var opsiE = sel(row[8]).trim();
      var kunci = sel(row[9]).trim().toUpperCase();
      var kelas = sel(row[10]).trim();
      var essay = sel(row[11]).trim();

      // Wajib ada mapel + pertanyaan (dan kelas) agar baris valid
      if (!mapel || !pertanyaan || !kelas) { dilewati++; return; }

      var idUnik = "SOAL-" + (timeStamp + index);
      rowsToAdd.push([
        idUnik,        // A: ID
        mapel,         // B: Mapel
        tipe,          // C: Tipe
        gambar,        // D: Gambar (URL hasil normalisasi)
        pertanyaan,    // E: Pertanyaan
        opsiA, opsiB, opsiC, opsiD, opsiE,  // F-J: Opsi
        kunci,         // K: Kunci PG
        kelas,         // L: Kelas
        essay          // M: Jawaban Essay
      ]);
    });

    if (rowsToAdd.length > 0) {
      var lastRow = sheet.getLastRow();
      sheet.getRange(lastRow + 1, 1, rowsToAdd.length, 13).setValues(rowsToAdd);
      return { success: true, count: rowsToAdd.length, dilewati: dilewati };
    } else {
      return { success: false, error: "Tidak ada data soal valid yang diimpor. Pastikan kolom Mapel, Kelas, dan Pertanyaan terisi.", dilewati: dilewati };
    }
  } catch (err) {
    return { success: false, error: err.toString() };
  }
}
