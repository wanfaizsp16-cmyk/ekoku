<script>
  // ==================== STATE GLOBAL ====================
  let globalUnitList = [];
  let globalMuridList = [];
  let globalGuruList = [];
  let globalLaporanList = [];
  let globalPajskList = [];
  let globalKehadiranList = [];
  let currentAttStudents = [];
  let laporanImagesBase64 = [];
  let editLaporanImagesBase64 = [];

  let isAdminLoggedIn = false;
  let pendingDeleteCallback = null;
  let toastTimer = null;

  let appSettings = {
    nama_sekolah: 'Sistem Kokurikulum Sekolah',
    masa_perjumpaan: '2:00 - 4:00 Petang',
    logo_base64: '',
    bg_base64: '',
    admin_id: 'admin',
    admin_pass: 'admin123'
  };

  // Konfigurasi Pagination (20 baris setiap halaman)
  const ROWS_PER_PAGE = 20;
  const paginationState = {
    laporan: 1,
    pajsk: 1,
    unit: 1,
    murid: 1,
    guru: 1
  };

  // Instance Chart.js untuk Statistik
  let chartUBInstance = null;
  let chartKPInstance = null;
  let chartSPInstance = null;

  // ==================== INISIALISASI APLIKASI ====================
  window.addEventListener('DOMContentLoaded', function() {
    initDropdownOptions();
    loadAppSettings();
    loadAllInitialData();
  });

  function initDropdownOptions() {
    const today = new Date().toISOString().split('T')[0];
    const attTarikh = document.getElementById('att_tarikh');
    const lapTarikh = document.getElementById('laporan_tarikh');
    const pajskTarikh = document.getElementById('pajsk_tarikh');
    if (attTarikh) attTarikh.value = today;
    if (lapTarikh) lapTarikh.value = today;
    if (pajskTarikh) pajskTarikh.value = today;

    // Isi pilihan Perjumpaan Ke-1 hingga Ke-18
    let perjumpaanHtml = '<option value="">Pilih...</option>';
    for (let i = 1; i <= 18; i++) {
      perjumpaanHtml += `<option value="${i}">Perjumpaan Ke-${i}</option>`;
    }
    const attPerj = document.getElementById('att_perjumpaan');
    const lapPerj = document.getElementById('laporan_perjumpaan');
    const histPerj = document.getElementById('filterAttHistPerjumpaan');
    const statPerj = document.getElementById('filterStatPerjPerjumpaan');
    if (attPerj) attPerj.innerHTML = perjumpaanHtml;
    if (lapPerj) lapPerj.innerHTML = perjumpaanHtml;
    if (histPerj) histPerj.innerHTML = '<option value="">Semua Perjumpaan</option>' + perjumpaanHtml.replace('<option value="">Pilih...</option>', '');
    if (statPerj) statPerj.innerHTML = '<option value="">Semua Perjumpaan</option>' + perjumpaanHtml.replace('<option value="">Pilih...</option>', '');
  }

  function loadAllInitialData() {
    loadUnitData();
    loadMuridData();
    loadGuruData();
    loadKehadiranList();
    loadLaporanData();
    loadPajskData();
  }

  // ==================== UTILITI UI (LOADING, TOAST, ESCAPE, PAGINATION) ====================
  function showLoading(msg) {
    const overlay = document.getElementById('loadingOverlay');
    const textEl = document.getElementById('loadingText');
    if (textEl) textEl.textContent = msg || 'Memproses data...';
    if (overlay) {
      overlay.classList.remove('hidden');
      overlay.classList.add('flex');
    }
  }

  function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
      overlay.classList.add('hidden');
      overlay.classList.remove('flex');
    }
  }

  function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const msgEl = document.getElementById('toastMessage');
    const iconEl = document.getElementById('toastIcon');
    if (!toast || !msgEl || !iconEl) return;

    msgEl.textContent = message;
    if (type === 'error') {
      toast.className = 'fixed bottom-5 right-5 z-50 bg-red-700 text-white px-4 py-3 rounded-xl shadow-xl border border-red-400/30 flex items-center gap-3 max-w-sm';
      iconEl.className = 'ph-fill ph-warning-circle text-xl text-red-200';
    } else {
      toast.className = 'fixed bottom-5 right-5 z-50 bg-primary text-white px-4 py-3 rounded-xl shadow-xl border border-white/10 flex items-center gap-3 max-w-sm';
      iconEl.className = 'ph-fill ph-check-circle text-xl text-emerald-400';
    }

    toast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.add('hidden');
    }, 3500);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTarikhMY(dateStr) {
    if (!dateStr) return '-';
    const clean = String(dateStr).trim().split('T')[0];
    const parts = clean.split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      return `${parts[2].padStart(2, '0')}-${parts[1].padStart(2, '0')}-${parts[0]}`;
    }
    return clean;
  }

  function normalizeJantina(val) {
    const s = String(val || '').trim().toUpperCase();
    if (s === 'L' || s === 'LELAKI' || s === 'M' || s === 'MALE') return 'Lelaki';
    if (s === 'P' || s === 'PEREMPUAN' || s === 'F' || s === 'FEMALE') return 'Perempuan';
    return '';
  }

  // Bandingkan dua teks tanpa mengambil kira huruf besar/kecil & ruang lebihan
  function isSameText(a, b) {
    return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  }

  // ==================== MODAL PENGESAHAN PADAM ====================
  function openConfirmDeleteModal(title, message, onProceed) {
    const modal = document.getElementById('confirmDeleteModal');
    const titleEl = document.getElementById('confirmDeleteTitle');
    const msgEl = document.getElementById('confirmDeleteMessage');
    const btnProceed = document.getElementById('btnConfirmDeleteProceed');
    if (!modal || !titleEl || !msgEl || !btnProceed) return;

    titleEl.textContent = title || 'Sahkan Padam Rekod';
    msgEl.textContent = message || 'Adakah anda pasti mahu memadam rekod ini?';
    pendingDeleteCallback = typeof onProceed === 'function' ? onProceed : null;

    btnProceed.onclick = function() {
      const cb = pendingDeleteCallback;
      closeConfirmDeleteModal();
      if (typeof cb === 'function') cb();
    };

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeConfirmDeleteModal() {
    const modal = document.getElementById('confirmDeleteModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    pendingDeleteCallback = null;
  }

  // Helper Muat Turun Excel (.csv dengan UTF-8 BOM supaya kolum & aksara kemas di Excel)
  function downloadExcelCsv(filename, headers, rows) {
    const esc = (val) => {
      const s = String(val === null || val === undefined ? '' : val).replace(/"/g, '""');
      return `"${s}"`;
    };
    const lines = [headers.map(esc).join(',')];
    rows.forEach(r => lines.push(r.map(esc).join(',')));
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Fail ${filename} berjaya dimuat turun.`);
  }

  function exportMuridExcel() {
    const kat = (document.getElementById('filterMuridKategori') || {}).value || '';
    const unit = (document.getElementById('filterMuridUnit') || {}).value || '';
    const jantina = (document.getElementById('filterMuridJantina') || {}).value || '';
    const tahun = (document.getElementById('filterMuridTahun') || {}).value || '';
    const kelas = (document.getElementById('filterMuridKelas') || {}).value || '';

    const filtered = globalMuridList
      .filter(m => {
        if (tahun && !isSameText(m.tahun, tahun)) return false;
        if (kelas && !isSameText(m.kelas, kelas)) return false;
        if (jantina && !isSameText(normalizeJantina(m.jantina), jantina)) return false;
        if (unit) {
          if (isSameText(kat, 'Unit Beruniform') && !isSameText(m.unit_beruniform, unit)) return false;
          else if (isSameText(kat, 'Kelab & Persatuan') && !isSameText(m.kelab_persatuan, unit)) return false;
          else if (isSameText(kat, 'Sukan & Permainan') && !isSameText(m.sukan_permainan, unit)) return false;
          else if (!kat && !isSameText(m.unit_beruniform, unit) && !isSameText(m.kelab_persatuan, unit) && !isSameText(m.sukan_permainan, unit)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.nama || '').localeCompare((b.nama || ''), 'ms', { sensitivity: 'base' }));

    if (filtered.length === 0) {
      showToast('Tiada data murid untuk dimuat turun.', 'error');
      return;
    }

    const headers = ['Bil', 'Nama Murid', 'Jantina', 'Tahun', 'Kelas', 'Unit Beruniform', 'Kelab & Persatuan', 'Sukan & Permainan'];
    const rows = filtered.map((m, idx) => [
      idx + 1,
      m.nama || '',
      normalizeJantina(m.jantina) || m.jantina || '',
      m.tahun || '',
      m.kelas || '',
      m.unit_beruniform || '',
      m.kelab_persatuan || '',
      m.sukan_permainan || ''
    ]);
    downloadExcelCsv('Senarai_Murid_Berdaftar.csv', headers, rows);
  }

  function exportGuruExcel() {
    const sorted = [...globalGuruList].sort((a, b) =>
      (a.nama || '').localeCompare((b.nama || ''), 'ms', { sensitivity: 'base' })
    );
    if (sorted.length === 0) {
      showToast('Tiada data guru untuk dimuat turun.', 'error');
      return;
    }
    const headers = ['Bil', 'Nama Guru', 'Unit Beruniform', 'Kelab & Persatuan', 'Sukan & Permainan'];
    const rows = sorted.map((g, idx) => [
      idx + 1,
      g.nama || '',
      g.unit_beruniform || '',
      g.kelab_persatuan || '',
      g.sukan_permainan || ''
    ]);
    downloadExcelCsv('Senarai_Guru_Penasihat.csv', headers, rows);
  }

  function renderPaginationControls(containerId, totalItems, currentPage, onPageChangeFnName) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (totalItems === 0) {
      container.innerHTML = '';
      return;
    }

    const totalPages = Math.max(1, Math.ceil(totalItems / ROWS_PER_PAGE));
    const safePage = Math.min(Math.max(1, currentPage), totalPages);
    const startIdx = (safePage - 1) * ROWS_PER_PAGE + 1;
    const endIdx = Math.min(safePage * ROWS_PER_PAGE, totalItems);

    let pagesHtml = '';
    const maxVisible = 5;
    let startPage = Math.max(1, safePage - Math.floor(maxVisible / 2));
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);
    if (endPage - startPage + 1 < maxVisible) {
      startPage = Math.max(1, endPage - maxVisible + 1);
    }

    for (let p = startPage; p <= endPage; p++) {
      const isActive = p === safePage;
      pagesHtml += `
        <button type="button" onclick="${onPageChangeFnName}(${p})"
          class="px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${isActive ? 'bg-primary text-white shadow-xs' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}">
          ${p}
        </button>
      `;
    }

    container.innerHTML = `
      <div>Paparan <span class="font-semibold text-primary">${startIdx}–${endIdx}</span> daripada <span class="font-semibold text-primary">${totalItems}</span> rekod</div>
      <div class="flex items-center gap-1">
        <button type="button" onclick="${onPageChangeFnName}(${safePage - 1})" ${safePage <= 1 ? 'disabled' : ''}
          class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold disabled:opacity-40 disabled:pointer-events-none transition-colors">
          &laquo; Sebelum
        </button>
        ${pagesHtml}
        <button type="button" onclick="${onPageChangeFnName}(${safePage + 1})" ${safePage >= totalPages ? 'disabled' : ''}
          class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold disabled:opacity-40 disabled:pointer-events-none transition-colors">
          Seterusnya &raquo;
        </button>
      </div>
    `;
  }

  // ==================== NAVIGASI UTAMA & SUB-MENU ====================
  function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (!sidebar || !overlay) return;
    const isClosed = sidebar.classList.contains('-translate-x-full');
    if (isClosed) {
      sidebar.classList.remove('-translate-x-full');
      overlay.classList.remove('hidden');
    } else {
      sidebar.classList.add('-translate-x-full');
      overlay.classList.add('hidden');
    }
  }

  function closeSidebarMobile() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (sidebar && !sidebar.classList.contains('-translate-x-full') && window.innerWidth < 1024) {
      sidebar.classList.add('-translate-x-full');
      if (overlay) overlay.classList.add('hidden');
    }
  }

  function switchMainGroup(group) {
    if (group === 'admin' && !isAdminLoggedIn) {
      openAdminLoginModal();
      return;
    }

    closeSidebarMobile();

    // Kemaskini gaya butang menu sidebar
    document.querySelectorAll('.main-menu-btn').forEach(btn => {
      btn.className = 'main-menu-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-blue-100 hover:bg-white/10 transition-all';
    });
    const activeMenu = document.getElementById('menu-' + group);
    if (activeMenu) {
      activeMenu.className = 'main-menu-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold bg-accent text-primary shadow-md transition-all';
    }

    // Kemaskini gaya bar navigasi bawah mudah alih
    document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
      btn.className = 'mobile-nav-btn flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-slate-500 hover:text-primary font-medium transition-all';
    });
    const activeMobileMenu = document.getElementById('mnav-' + group);
    if (activeMobileMenu) {
      activeMobileMenu.className = 'mobile-nav-btn flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-primary bg-primary/10 font-bold transition-all';
    }

    const topSubBar = document.getElementById('topSubmenuBar');
    const subPerj = document.getElementById('submenu-perjumpaan');
    const subPencapaian = document.getElementById('submenu-pencapaian');
    const subFailUnit = document.getElementById('submenu-fail-unit');
    const subAdmin = document.getElementById('submenu-admin');

    if (group === 'utama') {
      if (topSubBar) topSubBar.classList.add('hidden');
      if (subPerj) subPerj.classList.add('hidden');
      if (subPencapaian) subPencapaian.classList.add('hidden');
      if (subFailUnit) subFailUnit.classList.add('hidden');
      if (subAdmin) subAdmin.classList.add('hidden');
      switchView('utama');
    } else if (group === 'perjumpaan') {
      if (topSubBar) topSubBar.classList.remove('hidden');
      if (subPerj) subPerj.classList.remove('hidden');
      if (subPencapaian) subPencapaian.classList.add('hidden');
      if (subFailUnit) subFailUnit.classList.add('hidden');
      if (subAdmin) subAdmin.classList.add('hidden');
      switchView('kehadiran');
    } else if (group === 'pencapaian') {
      if (topSubBar) topSubBar.classList.remove('hidden');
      if (subPerj) subPerj.classList.add('hidden');
      if (subPencapaian) subPencapaian.classList.remove('hidden');
      if (subFailUnit) subFailUnit.classList.add('hidden');
      if (subAdmin) subAdmin.classList.add('hidden');
      switchView('pencapaian');
    } else if (group === 'fail-unit') {
      if (topSubBar) topSubBar.classList.remove('hidden');
      if (subPerj) subPerj.classList.add('hidden');
      if (subPencapaian) subPencapaian.classList.add('hidden');
      if (subFailUnit) subFailUnit.classList.remove('hidden');
      if (subAdmin) subAdmin.classList.add('hidden');
      switchView('carta-organisasi');
    } else if (group === 'admin') {
      if (topSubBar) topSubBar.classList.remove('hidden');
      if (subPerj) subPerj.classList.add('hidden');
      if (subPencapaian) subPencapaian.classList.add('hidden');
      if (subFailUnit) subFailUnit.classList.add('hidden');
      if (subAdmin) subAdmin.classList.remove('hidden');
      switchView('unit');
    }
  }

  function openQuickModule(viewName) {
    if (viewName === 'kehadiran' || viewName === 'laporan') {
      switchMainGroup('perjumpaan');
      switchView(viewName);
    } else {
      switchView(viewName);
    }
  }

  function switchView(viewName) {
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.add('hidden'));
    const target = document.getElementById('view-' + viewName);
    if (target) target.classList.remove('hidden');

    // Kembalikan paparan ke paling atas setiap kali bertukar menu/sub-menu
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTop = 0;

    // Kemaskini gaya tab sub-menu (Tidak aktif seperti butang Rekod Kehadiran Terdahulu, aktif warna kuning sama seperti side menu)
    document.querySelectorAll('.submenu-item').forEach(tab => {
      tab.className = 'submenu-item px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-primary hover:bg-primaryLight text-white shadow-sm transition-all flex items-center gap-1.5';
    });
    const activeTab = document.getElementById('nav-' + viewName);
    if (activeTab) {
      activeTab.className = 'submenu-item px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-accent text-primary shadow-md transition-all flex items-center gap-1.5';
    }

    const titleMap = {
      utama: '<i class="ph-fill ph-house text-accent lg:text-primary"></i> <span>Halaman Utama</span>',
      kehadiran: '<i class="ph-fill ph-check-square-offset text-accent lg:text-primary"></i> <span>Kehadiran Mingguan</span>',
      laporan: '<i class="ph-fill ph-file-pdf text-accent lg:text-primary"></i> <span>Laporan &amp; Jana PDF</span>',
      'statistik-perjumpaan': '<i class="ph-fill ph-chart-bar text-accent lg:text-primary"></i> <span>Perjumpaan &rsaquo; Statistik</span>',
      pencapaian: '<i class="ph-fill ph-trophy text-accent lg:text-primary"></i> <span>Penglibatan &amp; Pencapaian</span>',
      'rekod-pajsk': '<i class="ph-fill ph-ranking text-accent lg:text-primary"></i> <span>Rekod PAJSK (Ranking Murid)</span>',
      'statistik-pajsk': '<i class="ph-fill ph-chart-bar text-accent lg:text-primary"></i> <span>Penglibatan &amp; Pencapaian &rsaquo; Statistik</span>',
      'carta-organisasi': '<i class="ph-fill ph-tree-structure text-accent lg:text-primary"></i> <span>Fail Unit &rsaquo; Carta Organisasi</span>',
      'pelaporan-unit': '<i class="ph-fill ph-user-list text-accent lg:text-primary"></i> <span>Fail Unit &rsaquo; Pelaporan (Profil Murid)</span>',
      unit: '<i class="ph-fill ph-folders text-accent lg:text-primary"></i> <span>Admin &rsaquo; Pengurusan Unit</span>',
      murid: '<i class="ph-fill ph-student text-accent lg:text-primary"></i> <span>Admin &rsaquo; Data Murid</span>',
      guru: '<i class="ph-fill ph-chalkboard-teacher text-accent lg:text-primary"></i> <span>Admin &rsaquo; Data Guru</span>',
      statistik: '<i class="ph-fill ph-chart-bar text-accent lg:text-primary"></i> <span>Admin &rsaquo; Statistik</span>',
      tetapan: '<i class="ph-fill ph-gear text-accent lg:text-primary"></i> <span>Admin &rsaquo; Tetapan</span>'
    };
    const topTitle = document.getElementById('topNavTitle');
    if (topTitle) topTitle.innerHTML = titleMap[viewName] || 'Portal Kokurikulum';

    if (viewName === 'statistik') {
      renderStatistikCharts();
    } else if (viewName === 'statistik-perjumpaan') {
      renderStatPerjKehadiranTable();
      renderStatPerjLaporanTable();
    } else if (viewName === 'pencapaian') {
      calculatePajskScores();
      renderPajskTable();
    } else if (viewName === 'statistik-pajsk') {
      if (typeof renderPajskChart === 'function') renderPajskChart();
    } else if (viewName === 'rekod-pajsk') {
      renderRekodPajskRankingTable();
    } else if (viewName === 'carta-organisasi') {
      if (typeof loadCartaOrganisasiData === 'function') loadCartaOrganisasiData();
    } else if (viewName === 'pelaporan-unit') {
      if (typeof initPelaporanMuridView === 'function') initPelaporanMuridView();
    } else if (viewName === 'laporan') {
      renderLaporanTable();
    }
  }

  // ==================== LOG MASUK & TETAPAN ADMIN ====================
  function openAdminLoginModal() {
    const modal = document.getElementById('adminLoginModal');
    const errMsg = document.getElementById('loginErrorMsg');
    if (errMsg) errMsg.classList.add('hidden');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  function closeAdminLoginModal() {
    const modal = document.getElementById('adminLoginModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  function submitAdminLogin(e) {
    e.preventDefault();
    const idVal = document.getElementById('login_admin_id').value.trim();
    const passVal = document.getElementById('login_admin_pass').value.trim();

    if (idVal === appSettings.admin_id && passVal === appSettings.admin_pass) {
      isAdminLoggedIn = true;
      closeAdminLoginModal();
      document.getElementById('login_admin_id').value = '';
      document.getElementById('login_admin_pass').value = '';
      const lockIcon = document.getElementById('adminLockIcon');
      const logoutBtn = document.getElementById('btnAdminLogout');
      if (lockIcon) lockIcon.className = 'ph-fill ph-lock-open ml-auto text-sm text-emerald-300';
      if (logoutBtn) {
        logoutBtn.classList.remove('hidden');
        logoutBtn.classList.add('flex');
      }
      showToast('Berjaya log masuk sebagai Pentadbir.');
      switchMainGroup('admin');
    } else {
      const errMsg = document.getElementById('loginErrorMsg');
      if (errMsg) errMsg.classList.remove('hidden');
    }
  }

  function logoutAdmin() {
    isAdminLoggedIn = false;
    const lockIcon = document.getElementById('adminLockIcon');
    const logoutBtn = document.getElementById('btnAdminLogout');
    if (lockIcon) lockIcon.className = 'ph ph-lock-simple ml-auto text-sm text-blue-300';
    if (logoutBtn) {
      logoutBtn.classList.add('hidden');
      logoutBtn.classList.remove('flex');
    }
    showToast('Anda telah log keluar daripada mod Admin.');
    switchMainGroup('utama');
  }

  function loadAppSettings() {
    google.script.run
      .withSuccessHandler(function(res) {
        if (res && res.status === 'success' && res.data) {
          appSettings = res.data;
          applyAppSettingsToUI();
        }
      })
      .getAppSettings();
  }

  function applyAppSettingsToUI() {
    const nama = appSettings.nama_sekolah || 'Sistem Kokurikulum Sekolah';
    const defaultMasa = appSettings.masa_perjumpaan || '2:00 - 4:00 Petang';
    const hName = document.getElementById('headerSchoolName');
    const mhName = document.getElementById('mobileHeaderSchoolName');
    const fName = document.getElementById('footerSchoolName');
    if (hName) hName.textContent = nama;
    if (mhName) mhName.textContent = nama;
    if (fName) fName.textContent = nama;
    document.title = nama;

    // Kemaskini manifest.json & ikon aplikasi mudah alih secara dinamik
    updatePwaManifest(nama, appSettings.logo_base64);

    const lapMasa = document.getElementById('laporan_masa');
    if (lapMasa) lapMasa.value = defaultMasa;

    const logoImg = document.getElementById('headerLogoImg');
    const logoIcon = document.getElementById('headerLogoIcon');
    const mLogoImg = document.getElementById('mobileHeaderLogoImg');
    const mLogoIcon = document.getElementById('mobileHeaderLogoIcon');

    if (appSettings.logo_base64) {
      if (logoImg) {
        logoImg.src = appSettings.logo_base64;
        logoImg.classList.remove('hidden');
      }
      if (logoIcon) logoIcon.classList.add('hidden');
      if (mLogoImg) {
        mLogoImg.src = appSettings.logo_base64;
        mLogoImg.classList.remove('hidden');
      }
      if (mLogoIcon) mLogoIcon.classList.add('hidden');
    } else {
      if (logoImg) logoImg.classList.add('hidden');
      if (logoIcon) logoIcon.classList.remove('hidden');
      if (mLogoImg) mLogoImg.classList.add('hidden');
      if (mLogoIcon) mLogoIcon.classList.remove('hidden');
    }

    if (appSettings.bg_base64) {
      document.body.style.backgroundImage = `url('${appSettings.bg_base64}')`;
      document.body.classList.add('has-custom-bg');
    } else {
      document.body.style.backgroundImage = '';
      document.body.classList.remove('has-custom-bg');
    }

    // Isi borang tetapan jika ada
    const setNama = document.getElementById('set_nama_sekolah');
    const setMasa = document.getElementById('set_masa_perjumpaan');
    const setId = document.getElementById('set_admin_id');
    const setPass = document.getElementById('set_admin_pass');
    const prevLogo = document.getElementById('previewLogoImg');
    const prevBg = document.getElementById('previewBgImg');

    if (setNama) setNama.value = nama;
    if (setMasa) setMasa.value = defaultMasa;
    if (setId) setId.value = appSettings.admin_id || 'admin';
    if (setPass) setPass.value = appSettings.admin_pass || 'admin123';
    if (prevLogo) {
      if (appSettings.logo_base64) {
        prevLogo.src = appSettings.logo_base64;
        prevLogo.classList.remove('hidden');
      } else {
        prevLogo.classList.add('hidden');
      }
    }
    if (prevBg) {
      if (appSettings.bg_base64) {
        prevBg.src = appSettings.bg_base64;
        prevBg.classList.remove('hidden');
      } else {
        prevBg.classList.add('hidden');
      }
    }
  }

  // Jana manifest.json secara dinamik (PWA) supaya ada logo & nama apabila dipasang di telefon pintar
  let currentManifestObjectUrl = null;
  function updatePwaManifest(schoolName, logoBase64) {
    try {
      const defaultSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="#0b2545"/><path d="M256 120L80 208l176 88 144-72v96h32v-112L256 120z" fill="#c59b27"/><path d="M144 256v80c0 24 50 56 112 56s112-32 112-56v-80l-112 56-112-56z" fill="#ffffff"/></svg>`;
      const fallbackIcon = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(defaultSvg);
      const iconUrl = logoBase64 || fallbackIcon;
      const iconType = logoBase64
        ? (logoBase64.startsWith('data:image/jpeg') ? 'image/jpeg' : 'image/png')
        : 'image/svg+xml';

      const manifest = {
        name: schoolName || 'Sistem Pengurusan Kokurikulum Sekolah',
        short_name: (schoolName || 'Kokurikulum').slice(0, 18),
        description: 'Sistem Pengurusan Kokurikulum, Kehadiran & PAJSK Sekolah',
        start_url: window.location.href,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f4f7fb',
        theme_color: '#0b2545',
        icons: [
          {
            src: iconUrl,
            sizes: '192x192',
            type: iconType,
            purpose: 'any maskable'
          },
          {
            src: iconUrl,
            sizes: '512x512',
            type: iconType,
            purpose: 'any maskable'
          }
        ]
      };

      const manifestLink = document.getElementById('pwaManifestLink');
      if (manifestLink) {
        if (currentManifestObjectUrl) URL.revokeObjectURL(currentManifestObjectUrl);
        const blob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
        currentManifestObjectUrl = URL.createObjectURL(blob);
        manifestLink.setAttribute('href', currentManifestObjectUrl);
      }

      const appleIcon = document.getElementById('appleTouchIconLink');
      if (appleIcon) appleIcon.setAttribute('href', iconUrl);

      const favicon = document.getElementById('faviconLink');
      if (favicon) favicon.setAttribute('href', iconUrl);
    } catch (err) {
      console.warn('Gagal menjana manifest PWA:', err);
    }
  }

  function handleSettingImage(e, type) {
    const file = e.target.files[0];
    if (!file) return;
    compressImageFile(file, type === 'logo' ? 300 : 1280, 0.8, function(base64) {
      if (type === 'logo') {
        appSettings.logo_base64 = base64;
      } else {
        appSettings.bg_base64 = base64;
      }
      applyAppSettingsToUI();
    });
  }

  function clearSettingImage(type) {
    if (type === 'logo') {
      appSettings.logo_base64 = '';
      const inp = document.getElementById('set_logo_input');
      if (inp) inp.value = '';
    } else {
      appSettings.bg_base64 = '';
      const inp = document.getElementById('set_bg_input');
      if (inp) inp.value = '';
    }
    applyAppSettingsToUI();
  }

  function submitFormTetapan(e) {
    e.preventDefault();
    const payload = {
      nama_sekolah: document.getElementById('set_nama_sekolah').value.trim(),
      masa_perjumpaan: document.getElementById('set_masa_perjumpaan').value.trim() || '2:00 - 4:00 Petang',
      logo_base64: appSettings.logo_base64 || '',
      bg_base64: appSettings.bg_base64 || '',
      admin_id: document.getElementById('set_admin_id').value.trim(),
      admin_pass: document.getElementById('set_admin_pass').value.trim()
    };

    showLoading('Menyimpan tetapan sistem...');
    google.script.run
      .withSuccessHandler(function(res) {
        hideLoading();
        if (res && res.status === 'success') {
          appSettings = payload;
          applyAppSettingsToUI();
          showToast(res.message);
        } else {
          showToast((res && res.message) || 'Gagal menyimpan tetapan.', 'error');
        }
      })
      .withFailureHandler(function(err) {
        hideLoading();
        showToast('Ralat: ' + err.message, 'error');
      })
      .saveAppSettings(payload);
  }

  function confirmDeleteAllUnit() {
    openConfirmDeleteModal(
      'Padam Semua Unit Kokurikulum',
      'Adakah anda pasti mahu memadam SEMUA unit kokurikulum daripada pangkalan data? Tindakan ini tidak boleh dikembalikan.',
      function() {
        showLoading('Memadam semua unit kokurikulum...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              loadUnitData();
            } else {
              showToast((res && res.message) || 'Gagal memadam unit.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteAllUnitKoku();
      }
    );
  }

  function confirmDeleteAllMurid() {
    openConfirmDeleteModal(
      'Padam Semua Data Murid',
      'Adakah anda pasti mahu memadam SEMUA rekod murid daripada pangkalan data? Tindakan ini tidak boleh dikembalikan.',
      function() {
        showLoading('Memadam semua data murid...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              loadMuridData();
            } else {
              showToast((res && res.message) || 'Gagal memadam data.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteAllMurid();
      }
    );
  }

  function confirmDeleteAllGuru() {
    openConfirmDeleteModal(
      'Padam Semua Data Guru',
      'Adakah anda pasti mahu memadam SEMUA rekod guru penasihat? Tindakan ini tidak boleh dikembalikan.',
      function() {
        showLoading('Memadam semua data guru...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              loadGuruData();
            } else {
              showToast((res && res.message) || 'Gagal memadam data.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteAllGuru();
      }
    );
  }

  function confirmDeleteAllMuridAndGuru() {
    openConfirmDeleteModal(
      'Kosongkan Data Tahun Baharu',
      'Amaran: Semua rekod murid dan guru akan dipadam sepenuhnya bagi persediaan sesi persekolahan baharu. Teruskan?',
      function() {
        showLoading('Mengosongkan data murid dan guru...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              loadMuridData();
              loadGuruData();
            } else {
              showToast((res && res.message) || 'Gagal mengosongkan data.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteAllMuridAndGuru();
      }
    );
  }

  function confirmDeleteAllKehadiran() {
    openConfirmDeleteModal(
      'Padam Semua Rekod Kehadiran',
      'Adakah anda pasti mahu memadam SEMUA rekod kehadiran perjumpaan mingguan daripada pangkalan data? Tindakan ini tidak boleh dikembalikan.',
      function() {
        showLoading('Memadam semua rekod kehadiran...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              if (typeof loadKehadiranList === 'function') loadKehadiranList();
            } else {
              showToast((res && res.message) || 'Gagal memadam rekod kehadiran.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteAllKehadiran();
      }
    );
  }

  function confirmDeleteAllLaporan() {
    openConfirmDeleteModal(
      'Padam Semua Laporan Perjumpaan',
      'Adakah anda pasti mahu memadam SEMUA laporan perjumpaan mingguan daripada pangkalan data? Tindakan ini tidak boleh dikembalikan.',
      function() {
        showLoading('Memadam semua laporan perjumpaan...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              if (typeof loadLaporanData === 'function') loadLaporanData();
            } else {
              showToast((res && res.message) || 'Gagal memadam laporan.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteAllLaporan();
      }
    );
  }

  function confirmDeleteAllPajsk() {
    openConfirmDeleteModal(
      'Padam Semua Penglibatan & Pencapaian',
      'Adakah anda pasti mahu memadam SEMUA rekod penglibatan dan pencapaian PAJSK daripada pangkalan data? Tindakan ini tidak boleh dikembalikan.',
      function() {
        showLoading('Memadam semua rekod penglibatan & pencapaian...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              if (typeof loadPajskData === 'function') loadPajskData();
            } else {
              showToast((res && res.message) || 'Gagal memadam rekod.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteAllPenglibatanPencapaian();
      }
    );
  }

  // ==================== MODUL: UNIT KOKURIKULUM ====================
  function loadUnitData() {
    google.script.run
      .withSuccessHandler(function(res) {
        if (res && res.status === 'success') {
          globalUnitList = res.data || [];
          const welcomeEl = document.getElementById('statWelcomeUnits');
          if (welcomeEl) welcomeEl.textContent = globalUnitList.length;
          populateUnitDropdowns();
          renderUnitTable();
        }
      })
      .withFailureHandler(function(err) {
        const tbody = document.getElementById('tableUnitBody');
        if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-red-500">Ralat memuatkan unit: ${escapeHtml(err.message)}</td></tr>`;
      })
      .getUnitKokuList();
  }

  function populateUnitDropdowns() {
    const ubUnits = globalUnitList.filter(u => u.kategori === 'Unit Beruniform').map(u => u.nama_unit).sort();
    const kpUnits = globalUnitList.filter(u => u.kategori === 'Kelab & Persatuan').map(u => u.nama_unit).sort();
    const spUnits = globalUnitList.filter(u => u.kategori === 'Sukan & Permainan').map(u => u.nama_unit).sort();

    const buildOpts = (arr) => '<option value="">Tiada / Pilih...</option>' + arr.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');

    ['ub_murid', 'ub_guru', 'edit_ub_murid'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = buildOpts(ubUnits);
    });
    ['kp_murid', 'kp_guru', 'edit_kp_murid'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = buildOpts(kpUnits);
    });
    ['sp_murid', 'sp_guru', 'edit_sp_murid'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = buildOpts(spUnits);
    });

    updateFilterMuridUnit();
    updateFilterLaporanUnit();
    updateFilterAttHistUnit();
  }

  function submitFormUnit(e) {
    e.preventDefault();
    const payload = {
      kategori: document.getElementById('kategori_unit').value,
      nama_unit: document.getElementById('nama_unit').value.trim()
    };

    showLoading('Mendaftarkan unit baharu...');
    google.script.run
      .withSuccessHandler(function(res) {
        hideLoading();
        if (res && res.status === 'success') {
          showToast(res.message);
          document.getElementById('formUnit').reset();
          loadUnitData();
        } else {
          showToast((res && res.message) || 'Gagal mendaftar unit.', 'error');
        }
      })
      .withFailureHandler(function(err) {
        hideLoading();
        showToast('Ralat: ' + err.message, 'error');
      })
      .addUnitKoku(payload);
  }

  function renderUnitTable() {
    const tbody = document.getElementById('tableUnitBody');
    if (!tbody) return;
    document.getElementById('unitCountBadge').textContent = globalUnitList.length + ' Unit';

    if (globalUnitList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="py-8 text-center text-slate-400">Tiada unit berdaftar lagi.</td></tr>';
      renderPaginationControls('paginationUnit', 0, 1, 'goToUnitPage');
      return;
    }

    // Susun A-Z kategori, diikuti A-Z nama unit
    const sorted = [...globalUnitList].sort((a, b) =>
      (a.kategori || '').localeCompare((b.kategori || ''), 'ms', { sensitivity: 'base' }) ||
      (a.nama_unit || '').localeCompare((b.nama_unit || ''), 'ms', { sensitivity: 'base' })
    );

    const totalPages = Math.max(1, Math.ceil(sorted.length / ROWS_PER_PAGE));
    if (paginationState.unit > totalPages) paginationState.unit = totalPages;
    const startIndex = (paginationState.unit - 1) * ROWS_PER_PAGE;
    const pageItems = sorted.slice(startIndex, startIndex + ROWS_PER_PAGE);

    tbody.innerHTML = pageItems.map((u, idx) => {
      let badgeColor = 'bg-indigo-50 text-indigo-700';
      if (u.kategori === 'Kelab & Persatuan') badgeColor = 'bg-emerald-50 text-emerald-700';
      if (u.kategori === 'Sukan & Permainan') badgeColor = 'bg-amber-50 text-amber-700';
      const safeName = escapeHtml(u.nama_unit).replace(/'/g, "\\'");
      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td class="py-3 px-3 text-slate-500">${startIndex + idx + 1}</td>
          <td class="py-3 px-3"><span class="px-2.5 py-1 rounded-full text-xs font-semibold ${badgeColor}">${escapeHtml(u.kategori)}</span></td>
          <td class="py-3 px-3 font-semibold text-primary">${escapeHtml(u.nama_unit)}</td>
          <td class="py-3 px-3 text-right">
            <button type="button" onclick="confirmDeleteUnit('${u.firebase_id}', '${safeName}')" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold transition-colors">
              <i class="ph ph-trash"></i> Padam
            </button>
          </td>
        </tr>
      `;
    }).join('');

    renderPaginationControls('paginationUnit', sorted.length, paginationState.unit, 'goToUnitPage');
  }

  function goToUnitPage(page) {
    paginationState.unit = page;
    renderUnitTable();
  }

  function confirmDeleteUnit(docId, unitName) {
    openConfirmDeleteModal(
      'Padam Unit Kokurikulum',
      `Adakah anda pasti mahu memadam unit "${unitName}"?`,
      function() {
        showLoading('Memadam unit...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              loadUnitData();
            } else {
              showToast((res && res.message) || 'Gagal memadam unit.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteUnitKoku(docId);
      }
    );
  }
</script>
