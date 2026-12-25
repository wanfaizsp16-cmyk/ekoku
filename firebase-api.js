/**
 * =========================================================================
 * ADAPTER FIREBASE FIRESTORE REST API UNTUK GITHUB PAGES
 * Menggantikan fungsi `google.script.run` secara automatik supaya semua kod
 * frontend (script.js - script5.js) berfungsi terus di pelayar web.
 * =========================================================================
 */

const FIRESTORE_CONFIG = {
  projectId: 'koku-pro',
  apiKey: 'AIzaSyDgyqe3xIKVdpFRREIYtWRckRfvLN7nGkc',
  get baseUrl() {
    return `https://firestore.googleapis.com/v1/projects/${this.projectId}/databases/(default)/documents/`;
  }
};

// ==================== HELPER PENUKARAN FORMAT JS <--> FIRESTORE ====================
function getFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'number') return (val % 1 === 0) ? { integerValue: val.toString() } : { doubleValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(getFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const k in val) fields[k] = getFirestoreValue(val[k]);
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function jsToFirestore(obj) {
  const fields = {};
  for (const k in obj) fields[k] = getFirestoreValue(obj[k]);
  return { fields };
}

function parseFirestoreValue(val) {
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return parseInt(val.integerValue, 10);
  if ('doubleValue' in val) return parseFloat(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(parseFirestoreValue);
  }
  if ('mapValue' in val) {
    const fields = val.mapValue.fields || {};
    const obj = {};
    for (const k in fields) obj[k] = parseFirestoreValue(fields[k]);
    return obj;
  }
  return null;
}

function firestoreToJs(doc) {
  if (!doc || !doc.fields) return {};
  const obj = {};
  for (const k in doc.fields) obj[k] = parseFirestoreValue(doc.fields[k]);
  if (doc.name) {
    const parts = doc.name.split('/');
    obj.firebase_id = parts[parts.length - 1];
  }
  return obj;
}

function generateUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
}

