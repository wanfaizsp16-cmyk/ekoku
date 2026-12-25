
  // ==================== MODUL: FAIL UNIT - CARTA ORGANISASI ====================
  let globalCartaList = [];
  let cartaMembersCache = {
    all: [],
    t4: [],
    t5: [],
    t6: []
  };

  const CARTA_FIELDS_CONFIG = [
    { id: 'carta_pengerusi', group: 'all' },
    { id: 'carta_naib_pengerusi', group: 'all' },
    { id: 'carta_setiausaha', group: 'all' },
    { id: 'carta_naib_setiausaha', group: 'all' },
    { id: 'carta_bendahari', group: 'all' },
    { id: 'carta_naib_bendahari', group: 'all' },
    { id: 'carta_ajk_t4_1', group: 't4' },
    { id: 'carta_ajk_t4_2', group: 't4' },
    { id: 'carta_ajk_t5_1', group: 't5' },
    { id: 'carta_ajk_t5_2', group: 't5' },
    { id: 'carta_ajk_t6_1', group: 't6' },
    { id: 'carta_ajk_t6_2', group: 't6' }
  ];

  // Inisialisasi dropdown carian untuk semua medan jawatan apabila halaman dimuatkan
  window.addEventListener('DOMContentLoaded', function() {
    initCartaSearchableDropdowns();
  });

  function initCartaSearchableDropdowns() {
    CARTA_FIELDS_CONFIG.forEach(cfg => {
      const input = document.getElementById(cfg.id);
      if (!input || input.dataset.searchableInit === '1') return;
      input.dataset.searchableInit = '1';

      // Buang atribut list (datalist) lama supaya tidak bertindih dengan dropdown carian tersuai
      input.removeAttribute('list');
      input.setAttribute('autocomplete', 'off');

      // Bungkus input di dalam bekas relative untuk meletakkan panel dropdown
      const wrapper = document.createElement('div');
      wrapper.className = 'relative carta-searchable-wrap';
      input.parentNode.insertBefore(wrapper, input);
      wrapper.appendChild(input);

      // Tambah ruang kanan pada input untuk ikon dropdown
      input.classList.add('pr-8');

      const iconBtn = document.createElement('button');
      iconBtn.type = 'button';
      iconBtn.tabIndex = -1;
      iconBtn.className = 'absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-primary transition-colors';
      iconBtn.innerHTML = '<i class="ph ph-magnifying-glass text-sm"></i>';
      wrapper.appendChild(iconBtn);

      const dropdown = document.createElement('div');
      dropdown.id = `${cfg.id}_dropdown`;
      dropdown.className = 'carta-dropdown-panel hidden absolute z-40 left-0 right-0 mt-1 max-h-[340px] overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl divide-y divide-slate-100';
      wrapper.appendChild(dropdown);

      const openAndRender = () => {
        closeAllCartaDropdowns(dropdown);
        renderCartaDropdownOptions(cfg.id, cfg.group, input.value);
        dropdown.classList.remove('hidden');
      };

      input.addEventListener('focus', openAndRender);
      input.addEventListener('input', openAndRender);
      iconBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (dropdown.classList.contains('hidden')) {
          input.focus();
          openAndRender();
        } else {
          dropdown.classList.add('hidden');
        }
      });
    });

    // Tutup semua dropdown apabila klik di luar
    document.addEventListener('click', function(e) {
      if (!e.target.closest('.carta-searchable-wrap')) {
        closeAllCartaDropdowns();
      }
    });
  }

  function closeAllCartaDropdowns(exceptEl = null) {
    document.querySelectorAll('.carta-dropdown-panel').forEach(panel => {
      if (panel !== exceptEl) panel.classList.add('hidden');
    });
  }

  function renderCartaDropdownOptions(inputId, group, query) {
    const dropdown = document.getElementById(`${inputId}_dropdown`);
    if (!dropdown) return;

    const list = cartaMembersCache[group] || [];
    const q = (query || '').trim().toLowerCase();
    const filtered = q
      ? list.filter(m =>
          (m.nama || '').toLowerCase().includes(q) ||
          (m.kelas || '').toLowerCase().includes(q)
        )
      : list;

    if (filtered.length === 0) {
      dropdown.innerHTML = `<div class="px-3 py-2.5 text-xs text-slate-400 italic">${q ? 'Tiada nama murid sepadan.' : 'Tiada murid dalam senarai.'}</div>`;
      return;
    }

    dropdown.innerHTML = filtered.map(m => {
      const safeNama = escapeHtml(m.nama || '').replace(/'/g, "\\'");
      const subInfo = (m.kelas || '').trim();
      return `
        <button type="button" onclick="selectCartaDropdownMurid('${inputId}', '${safeNama}')"
          class="w-full text-left px-3 py-2 h-[34px] hover:bg-blue-50 transition-colors flex items-center justify-between gap-2">
          <span class="text-xs font-semibold text-primary truncate">${escapeHtml(m.nama || '')}</span>
          ${subInfo ? `<span class="text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">${escapeHtml(subInfo)}</span>` : ''}
        </button>
      `;
    }).join('');
  }

  function selectCartaDropdownMurid(inputId, nama) {
    const input = document.getElementById(inputId);
    if (input) {
      input.value = nama;
    }
    closeAllCartaDropdowns();
  }

  function toggleCartaFieldsLock() {
    const kat = (document.getElementById('carta_kategori') || {}).value || '';
    const unit = (document.getElementById('carta_unit') || {}).value || '';
    const fieldset = document.getElementById('cartaFieldsFieldset');
    if (fieldset) {
      fieldset.disabled = !(kat && unit);
    }
  }

  function loadCartaOrganisasiData() {
    initCartaSearchableDropdowns();
    toggleCartaFieldsLock();
    google.script.run
      .withSuccessHandler(function(res) {
        if (res && res.status === 'success') {
          globalCartaList = res.data || [];
          updateFilterCartaUnit();
          renderCartaTable();
        }
      })
      .withFailureHandler(function(err) {
        const tbody = document.getElementById('tableCartaBody');
        if (tbody) {
          tbody.innerHTML = `<tr><td colspan="3" class="py-6 text-center text-red-500">Ralat memuatkan carta organisasi: ${escapeHtml(err.message)}</td></tr>`;
        }
      })
      .getCartaOrganisasiList();
  }

  function updateFilterCartaUnit() {
    const katEl = document.getElementById('filterCartaKategori');
    const unitSel = document.getElementById('filterCartaUnit');
    if (!unitSel) return;

    const kat = katEl ? katEl.value : '';
    const prevUnit = unitSel.value;
    const unitsFromMaster = globalUnitList
      .filter(u => !kat || u.kategori === kat)
      .map(u => u.nama_unit);
    const unitsFromCarta = globalCartaList
      .filter(c => !kat || c.kategori === kat)
      .map(c => c.unit);
    const uniqueUnits = [...new Set([...unitsFromMaster, ...unitsFromCarta].filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'ms', { sensitivity: 'base' }));

    unitSel.innerHTML = '<option value="">Semua Unit</option>' +
      uniqueUnits.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');

    if (prevUnit && uniqueUnits.includes(prevUnit)) {
      unitSel.value = prevUnit;
    }
    renderCartaTable();
  }

  function updateCartaUnitDropdown() {
    const kat = document.getElementById('carta_kategori').value;
    const sel = document.getElementById('carta_unit');
    if (!sel) return;
    const filtered = globalUnitList
      .filter(u => u.kategori === kat)
      .map(u => u.nama_unit)
      .sort((a, b) => a.localeCompare(b, 'ms', { sensitivity: 'base' }));
    sel.innerHTML = '<option value="">Pilih Unit...</option>' +
      filtered.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
    populateCartaMuridDatalists('', '');
    toggleCartaFieldsLock();
  }

  function onCartaUnitChange() {
    const kat = document.getElementById('carta_kategori').value;
    const unit = document.getElementById('carta_unit').value;
    populateCartaMuridDatalists(kat, unit);
    toggleCartaFieldsLock();

    if (!kat || !unit) return;
    const existing = globalCartaList.find(c => c.kategori === kat && c.unit === unit);
    if (existing) {
      fillCartaForm(existing);
      showToast(`Carta organisasi sedia ada bagi ${unit} dimuatkan.`);
    }
  }

  function populateCartaMuridDatalists(kat, unit) {
    const fieldMap = {
      'Unit Beruniform': 'unit_beruniform',
      'Kelab & Persatuan': 'kelab_persatuan',
      'Sukan & Permainan': 'sukan_permainan'
    };
    const fieldKey = fieldMap[kat];
    const members = (kat && unit && fieldKey)
      ? globalMuridList.filter(m => m[fieldKey] === unit)
      : globalMuridList;

    const sortByNama = (arr) => [...arr]
      .filter(m => m && m.nama)
      .sort((a, b) => (a.nama || '').localeCompare((b.nama || ''), 'ms', { sensitivity: 'base' }));

    cartaMembersCache = {
      all: sortByNama(members),
      t4: sortByNama(members.filter(m => m.tahun === 'Tahun 4')),
      t5: sortByNama(members.filter(m => m.tahun === 'Tahun 5')),
      t6: sortByNama(members.filter(m => m.tahun === 'Tahun 6'))
    };

    initCartaSearchableDropdowns();
  }

  function getCartaFormPayload() {
    return {
      kategori: document.getElementById('carta_kategori').value,
      unit: document.getElementById('carta_unit').value,
      sesi: (document.getElementById('carta_sesi').value || '').trim() || String(new Date().getFullYear()),
      pengerusi: (document.getElementById('carta_pengerusi').value || '').trim(),
      naib_pengerusi: (document.getElementById('carta_naib_pengerusi').value || '').trim(),
      setiausaha: (document.getElementById('carta_setiausaha').value || '').trim(),
      naib_setiausaha: (document.getElementById('carta_naib_setiausaha').value || '').trim(),
      bendahari: (document.getElementById('carta_bendahari').value || '').trim(),
      naib_bendahari: (document.getElementById('carta_naib_bendahari').value || '').trim(),
      ajk_t4_1: (document.getElementById('carta_ajk_t4_1').value || '').trim(),
      ajk_t4_2: (document.getElementById('carta_ajk_t4_2').value || '').trim(),
      ajk_t5_1: (document.getElementById('carta_ajk_t5_1').value || '').trim(),
      ajk_t5_2: (document.getElementById('carta_ajk_t5_2').value || '').trim(),
      ajk_t6_1: (document.getElementById('carta_ajk_t6_1').value || '').trim(),
      ajk_t6_2: (document.getElementById('carta_ajk_t6_2').value || '').trim()
    };
  }

  function fillCartaForm(data) {
    if (!data) return;
    document.getElementById('carta_kategori').value = data.kategori || '';
    updateCartaUnitDropdown();
    const unitSel = document.getElementById('carta_unit');
    ensureSelectOption(unitSel, data.unit);
    unitSel.value = data.unit || '';
    populateCartaMuridDatalists(data.kategori || '', data.unit || '');

    document.getElementById('carta_sesi').value = data.sesi || String(new Date().getFullYear());
    document.getElementById('carta_pengerusi').value = data.pengerusi || '';
    document.getElementById('carta_naib_pengerusi').value = data.naib_pengerusi || '';
    document.getElementById('carta_setiausaha').value = data.setiausaha || '';
    document.getElementById('carta_naib_setiausaha').value = data.naib_setiausaha || '';
    document.getElementById('carta_bendahari').value = data.bendahari || '';
    document.getElementById('carta_naib_bendahari').value = data.naib_bendahari || '';
    document.getElementById('carta_ajk_t4_1').value = data.ajk_t4_1 || '';
    document.getElementById('carta_ajk_t4_2').value = data.ajk_t4_2 || '';
    document.getElementById('carta_ajk_t5_1').value = data.ajk_t5_1 || '';
    document.getElementById('carta_ajk_t5_2').value = data.ajk_t5_2 || '';
    document.getElementById('carta_ajk_t6_1').value = data.ajk_t6_1 || '';
    document.getElementById('carta_ajk_t6_2').value = data.ajk_t6_2 || '';
  }

  function resetFormCartaOrganisasi() {
    const form = document.getElementById('formCartaOrganisasi');
    if (form) form.reset();
    document.getElementById('carta_sesi').value = String(new Date().getFullYear());
    updateCartaUnitDropdown();
  }

  function submitFormCartaOrganisasi(e) {
    e.preventDefault();
    const payload = getCartaFormPayload();
    if (!payload.kategori || !payload.unit) {
      showToast('Sila pilih Kategori dan Unit Kokurikulum.', 'error');
      return;
    }

    showLoading('Menyimpan carta organisasi...');
    google.script.run
      .withSuccessHandler(function(res) {
        hideLoading();
        if (res && res.status === 'success') {
          showToast(res.message);
          loadCartaOrganisasiData();
        } else {
          showToast((res && res.message) || 'Gagal menyimpan carta organisasi.', 'error');
        }
      })
      .withFailureHandler(function(err) {
        hideLoading();
        showToast('Ralat: ' + err.message, 'error');
      })
      .saveCartaOrganisasi(payload);
  }

  function renderCartaTable() {
    const tbody = document.getElementById('tableCartaBody');
    const badge = document.getElementById('cartaCountBadge');
    if (!tbody) return;

    const katFilter = (document.getElementById('filterCartaKategori') || {}).value || '';
    const unitFilter = (document.getElementById('filterCartaUnit') || {}).value || '';

    const filtered = globalCartaList.filter(item => {
      if (katFilter && !isSameText(item.kategori, katFilter)) return false;
      if (unitFilter && !isSameText(item.unit, unitFilter)) return false;
      return true;
    });

    if (badge) badge.textContent = `${filtered.length} Unit`;

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" class="py-8 text-center text-slate-400">Belum ada carta organisasi disimpan.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(item => {
      const originalIdx = globalCartaList.indexOf(item);
      const safeLabel = escapeHtml(`${item.unit} (${item.sesi || '-'})`).replace(/'/g, "\\'");
      const tarikhDisplay = item.timestamp ? formatTarikhMY(item.timestamp) : (item.sesi || '-');
      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td class="py-3 px-3 text-center text-xs font-medium text-slate-600 whitespace-nowrap">${escapeHtml(tarikhDisplay)}</td>
          <td class="py-3 px-3">
            <div class="font-bold text-primary">${escapeHtml(item.unit)}</div>
          </td>
          <td class="py-3 px-3 text-center whitespace-nowrap">
            <div class="inline-flex items-center justify-center gap-1.5">
              <button type="button" onclick="generateCartaPDF(${originalIdx})" title="Jana PDF" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary hover:bg-primaryLight text-white text-xs font-semibold transition-colors">
                <i class="ph-fill ph-file-pdf text-accent"></i> PDF
              </button>
              <button type="button" onclick="editCartaFromTable(${originalIdx})" title="Edit" class="inline-flex items-center justify-center p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm transition-colors">
                <i class="ph ph-pencil-simple"></i>
              </button>
              <button type="button" onclick="confirmDeleteCarta('${item.firebase_id}', '${safeLabel}')" title="Padam" class="inline-flex items-center justify-center p-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-sm transition-colors">
                <i class="ph ph-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function editCartaFromTable(idx) {
    const item = globalCartaList[idx];
    if (!item) return;
    fillCartaForm(item);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function confirmDeleteCarta(docId, label) {
    openConfirmDeleteModal(
      'Padam Carta Organisasi',
      `Adakah anda pasti mahu memadam carta organisasi bagi "${label}"?`,
      function() {
        showLoading('Memadam carta organisasi...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              loadCartaOrganisasiData();
            } else {
              showToast((res && res.message) || 'Gagal memadam carta organisasi.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteCartaOrganisasi(docId);
      }
    );
  }

  function generateCartaPDFfromForm() {
    const payload = getCartaFormPayload();
    if (!payload.kategori || !payload.unit) {
      showToast('Sila pilih Kategori dan Unit Kokurikulum sebelum menjana PDF.', 'error');
      return;
    }
    buildAndDownloadCartaPDF(payload);
  }

  function generateCartaPDF(idx) {
    const item = globalCartaList[idx];
    if (!item) return;
    buildAndDownloadCartaPDF(item);
  }

  function buildAndDownloadCartaPDF(data) {
    const logoBlock = appSettings.logo_base64
      ? `<img src="${appSettings.logo_base64}" style="height:56px;width:56px;object-fit:contain;margin-right:12px;">`
      : '';

    const box = (jawatan, nama, bg = '#0f2557') => `
      <div style="border:1.5px solid ${bg};border-radius:8px;overflow:hidden;text-align:center;background:#ffffff;box-shadow:0 2px 4px rgba(0,0,0,0.06);">
        <div style="background:${bg};color:#ffffff;font-size:10px;font-weight:800;padding:4px 8px;text-transform:uppercase;letter-spacing:0.5px;">${escapeHtml(jawatan)}</div>
        <div style="padding:8px 8px;font-size:11px;font-weight:700;color:#0f2557;min-height:18px;">${escapeHtml(nama || '-')}</div>
      </div>
    `;

    const htmlContent = `
      <div style="font-family:Inter,Arial,sans-serif;color:#1e293b;padding:10px 18px;margin:0;line-height:1.35;">
        <!-- Kepala Surat -->
        <div style="display:flex;align-items:center;justify-content:center;border-bottom:3px solid #0f2557;padding-bottom:10px;margin-bottom:16px;text-align:center;">
          ${logoBlock}
          <div>
            <div style="font-size:16px;font-weight:800;color:#0f2557;text-transform:uppercase;">${escapeHtml(appSettings.nama_sekolah)}</div>
            <div style="font-size:14px;font-weight:800;color:#b49020;text-transform:uppercase;margin-top:2px;">CARTA ORGANISASI ${escapeHtml(data.unit)}</div>
            <div style="font-size:11px;font-weight:600;color:#475569;">${escapeHtml(data.kategori)} &bull; Sesi ${escapeHtml(data.sesi || new Date().getFullYear())}</div>
          </div>
        </div>

        <!-- Baris 1: Pengerusi -->
        <div style="display:flex;justify-content:center;">
          <div style="width:46%;">${box('Pengerusi', data.pengerusi, '#0b2545')}</div>
        </div>
        <div style="display:flex;justify-content:center;"><div style="width:2px;height:18px;background:#94a3b8;"></div></div>

        <!-- Baris 2: Naib Pengerusi -->
        <div style="display:flex;justify-content:center;">
          <div style="width:46%;">${box('Naib Pengerusi', data.naib_pengerusi, '#13315c')}</div>
        </div>
        <div style="display:flex;justify-content:center;"><div style="width:2px;height:18px;background:#94a3b8;"></div></div>

        <!-- Baris 3: Setiausaha & Bendahari -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:12px;">
          ${box('Setiausaha', data.setiausaha, '#1e40af')}
          ${box('Bendahari', data.bendahari, '#1e40af')}
        </div>

        <!-- Baris 4: Naib Setiausaha & Naib Bendahari -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:18px;">
          ${box('Naib Setiausaha', data.naib_setiausaha, '#3b82f6')}
          ${box('Naib Bendahari', data.naib_bendahari, '#3b82f6')}
        </div>

        <!-- Garis Pemisah AJK -->
        <div style="text-align:center;margin:14px 0 10px 0;">
          <span style="display:inline-block;background:#c59b27;color:#0b2545;font-size:11px;font-weight:800;padding:4px 18px;border-radius:9999px;text-transform:uppercase;letter-spacing:0.6px;">Ahli Jawatankuasa (AJK)</span>
        </div>

        <!-- Baris 5: AJK Tahun 4, 5, 6 -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
          <div style="border:1.5px solid #2563eb;border-radius:8px;overflow:hidden;background:#eff6ff;">
            <div style="background:#2563eb;color:#ffffff;font-size:10px;font-weight:800;padding:5px;text-align:center;text-transform:uppercase;">AJK Tahun 4</div>
            <div style="padding:8px;font-size:11px;font-weight:700;color:#0f2557;border-bottom:1px dashed #bfdbfe;text-align:center;">1. ${escapeHtml(data.ajk_t4_1 || '-')}</div>
            <div style="padding:8px;font-size:11px;font-weight:700;color:#0f2557;text-align:center;">2. ${escapeHtml(data.ajk_t4_2 || '-')}</div>
          </div>
          <div style="border:1.5px solid #059669;border-radius:8px;overflow:hidden;background:#ecfdf5;">
            <div style="background:#059669;color:#ffffff;font-size:10px;font-weight:800;padding:5px;text-align:center;text-transform:uppercase;">AJK Tahun 5</div>
            <div style="padding:8px;font-size:11px;font-weight:700;color:#0f2557;border-bottom:1px dashed #a7f3d0;text-align:center;">1. ${escapeHtml(data.ajk_t5_1 || '-')}</div>
            <div style="padding:8px;font-size:11px;font-weight:700;color:#0f2557;text-align:center;">2. ${escapeHtml(data.ajk_t5_2 || '-')}</div>
          </div>
          <div style="border:1.5px solid #d97706;border-radius:8px;overflow:hidden;background:#fffbeb;">
            <div style="background:#d97706;color:#ffffff;font-size:10px;font-weight:800;padding:5px;text-align:center;text-transform:uppercase;">AJK Tahun 6</div>
            <div style="padding:8px;font-size:11px;font-weight:700;color:#0f2557;border-bottom:1px dashed #fde68a;text-align:center;">1. ${escapeHtml(data.ajk_t6_1 || '-')}</div>
            <div style="padding:8px;font-size:11px;font-weight:700;color:#0f2557;text-align:center;">2. ${escapeHtml(data.ajk_t6_2 || '-')}</div>
          </div>
        </div>
      </div>
    `;

    const fileName = `Carta_Organisasi_${(data.unit || 'Unit').replace(/\s+/g, '_')}_${data.sesi || '2026'}.pdf`;
    const opt = {
      margin: [10, 10, 10, 10],
      filename: fileName,
      image: { type: 'jpeg', quality: 0.96 },
      html2canvas: { scale: 2, useCORS: true, scrollY: 0, scrollX: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };

    openPdfPreviewModal(`Pratonton Carta Organisasi: ${data.unit}`, htmlContent, opt);
  }

  // ==================== MODUL: FAIL UNIT - PELAPORAN (PROFIL MURID) ====================
  function initPelaporanMuridView() {
    // Pastikan senarai kelas sentiasa terkini
    const kelasSel = document.getElementById('filterPelaporanKelas');
    if (kelasSel) {
      const prev = kelasSel.value;
      const kelasSet = [...new Set(globalMuridList.map(m => m.kelas).filter(Boolean))].sort();
      kelasSel.innerHTML = '<option value="">Semua Kelas</option>' +
        kelasSet.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('');
      if (prev && kelasSet.includes(prev)) kelasSel.value = prev;
    }

    // Muat turun carta organisasi jika belum ada untuk paparan jawatan
    if (globalCartaList.length === 0) {
      google.script.run
        .withSuccessHandler(function(res) {
          if (res && res.status === 'success') {
            globalCartaList = res.data || [];
          }
        })
        .getCartaOrganisasiList();
    }

    renderPelaporanMuridTable();
  }

  function renderPelaporanMuridTable() {
    const tbody = document.getElementById('tbodyPelaporanMurid');
    const badge = document.getElementById('pelaporanMuridCountBadge');
    if (!tbody) return;

    const tahun = (document.getElementById('filterPelaporanTahun') || {}).value || '';
    const kelas = (document.getElementById('filterPelaporanKelas') || {}).value || '';
    const search = ((document.getElementById('filterPelaporanSearch') || {}).value || '').trim().toLowerCase();

    const filtered = globalMuridList
      .filter(m => {
        if (tahun && !isSameText(m.tahun, tahun)) return false;
        if (kelas && !isSameText(m.kelas, kelas)) return false;
        if (search && !(m.nama || '').toLowerCase().includes(search)) return false;
        return true;
      })
      .sort((a, b) => (a.nama || '').localeCompare((b.nama || ''), 'ms', { sensitivity: 'base' }));

    if (badge) badge.textContent = `${filtered.length} Murid`;

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-slate-400">Tiada rekod murid ditemui.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map((m, idx) => {
      const safeId = escapeHtml(m.firebase_id || m.nama).replace(/'/g, "\\'");
      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td class="py-3 px-3 text-center text-slate-500">${idx + 1}</td>
          <td class="py-3 px-3 font-semibold text-primary">${escapeHtml(m.nama || '-')}</td>
          <td class="py-3 px-3 text-center text-xs">
            <div class="font-semibold text-slate-700">${escapeHtml(m.tahun || '-')}</div>
            <div class="text-slate-500">${escapeHtml(m.kelas || '-')}</div>
          </td>
          <td class="py-3 px-3">
            <div class="flex flex-wrap gap-1">
              ${m.unit_beruniform ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 text-indigo-700">${escapeHtml(m.unit_beruniform)}</span>` : ''}
              ${m.kelab_persatuan ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700">${escapeHtml(m.kelab_persatuan)}</span>` : ''}
              ${m.sukan_permainan ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700">${escapeHtml(m.sukan_permainan)}</span>` : ''}
            </div>
          </td>
          <td class="py-3 px-3 text-center whitespace-nowrap">
            <button type="button" onclick="generateProfilMuridPDF('${safeId}')" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primaryLight text-white text-xs font-bold shadow-xs transition-colors">
              <i class="ph-fill ph-file-pdf text-accent text-sm"></i> PDF
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function getKehadiranStatsByUnit(studentKey, unitName) {
    if (!unitName) return { hadir: 0, jumlah: 0, peratus: 0 };
    let hadir = 0;
    let jumlah = 0;
    globalKehadiranList.forEach(h => {
      if (!isSameText(h.unit, unitName) || !h.rekod) return;
      if (Object.prototype.hasOwnProperty.call(h.rekod, studentKey)) {
        jumlah++;
        if (h.rekod[studentKey] === 'Hadir') hadir++;
      }
    });
    const peratus = jumlah > 0 ? Math.round((hadir / jumlah) * 100) : 0;
    return { hadir, jumlah, peratus };
  }

  function getJawatanMurid(namaMurid) {
    const target = String(namaMurid || '').trim().toLowerCase();
    if (!target) return [];
    const results = [];
    const roleFields = [
      { key: 'pengerusi', label: 'Pengerusi' },
      { key: 'naib_pengerusi', label: 'Naib Pengerusi' },
      { key: 'setiausaha', label: 'Setiausaha' },
      { key: 'naib_setiausaha', label: 'Naib Setiausaha' },
      { key: 'bendahari', label: 'Bendahari' },
      { key: 'naib_bendahari', label: 'Naib Bendahari' },
      { key: 'ajk_t4_1', label: 'AJK Tahun 4' },
      { key: 'ajk_t4_2', label: 'AJK Tahun 4' },
      { key: 'ajk_t5_1', label: 'AJK Tahun 5' },
      { key: 'ajk_t5_2', label: 'AJK Tahun 5' },
      { key: 'ajk_t6_1', label: 'AJK Tahun 6' },
      { key: 'ajk_t6_2', label: 'AJK Tahun 6' }
    ];

    globalCartaList.forEach(carta => {
      roleFields.forEach(rf => {
        if (String(carta[rf.key] || '').trim().toLowerCase() === target) {
          results.push({
            kategori: carta.kategori || '-',
            unit: carta.unit || '-',
            jawatan: rf.label,
            sesi: carta.sesi || '-'
          });
        }
      });
    });
    return results;
  }

  let currentProfilPdfMeta = { studentName: 'Murid', htmlContent: '' };

  function generateProfilMuridPDF(studentKey) {
    const murid = globalMuridList.find(m => (m.firebase_id || m.nama) === studentKey);
    if (!murid) {
      showToast('Rekod murid tidak ditemui.', 'error');
      return;
    }

    const logoBlock = appSettings.logo_base64
      ? `<img src="${appSettings.logo_base64}" style="height:54px;width:54px;object-fit:contain;margin-right:12px;">`
      : '';

    // 1. Kehadiran mengikut kategori
    const attRows = [
      { kategori: 'Unit Beruniform', unit: murid.unit_beruniform || '-' },
      { kategori: 'Kelab & Persatuan', unit: murid.kelab_persatuan || '-' },
      { kategori: 'Sukan & Permainan', unit: murid.sukan_permainan || '-' }
    ].map(item => {
      const stats = item.unit !== '-' ? getKehadiranStatsByUnit(studentKey, item.unit) : { hadir: 0, jumlah: 0, peratus: 0 };
      const pctColor = stats.peratus >= 80 ? '#15803d' : (stats.peratus >= 50 ? '#b45309' : '#b91c1c');
      return `
        <tr>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;color:#0f2557;">${escapeHtml(item.kategori)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(item.unit)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${stats.hadir} / ${stats.jumlah}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;font-weight:bold;color:${pctColor};">${stats.peratus}%</td>
        </tr>
      `;
    }).join('');

    // 2. Jawatan daripada Carta Organisasi (jika tiada jawatan, papar setiap unit sebagai Ahli Biasa)
    const jawatanList = getJawatanMurid(murid.nama);
    let jawatanHtml = '';
    if (jawatanList.length > 0) {
      jawatanHtml = jawatanList.map(j => `
          <tr>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(j.kategori)}</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;color:#0f2557;">${escapeHtml(j.unit)}</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;font-weight:bold;color:#1d4ed8;">${escapeHtml(j.jawatan)}</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(j.sesi)}</td>
          </tr>
        `).join('');
    } else {
      const currentYear = String(new Date().getFullYear());
      const defaultUnits = [
        { kategori: 'Unit Beruniform', unit: murid.unit_beruniform || '-' },
        { kategori: 'Kelab & Persatuan', unit: murid.kelab_persatuan || '-' },
        { kategori: 'Sukan & Permainan', unit: murid.sukan_permainan || '-' }
      ];
      jawatanHtml = defaultUnits.map(item => `
          <tr>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(item.kategori)}</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;color:#0f2557;">${escapeHtml(item.unit)}</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;color:#334155;">Ahli Biasa</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${currentYear}</td>
          </tr>
        `).join('');
    }

    // 3. Pelibatan & Pencapaian (PAJSK) - buang sebarang item berganda (duplicate)
    const rawPajskRecords = globalPajskList
      .filter(r => r.murid_id === studentKey || isSameText(r.nama_murid, murid.nama))
      .sort((a, b) => (b.tarikh || '').localeCompare(a.tarikh || ''));

    const seenPajskKeys = new Set();
    const pajskRecords = rawPajskRecords.filter(r => {
      const jenis = (r.jenis_penglibatan || r.jenis_pelibatan || '').trim().toLowerCase();
      const capaian = (r.perkara === 'Anugerah Khas' ? (r.anugerah || 'Anugerah Khas') : (r.pencapaian || '-')).trim().toLowerCase();
      const dedupeKey = [
        (r.tarikh || '').trim().toLowerCase(),
        (r.program || '').trim().toLowerCase(),
        (r.kategori || '').trim().toLowerCase(),
        (r.peringkat || '').trim().toLowerCase(),
        jenis,
        capaian
      ].join('||');
      if (seenPajskKeys.has(dedupeKey)) return false;
      seenPajskKeys.add(dedupeKey);
      return true;
    });

    const pajskHtml = pajskRecords.length > 0
      ? pajskRecords.map((r, i) => {
          const jenis = r.jenis_penglibatan || r.jenis_pelibatan || '-';
          const capaian = r.perkara === 'Anugerah Khas' ? (r.anugerah || 'Anugerah Khas') : (r.pencapaian || '-');
          return `
            <tr>
              <td style="border:1px solid #cbd5e1;padding:5px 7px;text-align:center;">${i + 1}</td>
              <td style="border:1px solid #cbd5e1;padding:5px 7px;white-space:nowrap;">${escapeHtml(formatTarikhMY(r.tarikh))}</td>
              <td style="border:1px solid #cbd5e1;padding:5px 7px;">
                <div style="font-weight:bold;color:#0f2557;">${escapeHtml(r.program || '-')}</div>
                <div style="font-size:10px;color:#475569;">${escapeHtml(r.kategori || '-')} &bull; ${escapeHtml(r.peringkat || '-')}</div>
              </td>
              <td style="border:1px solid #cbd5e1;padding:5px 7px;">${escapeHtml(jenis)}</td>
              <td style="border:1px solid #cbd5e1;padding:5px 7px;text-align:center;font-weight:bold;color:#15803d;">${escapeHtml(capaian)}</td>
            </tr>
          `;
        }).join('')
      : `<tr><td colspan="5" style="border:1px solid #cbd5e1;padding:8px;text-align:center;color:#64748b;font-style:italic;">Tiada rekod pelibatan &amp; pencapaian buat masa ini.</td></tr>`;

    const htmlContent = `
      <div style="font-family:Inter,Arial,sans-serif;color:#1e293b;padding:16px 20px;margin:0;line-height:1.4;background:#ffffff;">
        <!-- Kepala Surat -->
        <div style="display:flex;align-items:center;border-bottom:3px solid #0f2557;padding-bottom:8px;margin-bottom:14px;">
          ${logoBlock}
          <div>
            <div style="font-size:15px;font-weight:800;color:#0f2557;text-transform:uppercase;">${escapeHtml(appSettings.nama_sekolah)}</div>
            <div style="font-size:12px;font-weight:700;color:#b49020;">LAPORAN PROFIL KOKURIKULUM MURID</div>
          </div>
        </div>

        <!-- Maklumat Murid -->
        <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:14px;">
          <tr>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc;font-weight:bold;width:20%;">Nama Murid</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;color:#0f2557;width:40%;">${escapeHtml(murid.nama || '-')}</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc;font-weight:bold;width:18%;">Tahun / Kelas</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;width:22%;">${escapeHtml(murid.tahun || '-')} ${escapeHtml(murid.kelas || '')}</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc;font-weight:bold;">Jantina</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(normalizeJantina(murid.jantina) || '-')}</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;background:#f8fafc;font-weight:bold;">Tarikh Cetakan</td>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(formatTarikhMY(new Date().toISOString()))}</td>
          </tr>
        </table>

        <!-- Kehadiran Mengikut Kategori -->
        <div style="margin-bottom:14px;">
          <h4 style="background:#0f2557;color:#ffffff;padding:5px 10px;font-size:11px;font-weight:bold;border-radius:4px;margin-bottom:6px;">1. REKOD KEHADIRAN MENGIKUT KATEGORI</h4>
          <table style="width:100%;border-collapse:collapse;font-size:11px;">
            <tr style="background:#f1f5f9;font-weight:bold;text-align:center;">
              <td style="border:1px solid #cbd5e1;padding:5px 8px;text-align:left;width:26%;">Kategori</td>
              <td style="border:1px solid #cbd5e1;padding:5px 8px;text-align:left;">Unit Kokurikulum</td>
              <td style="border:1px solid #cbd5e1;padding:5px 8px;width:20%;">Hadir / Jumlah</td>
              <td style="border:1px solid #cbd5e1;padding:5px 8px;width:16%;">Peratus (%)</td>
            </tr>
            ${attRows}
          </table>
        </div>

        <!-- Jawatan -->
        <div style="margin-bottom:14px;">
          <h4 style="background:#0f2557;color:#ffffff;padding:5px 10px;font-size:11px;font-weight:bold;border-radius:4px;margin-bottom:6px;">2. JAWATAN KOKURIKULUM</h4>
          <table style="width:100%;border-collapse:collapse;font-size:11px;">
            <tr style="background:#f1f5f9;font-weight:bold;text-align:center;">
              <td style="border:1px solid #cbd5e1;padding:5px 8px;text-align:left;width:26%;">Kategori</td>
              <td style="border:1px solid #cbd5e1;padding:5px 8px;text-align:left;">Unit</td>
              <td style="border:1px solid #cbd5e1;padding:5px 8px;width:24%;">Jawatan</td>
              <td style="border:1px solid #cbd5e1;padding:5px 8px;width:12%;">Sesi</td>
            </tr>
            ${jawatanHtml}
          </table>
        </div>

        <!-- Pelibatan & Pencapaian -->
        <div style="margin-bottom:18px;">
          <h4 style="background:#0f2557;color:#ffffff;padding:5px 10px;font-size:11px;font-weight:bold;border-radius:4px;margin-bottom:6px;">3. PELIBATAN &amp; PENCAPAIAN</h4>
          <table style="width:100%;border-collapse:collapse;font-size:10.5px;">
            <tr style="background:#f1f5f9;font-weight:bold;text-align:center;">
              <td style="border:1px solid #cbd5e1;padding:5px 6px;width:6%;">Bil</td>
              <td style="border:1px solid #cbd5e1;padding:5px 6px;width:14%;">Tarikh</td>
              <td style="border:1px solid #cbd5e1;padding:5px 6px;text-align:left;">Program / Peringkat</td>
              <td style="border:1px solid #cbd5e1;padding:5px 6px;text-align:left;width:24%;">Jenis Pelibatan</td>
              <td style="border:1px solid #cbd5e1;padding:5px 6px;width:16%;">Pencapaian</td>
            </tr>
            ${pajskHtml}
          </table>
        </div>

        <!-- Ruangan Tandatangan -->
        <div style="margin-top:26px;display:flex;justify-content:space-between;font-size:11px;page-break-inside:avoid;">
          <div style="width:44%;">
            <p>Disediakan oleh,</p>
            <div style="height:44px;border-bottom:1px solid #334155;margin-bottom:6px;"></div>
            <p style="font-weight:bold;">( Guru Penasihat Kokurikulum )</p>
          </div>
          <div style="width:44%;">
            <p>Disahkan oleh,</p>
            <div style="height:44px;border-bottom:1px solid #334155;margin-bottom:6px;"></div>
            <p style="font-weight:bold;">( GPK Kokurikulum / Pentadbir )</p>
          </div>
        </div>
      </div>
    `;

    const safeFileName = (murid.nama || 'Murid').replace(/[^a-zA-Z0-9]+/g, '_');
    const opt = {
      margin: [8, 8, 8, 8],
      filename: `Profil_Kokurikulum_${safeFileName}.pdf`,
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, scrollY: 0, scrollX: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    openPdfPreviewModal(`Pratonton Profil Kokurikulum: ${murid.nama}`, htmlContent, opt);
  }

  function openPdfPreviewModal(title, htmlContent, pdfOptions) {
    currentProfilPdfMeta = {
      studentName: title || 'Laporan',
      htmlContent: htmlContent,
      opt: pdfOptions || null
    };

    const titleEl = document.getElementById('profilPdfModalTitle');
    const previewEl = document.getElementById('profilPdfPreviewContent');
    const modal = document.getElementById('profilPdfPreviewModal');
    if (titleEl) titleEl.textContent = title || 'Pratonton Laporan PDF';
    if (previewEl) {
      previewEl.innerHTML = htmlContent;
      if (pdfOptions && pdfOptions.jsPDF && pdfOptions.jsPDF.orientation === 'landscape') {
        previewEl.classList.remove('max-w-[794px]');
        previewEl.classList.add('max-w-[1060px]');
      } else {
        previewEl.classList.remove('max-w-[1060px]');
        previewEl.classList.add('max-w-[794px]');
      }
    }
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  function closeProfilPdfPreviewModal() {
    const modal = document.getElementById('profilPdfPreviewModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  function downloadProfilMuridPdfFromModal() {
    if (!currentProfilPdfMeta.htmlContent) {
      showToast('Tiada kandungan laporan untuk dimuat turun.', 'error');
      return;
    }

    showLoading(`Memuat turun PDF ${currentProfilPdfMeta.studentName}...`);
    const container = document.getElementById('pdfRenderContainer');
    container.innerHTML = currentProfilPdfMeta.htmlContent;
    container.classList.remove('hidden');

    const safeFileName = (currentProfilPdfMeta.studentName || 'Murid').replace(/[^a-zA-Z0-9]+/g, '_');
    const opt = currentProfilPdfMeta.opt || {
      margin: [8, 8, 8, 8],
      filename: `Profil_Kokurikulum_${safeFileName}.pdf`,
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, scrollY: 0, scrollX: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opt).from(container).save().then(function() {
      container.classList.add('hidden');
      container.innerHTML = '';
      hideLoading();
      showToast(`Fail PDF berjaya dimuat turun!`);
    }).catch(function(err) {
      container.classList.add('hidden');
      hideLoading();
      showToast('Gagal memuat turun PDF: ' + err, 'error');
    });
  }