// ==================== API FIRESTORE (VERSI BROWSER) ====================
const FirestoreAPI = {
  async deleteDoc(collectionName, docId) {
    if (!docId) return { status: 'error', message: 'ID dokumen tidak sah.' };
    const url = `${FIRESTORE_CONFIG.baseUrl}${collectionName}/${docId}?key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url, { method: 'DELETE' });
    if (res.ok) return { status: 'success', message: 'Rekod berjaya dipadam!' };
    return { status: 'error', message: 'Gagal memadam rekod: ' + (await res.text()) };
  },

  async deleteAllInCollection(collectionName) {
    let totalDeleted = 0;
    const maxDeleteLimit = collectionName === 'murid' ? 2000 : 10000;
    let hasMore = true;

    while (hasMore && totalDeleted < maxDeleteLimit) {
      const batchSize = Math.min(400, maxDeleteLimit - totalDeleted);
      const listUrl = `${FIRESTORE_CONFIG.baseUrl}${collectionName}?pageSize=${batchSize}&key=${FIRESTORE_CONFIG.apiKey}`;
      const listRes = await fetch(listUrl);
      if (!listRes.ok) throw new Error('Gagal membaca koleksi ' + collectionName);
      const parsed = await listRes.json();
      const docs = parsed.documents || [];
      if (docs.length === 0) break;

      const writes = docs.map(doc => ({ delete: doc.name }));
      const commitUrl = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_CONFIG.projectId}/databases/(default)/documents:commit?key=${FIRESTORE_CONFIG.apiKey}`;
      const commitRes = await fetch(commitUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ writes })
      });
      if (!commitRes.ok) throw new Error('Gagal memadam kelompok ' + collectionName);
      totalDeleted += docs.length;
      if (docs.length < batchSize) hasMore = false;
    }
    return totalDeleted;
  },

  // --- UNIT KOKURIKULUM ---
  async addUnitKoku(data) {
    data.timestamp = new Date().toISOString();
    const url = `${FIRESTORE_CONFIG.baseUrl}unit_koku?key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsToFirestore(data))
    });
    if (res.ok) return { status: 'success', message: 'Unit Kokurikulum berjaya didaftarkan!' };
    return { status: 'error', message: 'Ralat: ' + (await res.text()) };
  },

  async getUnitKokuList() {
    const url = `${FIRESTORE_CONFIG.baseUrl}unit_koku?pageSize=1000&key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return { status: 'error', message: 'Gagal memuat turun data unit.' };
    const data = await res.json();
    return { status: 'success', data: (data.documents || []).map(firestoreToJs) };
  },

  deleteUnitKoku(id) { return this.deleteDoc('unit_koku', id); },
  async deleteAllUnitKoku() {
    const count = await this.deleteAllInCollection('unit_koku');
    return { status: 'success', message: `${count} rekod unit kokurikulum berjaya dipadam sepenuhnya.` };
  },

  // --- MURID ---
  async addMurid(data) {
    data.timestamp = new Date().toISOString();
    const url = `${FIRESTORE_CONFIG.baseUrl}murid?key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsToFirestore(data))
    });
    if (res.ok) return { status: 'success', message: 'Rekod murid berjaya didaftarkan!' };
    return { status: 'error', message: 'Ralat: ' + (await res.text()) };
  },

  async updateMurid(docId, data) {
    data.updated_at = new Date().toISOString();
    const url = `${FIRESTORE_CONFIG.baseUrl}murid/${docId}?key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsToFirestore(data))
    });
    if (res.ok) return { status: 'success', message: 'Rekod murid berjaya dikemaskini!' };
    return { status: 'error', message: 'Ralat kemaskini: ' + (await res.text()) };
  },

  async addMuridBulk(dataArray) {
    const timestamp = new Date().toISOString();
    const items = dataArray.slice(0, 2000);
    const batchSize = 400;
    let totalSaved = 0;

    for (let i = 0; i < items.length; i += batchSize) {
      const chunk = items.slice(i, i + batchSize);
      const writes = chunk.map(item => {
        const uid = generateUuid();
        item.timestamp = timestamp;
        return {
          update: {
            name: `projects/${FIRESTORE_CONFIG.projectId}/databases/(default)/documents/murid/${uid}`,
            fields: jsToFirestore(item).fields
          }
        };
      });
      const url = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_CONFIG.projectId}/databases/(default)/documents:commit?key=${FIRESTORE_CONFIG.apiKey}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ writes })
      });
      if (!res.ok) return { status: 'error', message: 'Ralat Pukal: ' + (await res.text()) };
      totalSaved += chunk.length;
    }
    return { status: 'success', message: `${totalSaved} rekod berjaya dimuat naik!` };
  },

  async getMuridList() {
    let allDocs = [];
    let pageToken = '';
    let hasMore = true;
    while (hasMore) {
      let url = `${FIRESTORE_CONFIG.baseUrl}murid?pageSize=300&key=${FIRESTORE_CONFIG.apiKey}`;
      if (pageToken) url += `&pageToken=${encodeURIComponent(pageToken)}`;
      const res = await fetch(url);
      if (!res.ok) return { status: 'error', message: 'Gagal memuat turun data murid.' };
      const data = await res.json();
      allDocs = allDocs.concat(data.documents || []);
      if (data.nextPageToken) pageToken = data.nextPageToken;
      else hasMore = false;
    }
    const list = allDocs.map(firestoreToJs).sort((a, b) => (a.tahun > b.tahun) ? 1 : ((b.tahun > a.tahun) ? -1 : 0));
    return { status: 'success', data: list };
  },

  deleteMurid(id) { return this.deleteDoc('murid', id); },
  async deleteAllMurid() {
    const count = await this.deleteAllInCollection('murid');
    return { status: 'success', message: `${count} rekod murid berjaya dipadam sepenuhnya.` };
  },

  // --- GURU ---
  async addGuru(data) {
    data.timestamp = new Date().toISOString();
    const url = `${FIRESTORE_CONFIG.baseUrl}guru?key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsToFirestore(data))
    });
    if (res.ok) return { status: 'success', message: 'Rekod guru berjaya didaftarkan!' };
    return { status: 'error', message: 'Ralat: ' + (await res.text()) };
  },

  async addGuruBulk(dataArray) {
    const timestamp = new Date().toISOString();
    const writes = dataArray.map(item => {
      const uid = generateUuid();
      item.timestamp = timestamp;
      return {
        update: {
          name: `projects/${FIRESTORE_CONFIG.projectId}/databases/(default)/documents/guru/${uid}`,
          fields: jsToFirestore(item).fields
        }
      };
    });
    const url = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_CONFIG.projectId}/databases/(default)/documents:commit?key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes })
    });
    if (res.ok) return { status: 'success', message: `${dataArray.length} rekod guru dimuat naik!` };
    return { status: 'error', message: 'Ralat: ' + (await res.text()) };
  },

  async getGuruList() {
    const url = `${FIRESTORE_CONFIG.baseUrl}guru?pageSize=1000&key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return { status: 'error', message: 'Gagal memuat turun data guru.' };
    const data = await res.json();
    const list = (data.documents || []).map(firestoreToJs).sort((a, b) =>
      (a.nama || '').toUpperCase().localeCompare((b.nama || '').toUpperCase())
    );
    return { status: 'success', data: list };
  },

  deleteGuru(id) { return this.deleteDoc('guru', id); },
  async deleteAllGuru() {
    const count = await this.deleteAllInCollection('guru');
    return { status: 'success', message: `${count} rekod guru berjaya dipadam sepenuhnya.` };
  },

  async deleteAllMuridAndGuru() {
    const cm = await this.deleteAllInCollection('murid');
    const cg = await this.deleteAllInCollection('guru');
    return { status: 'success', message: `Berjaya mengosongkan data tahun baharu: ${cm} murid & ${cg} guru telah dipadam.` };
  },

  // --- KEHADIRAN ---
  async saveKehadiran(data) {
    const safeUnitId = String(data.unit || '').replace(/[^a-zA-Z0-9]/g, '_');
    const safePerjId = String(data.perjumpaan || '').trim().replace(/[^a-zA-Z0-9]/g, '_');
    const safeTahunId = String(data.tahun || '').trim().replace(/[^a-zA-Z0-9]/g, '_');
    const docId = safePerjId ? `P${safePerjId}_${safeUnitId}${safeTahunId ? '_' + safeTahunId : ''}` : `${data.tarikh}_${safeUnitId}`;
    const url = `${FIRESTORE_CONFIG.baseUrl}kehadiran/${docId}?key=${FIRESTORE_CONFIG.apiKey}`;

    let currentRekod = {};
    const getRes = await fetch(url);
    if (getRes.ok) {
      const existingData = firestoreToJs(await getRes.json());
      currentRekod = existingData.rekod || {};
    }
    for (const k in data.rekod) currentRekod[k] = data.rekod[k];

    const payloadObj = {
      tarikh: data.tarikh,
      unit: data.unit,
      perjumpaan: String(data.perjumpaan || ''),
      tahun: String(data.tahun || ''),
      rekod: currentRekod,
      timestamp: new Date().toISOString()
    };

    const patchRes = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsToFirestore(payloadObj))
    });
    if (patchRes.ok) return { status: 'success', message: 'Rekod kehadiran berjaya disimpan!' };
    return { status: 'error', message: 'Ralat: ' + (await patchRes.text()) };
  },

  async getKehadiranList() {
    const url = `${FIRESTORE_CONFIG.baseUrl}kehadiran?pageSize=1000&key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return { status: 'error', message: 'Gagal memuat turun senarai kehadiran.' };
    const data = await res.json();
    const list = (data.documents || []).map(firestoreToJs).sort((a, b) => {
      if ((a.tarikh || '') !== (b.tarikh || '')) return (b.tarikh || '').localeCompare(a.tarikh || '');
      return (b.timestamp || '').localeCompare(a.timestamp || '');
    });
    return { status: 'success', data: list };
  },

  deleteKehadiran(id) { return this.deleteDoc('kehadiran', id); },
  async deleteAllKehadiran() {
    const count = await this.deleteAllInCollection('kehadiran');
    return { status: 'success', message: `${count} rekod kehadiran berjaya dipadam sepenuhnya.` };
  },

  async findKehadiranForUnitPerjumpaan(unit, perjumpaan, tarikh) {
    const url = `${FIRESTORE_CONFIG.baseUrl}kehadiran?pageSize=1000&key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Gagal menyemak rekod kehadiran.');
    const docs = (await res.json()).documents || [];
    const targetP = String(perjumpaan || '').trim();
    const mergedRekod = {};
    let latestTarikh = '';
    let foundAny = false;
    let fallbackMatch = null;
    const filledYears = [];

    for (const doc of docs) {
      const item = firestoreToJs(doc);
      const rekod = item.rekod || {};
      const keys = Object.keys(rekod);
      if (keys.length === 0) continue;

      if (item.unit === unit && String(item.perjumpaan || '').trim() === targetP) {
        foundAny = true;
        if (item.tahun && !filledYears.includes(item.tahun)) filledYears.push(item.tahun);
        for (const k of keys) mergedRekod[k] = rekod[k];
        if ((item.tarikh || '') > latestTarikh) latestTarikh = item.tarikh || '';
      }
      if (!foundAny && tarikh && item.unit === unit && item.tarikh === tarikh && !item.perjumpaan) {
        fallbackMatch = { exists: true, data: rekod, tarikh: item.tarikh || '', filledYears: item.tahun ? [item.tahun] : [] };
      }
    }
    if (foundAny) return { exists: true, data: mergedRekod, tarikh: latestTarikh, filledYears };
    if (fallbackMatch) return fallbackMatch;
    return { exists: false, data: {}, tarikh: '', filledYears: [] };
  },

  async hasExistingLaporan(unit, perjumpaan) {
    const url = `${FIRESTORE_CONFIG.baseUrl}laporan?pageSize=500&key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Gagal menyemak rekod laporan.');
    const docs = (await res.json()).documents || [];
    const targetP = String(perjumpaan || '').trim();
    return docs.some(d => {
      const item = firestoreToJs(d);
      return item.unit === unit && String(item.perjumpaan || '').trim() === targetP;
    });
  },

  async checkLaporanEligibility(unit, perjumpaan, tarikh) {
    if (!unit || !perjumpaan) return { status: 'error', message: 'Sila pilih Unit dan Perjumpaan Ke- terlebih dahulu.' };
    const reportExists = await this.hasExistingLaporan(unit, perjumpaan);
    const attCheck = await this.findKehadiranForUnitPerjumpaan(unit, perjumpaan, tarikh);
    return {
      status: 'success',
      reportExists,
      attendanceExists: attCheck.exists,
      attendanceData: attCheck.data || {},
      attendanceTarikh: attCheck.tarikh || '',
      filledYears: attCheck.filledYears || []
    };
  },

  // --- LAPORAN ---
  async addLaporan(data) {
    if (!data.unit || !data.perjumpaan) return { status: 'error', message: 'Sila lengkapkan Unit Kokurikulum dan Perjumpaan Ke-.' };
    if (await this.hasExistingLaporan(data.unit, data.perjumpaan)) {
      return { status: 'error', message: `Laporan bagi ${data.unit} (Perjumpaan Ke-${data.perjumpaan}) telah pun dibuat.` };
    }
    const attCheck = await this.findKehadiranForUnitPerjumpaan(data.unit, data.perjumpaan, data.tarikh);
    if (!attCheck.exists) {
      return { status: 'error', message: `Kehadiran bagi ${data.unit} (Perjumpaan Ke-${data.perjumpaan}) belum diisi.` };
    }
    data.timestamp = new Date().toISOString();
    const url = `${FIRESTORE_CONFIG.baseUrl}laporan?key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsToFirestore(data))
    });
    if (res.ok) return { status: 'success', message: 'Laporan perjumpaan berjaya disimpan!' };
    return { status: 'error', message: 'Ralat Firestore: ' + (await res.text()) };
  },

  async getLaporanList() {
    const url = `${FIRESTORE_CONFIG.baseUrl}laporan?pageSize=500&key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return { status: 'error', message: 'Gagal memuat turun senarai laporan.' };
    const data = await res.json();
    const list = (data.documents || []).map(firestoreToJs).sort((a, b) => {
      if ((a.tarikh || '') !== (b.tarikh || '')) return (b.tarikh || '').localeCompare(a.tarikh || '');
      return (b.timestamp || '').localeCompare(a.timestamp || '');
    });
    return { status: 'success', data: list };
  },

  async updateLaporan(docId, data) {
    data.updated_at = new Date().toISOString();
    const url = `${FIRESTORE_CONFIG.baseUrl}laporan/${docId}?key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsToFirestore(data))
    });
    if (res.ok) return { status: 'success', message: 'Laporan perjumpaan berjaya dikemaskini!' };
    return { status: 'error', message: 'Ralat kemaskini laporan.' };
  },

  deleteLaporan(id) { return this.deleteDoc('laporan', id); },
  async deleteAllLaporan() {
    const count = await this.deleteAllInCollection('laporan');
    return { status: 'success', message: `${count} rekod laporan perjumpaan berjaya dipadam sepenuhnya.` };
  },

  // --- PAJSK ---
  async addPenglibatanPencapaianBulk(dataArray) {
    if (!Array.isArray(dataArray) || dataArray.length === 0) {
      return { status: 'error', message: 'Tiada rekod murid untuk disimpan.' };
    }
    const timestamp = new Date().toISOString();
    const writes = dataArray.map(item => {
      const uid = generateUuid();
      item.timestamp = timestamp;
      return {
        update: {
          name: `projects/${FIRESTORE_CONFIG.projectId}/databases/(default)/documents/penglibatan_pencapaian/${uid}`,
          fields: jsToFirestore(item).fields
        }
      };
    });
    const url = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_CONFIG.projectId}/databases/(default)/documents:commit?key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes })
    });
    if (res.ok) return { status: 'success', message: `${dataArray.length} rekod penglibatan & pencapaian berjaya disimpan!` };
    return { status: 'error', message: 'Ralat Pukal Firestore.' };
  },

  async getPenglibatanPencapaianList() {
    const url = `${FIRESTORE_CONFIG.baseUrl}penglibatan_pencapaian?pageSize=1000&key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return { status: 'error', message: 'Gagal memuat turun rekod penglibatan & pencapaian.' };
    const data = await res.json();
    const list = (data.documents || []).map(firestoreToJs).sort((a, b) => {
      if ((a.tarikh || '') !== (b.tarikh || '')) return (b.tarikh || '').localeCompare(a.tarikh || '');
      return (b.timestamp || '').localeCompare(a.timestamp || '');
    });
    return { status: 'success', data: list };
  },

  deletePenglibatanPencapaian(id) { return this.deleteDoc('penglibatan_pencapaian', id); },
  async deleteAllPenglibatanPencapaian() {
    const count = await this.deleteAllInCollection('penglibatan_pencapaian');
    return { status: 'success', message: `${count} rekod penglibatan & pencapaian berjaya dipadam sepenuhnya.` };
  },

  // --- TETAPAN ---
  async getAppSettings() {
    const defaultSettings = {
      nama_sekolah: 'Sistem Kokurikulum Sekolah',
      masa_perjumpaan: '2:00 - 4:00 Petang',
      logo_base64: '',
      bg_base64: '',
      admin_id: 'admin',
      admin_pass: 'admin123'
    };
    const url = `${FIRESTORE_CONFIG.baseUrl}tetapan/app_config?key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = firestoreToJs(await res.json());
      return {
        status: 'success',
        data: { ...defaultSettings, ...data }
      };
    }
    return { status: 'success', data: defaultSettings };
  },

  async saveAppSettings(data) {
    const url = `${FIRESTORE_CONFIG.baseUrl}tetapan/app_config?key=${FIRESTORE_CONFIG.apiKey}`;
    const payloadObj = { ...data, timestamp: new Date().toISOString() };
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsToFirestore(payloadObj))
    });
    if (res.ok) return { status: 'success', message: 'Tetapan aplikasi berjaya disimpan!' };
    return { status: 'error', message: 'Ralat Firestore.' };
  },

  // --- CARTA ORGANISASI ---
  async saveCartaOrganisasi(data) {
    if (!data || !data.kategori || !data.unit) return { status: 'error', message: 'Sila pilih Kategori dan Unit.' };
    const safeUnitId = String(data.unit).replace(/[^a-zA-Z0-9]/g, '_');
    const safeKatId = String(data.kategori).replace(/[^a-zA-Z0-9]/g, '_');
    const docId = `${safeKatId}_${safeUnitId}`;
    data.timestamp = new Date().toISOString();
    const url = `${FIRESTORE_CONFIG.baseUrl}carta_organisasi/${docId}?key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jsToFirestore(data))
    });
    if (res.ok) return { status: 'success', message: `Carta Organisasi bagi ${data.unit} berjaya disimpan!` };
    return { status: 'error', message: 'Ralat Firestore.' };
  },

  async getCartaOrganisasiList() {
    const url = `${FIRESTORE_CONFIG.baseUrl}carta_organisasi?pageSize=500&key=${FIRESTORE_CONFIG.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return { status: 'error', message: 'Gagal memuat turun senarai carta organisasi.' };
    const data = await res.json();
    const list = (data.documents || []).map(firestoreToJs).sort((a, b) =>
      (a.unit || '').localeCompare((b.unit || ''), 'ms', { sensitivity: 'base' })
    );
    return { status: 'success', data: list };
  },

  deleteCartaOrganisasi(id) { return this.deleteDoc('carta_organisasi', id); }
};

// ==================== POLYFILL: google.script.run ====================
function createScriptRunner() {
  let successHandler = null;
  let failureHandler = null;

  const runner = {
    withSuccessHandler(fn) {
      successHandler = fn;
      return proxy;
    },
    withFailureHandler(fn) {
      failureHandler = fn;
      return proxy;
    }
  };

  const proxy = new Proxy(runner, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (typeof FirestoreAPI[prop] === 'function') {
        return function(...args) {
          Promise.resolve()
            .then(() => FirestoreAPI[prop](...args))
            .then(result => {
              if (typeof successHandler === 'function') successHandler(result);
            })
            .catch(err => {
              console.error(`Ralat panggilan ${String(prop)}:`, err);
              if (typeof failureHandler === 'function') failureHandler(err);
            });
        };
      }
      return undefined;
    }
  });

  return proxy;
}

window.google = window.google || {};
window.google.script = window.google.script || {};
Object.defineProperty(window.google.script, 'run', {
  get() {
    return createScriptRunner();
  }
});