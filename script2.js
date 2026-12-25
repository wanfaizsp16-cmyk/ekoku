
  // ==================== MODUL: KEHADIRAN MINGGUAN ====================
  function updateAttUnitDropdown() {
    const kat = document.getElementById('att_kategori').value;
    const sel = document.getElementById('att_unit');
    const filtered = globalUnitList.filter(u => u.kategori === kat).map(u => u.nama_unit).sort();
    sel.innerHTML = '<option value="">Pilih Unit...</option>' + filtered.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
  }

  function getKategoriByUnitName(unitName) {
    const found = globalUnitList.find(u => isSameText(u.nama_unit, unitName));
    return found ? found.kategori : '';
  }

  function loadKehadiranList() {
    google.script.run
      .withSuccessHandler(function(res) {
        if (res && res.status === 'success') {
          globalKehadiranList = res.data || [];
          updateFilterAttHistUnit();
          renderKehadiranHistoryTable();
        }
      })
      .withFailureHandler(function(err) {
        const tbody = document.getElementById('tableAttHistoryBody');
        if (tbody) {
          tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-red-500">Ralat memuatkan rekod: ${escapeHtml(err.message)}</td></tr>`;
        }
      })
      .getKehadiranList();
  }

  function updateFilterAttHistUnit() {
    const katEl = document.getElementById('filterAttHistKategori');
    const unitSel = document.getElementById('filterAttHistUnit');
    if (!unitSel) return;

    const kat = katEl ? katEl.value : '';
    const prevUnit = unitSel.value;

    const unitsFromMaster = globalUnitList
      .filter(u => !kat || u.kategori === kat)
      .map(u => u.nama_unit);

    const unitsFromHist = globalKehadiranList
      .filter(h => !kat || getKategoriByUnitName(h.unit) === kat)
      .map(h => h.unit);

    const uniqueUnits = [...new Set([...unitsFromMaster, ...unitsFromHist].filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'ms', { sensitivity: 'base' }));

    unitSel.innerHTML = '<option value="">Semua Unit</option>' +
      uniqueUnits.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');

    if (prevUnit && uniqueUnits.includes(prevUnit)) {
      unitSel.value = prevUnit;
    }

    renderKehadiranHistoryTable();
  }

  function getTahunSummaryFromRekod(rekod) {
    if (!rekod || typeof rekod !== 'object') return '-';
    const keys = Object.keys(rekod);
    if (keys.length === 0) return '-';
    const tahunSet = new Set();
    keys.forEach(k => {
      const m = globalMuridList.find(s => (s.firebase_id || s.nama) === k);
      if (m && m.tahun) tahunSet.add(m.tahun);
    });
    if (tahunSet.size === 0) return '-';
    return [...tahunSet].sort().join(', ');
  }

  function renderKehadiranHistoryTable() {
    const tbody = document.getElementById('tableAttHistoryBody');
    const badge = document.getElementById('attHistoryCountBadge');
    const modalBadge = document.getElementById('attHistoryModalCountBadge');
    if (!tbody) return;

    const kat = (document.getElementById('filterAttHistKategori') || {}).value || '';
    const unit = (document.getElementById('filterAttHistUnit') || {}).value || '';
    const perj = (document.getElementById('filterAttHistPerjumpaan') || {}).value || '';

    const filtered = globalKehadiranList.filter(item => {
      if (kat && !isSameText(getKategoriByUnitName(item.unit), kat)) return false;
      if (unit && !isSameText(item.unit, unit)) return false;
      if (perj && !isSameText(item.perjumpaan, perj)) return false;
      return true;
    });

    if (badge) badge.textContent = `${filtered.length} Rekod`;
    if (modalBadge) modalBadge.textContent = `${filtered.length} Rekod`;

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-slate-400">Tiada rekod kehadiran terdahulu ditemui.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(item => {
      const originalIdx = globalKehadiranList.indexOf(item);
      const safeLabel = escapeHtml(`${item.unit} (Perjumpaan Ke-${item.perjumpaan || '-'})`).replace(/'/g, "\\'");
      const tahunLabel = getTahunSummaryFromRekod(item.rekod);
      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td class="py-3 px-2.5 text-xs font-medium text-slate-600 text-center whitespace-nowrap">${escapeHtml(formatTarikhMY(item.tarikh))}</td>
          <td class="py-3 px-2.5 text-xs font-bold text-primary text-center whitespace-nowrap">Ke-${escapeHtml(item.perjumpaan || '-')}</td>
          <td class="py-3 px-2.5 text-xs font-semibold text-primary">${escapeHtml(item.unit)}</td>
          <td class="py-3 px-2.5 text-xs font-medium text-slate-600 text-center whitespace-nowrap">${escapeHtml(tahunLabel)}</td>
          <td class="py-3 px-2.5 text-center whitespace-nowrap">
            <div class="inline-flex items-center justify-center gap-1">
              <button type="button" onclick="editKehadiranFromHistory(${originalIdx})" title="Edit Kehadiran" aria-label="Edit Kehadiran" class="inline-flex items-center justify-center p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm transition-colors">
                <i class="ph ph-pencil-simple"></i>
              </button>
              <button type="button" onclick="confirmDeleteKehadiran('${item.firebase_id}', '${safeLabel}')" title="Padam Kehadiran" aria-label="Padam Kehadiran" class="inline-flex items-center justify-center p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-sm transition-colors">
                <i class="ph ph-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function openKehadiranHistoryModal() {
    const modal = document.getElementById('kehadiranHistoryModal');
    const wrapper = document.getElementById('attHistoryTableWrapper');
    if (wrapper) wrapper.classList.remove('hidden');
    updateFilterAttHistUnit();
    renderKehadiranHistoryTable();
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  function closeKehadiranHistoryModal() {
    const modal = document.getElementById('kehadiranHistoryModal');
    const wrapper = document.getElementById('attHistoryTableWrapper');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    if (wrapper) wrapper.classList.add('hidden');
  }

  function editKehadiranFromHistory(index) {
    const item = globalKehadiranList[index];
    if (!item) return;

    closeKehadiranHistoryModal();

    const kat = getKategoriByUnitName(item.unit);
    if (kat) {
      document.getElementById('att_kategori').value = kat;
      updateAttUnitDropdown();
    }

    document.getElementById('att_tarikh').value = item.tarikh || '';
    document.getElementById('att_perjumpaan').value = item.perjumpaan || '';
    const unitSel = document.getElementById('att_unit');
    ensureSelectOption(unitSel, item.unit);
    unitSel.value = item.unit || '';

    const tahunSel = document.getElementById('att_tahun');
    if (tahunSel) {
      const itemTahun = item.tahun || getTahunSummaryFromRekod(item.rekod);
      if (itemTahun && itemTahun !== '-' && !itemTahun.includes(',')) {
        ensureSelectOption(tahunSel, itemTahun);
        tahunSel.value = itemTahun;
      }
    }

    janaSenaraiKehadiran(item.rekod || {});
    showToast(`Rekod kehadiran ${item.unit} dimuatkan untuk dikemaskini.`);
  }

  function confirmDeleteKehadiran(docId, label) {
    openConfirmDeleteModal(
      'Padam Rekod Kehadiran',
      `Adakah anda pasti mahu memadam rekod kehadiran "${label}"?`,
      function() {
        showLoading('Memadam rekod kehadiran...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              loadKehadiranList();
            } else {
              showToast((res && res.message) || 'Gagal memadam rekod kehadiran.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteKehadiran(docId);
      }
    );
  }

  function updateAttStatusBanner(existingRecord) {
    const banner = document.getElementById('attStatusBanner');
    if (!banner) return;

    if (existingRecord) {
      banner.className = 'flex items-start gap-2.5 p-3.5 rounded-xl border bg-amber-50 border-amber-200 text-amber-800 text-xs';
      banner.innerHTML = `
        <i class="ph-fill ph-warning text-base shrink-0 mt-0.5 text-amber-600"></i>
        <div>
          <p class="font-bold">Amaran: Kehadiran telah diisi</p>
          <p class="mt-0.5">Rekod kehadiran bagi <strong>${escapeHtml(existingRecord.unit)} (Perjumpaan Ke-${escapeHtml(existingRecord.perjumpaan)}${existingRecord.tahun ? ' • ' + escapeHtml(existingRecord.tahun) : ''})</strong> telah wujud pada tarikh ${escapeHtml(formatTarikhMY(existingRecord.tarikh))}. Anda masih boleh menyemak, mengemaskini semula tanda kehadiran dan klik Simpan.</p>
        </div>
      `;
    } else {
      banner.className = 'hidden';
      banner.innerHTML = '';
    }
  }

  function janaSenaraiKehadiran(overrideRekod) {
    const tarikh = document.getElementById('att_tarikh').value;
    const perjumpaan = document.getElementById('att_perjumpaan').value;
    const kategori = document.getElementById('att_kategori').value;
    const unit = document.getElementById('att_unit').value;
    const tahun = document.getElementById('att_tahun').value;

    if (!tarikh || !perjumpaan || !kategori || !unit || !tahun) {
      showToast('Sila lengkapkan Tarikh, Perjumpaan Ke-, Kategori, Unit dan Tahun.', 'error');
      return;
    }

    const fieldMap = {
      'Unit Beruniform': 'unit_beruniform',
      'Kelab & Persatuan': 'kelab_persatuan',
      'Sukan & Permainan': 'sukan_permainan'
    };
    const fieldKey = fieldMap[kategori];

    currentAttStudents = globalMuridList
      .filter(m => m[fieldKey] === unit && m.tahun === tahun)
      .sort((a, b) => (a.nama || '').localeCompare((b.nama || ''), 'ms', { sensitivity: 'base' }));

    // Semak jika kehadiran bagi perjumpaan, unit & tahun ini sudah diisi
    const existingRecord = globalKehadiranList.find(h => {
      if (h.unit !== unit || String(h.perjumpaan || '') !== String(perjumpaan)) return false;
      if (h.tahun) return h.tahun === tahun;
      // Fallback untuk rekod lama tanpa medan tahun: semak sama ada mana-mana murid tahun ini ada dalam rekod
      const rekodKeys = Object.keys(h.rekod || {});
      return currentAttStudents.some(m => rekodKeys.includes(m.firebase_id || m.nama));
    });
    updateAttStatusBanner(existingRecord);

    if (currentAttStudents.length === 0) {
      showToast('Tiada murid berdaftar bagi pilihan unit dan tahun ini.', 'error');
      document.getElementById('attListTitle').textContent = `Senarai Kehadiran: ${unit} (${tahun})`;
      document.getElementById('attListSubtitle').textContent = `Perjumpaan Ke-${perjumpaan} • Tarikh: ${formatTarikhMY(tarikh)} • Jumlah Ahli: 0`;
      document.getElementById('tableAttBody').innerHTML = '<tr><td colspan="4" class="py-8 text-center text-slate-400">Tiada murid berdaftar bagi pilihan unit dan tahun ini.</td></tr>';
      updateAttLiveCounters();
      return;
    }

    const rekodToApply = overrideRekod || (existingRecord ? (existingRecord.rekod || {}) : {});
    renderAttTable(tarikh, perjumpaan, unit, rekodToApply);
  }

  function renderAttTable(tarikh, perjumpaan, unit, existingRekod) {
    document.getElementById('attListTitle').textContent = `Senarai Kehadiran: ${unit}`;
    document.getElementById('attListSubtitle').textContent = `Perjumpaan Ke-${perjumpaan} • Tarikh: ${formatTarikhMY(tarikh)} • Jumlah Ahli: ${currentAttStudents.length}`;

    const rekodMap = existingRekod || {};
    const tbody = document.getElementById('tableAttBody');
    tbody.innerHTML = currentAttStudents.map((m, idx) => {
      const key = m.firebase_id || m.nama;
      const isHadir = rekodMap[key] === 'Hadir';

      return `
        <tr id="att_row_${idx}" class="${isHadir ? 'bg-emerald-50/40' : 'bg-slate-50/60'} transition-colors">
          <td class="py-3 px-3 text-slate-500 text-center">${idx + 1}</td>
          <td class="py-3 px-3 font-semibold text-primary">${escapeHtml(m.nama)}</td>
          <td class="py-3 px-3 text-xs text-slate-600 text-center">${escapeHtml(m.kelas)}</td>
          <td class="py-3 px-3 text-center">
            <label class="inline-flex items-center justify-center p-2 rounded-xl border cursor-pointer transition-colors ${isHadir ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200'}" id="att_box_${idx}">
              <input type="checkbox" ${isHadir ? 'checked' : ''} class="att-checkbox w-5 h-5 accent-emerald-600 cursor-pointer" data-idx="${idx}" data-key="${escapeHtml(key)}" onchange="onAttCheckboxChange(${idx})">
            </label>
          </td>
        </tr>
      `;
    }).join('');

    updateAttLiveCounters();
  }

  function onAttCheckboxChange(idx) {
    const cb = document.querySelector(`.att-checkbox[data-idx="${idx}"]`);
    const row = document.getElementById(`att_row_${idx}`);
    const box = document.getElementById(`att_box_${idx}`);
    if (cb && row && box) {
      if (cb.checked) {
        row.className = 'bg-emerald-50/40 transition-colors';
        box.className = 'inline-flex items-center justify-center p-2 rounded-xl border cursor-pointer transition-colors bg-emerald-50 border-emerald-300';
      } else {
        row.className = 'bg-slate-50/60 transition-colors';
        box.className = 'inline-flex items-center justify-center p-2 rounded-xl border cursor-pointer transition-colors bg-slate-50 border-slate-200';
      }
    }
    updateAttLiveCounters();
  }

  function updateAttLiveCounters() {
    const boxes = document.querySelectorAll('.att-checkbox');
    let hadir = 0;
    let tidak = 0;
    boxes.forEach(cb => {
      if (cb.checked) hadir++;
      else tidak++;
    });
    document.getElementById('attLiveHadirBadge').innerHTML = `<i class="ph-fill ph-check-circle"></i> Hadir: ${hadir}`;
    document.getElementById('attLiveTidakBadge').innerHTML = `<i class="ph-fill ph-x-circle"></i> Tidak Hadir: ${tidak}`;
  }

  function tandaiSemuaHadir() {
    document.querySelectorAll('.att-checkbox').forEach(cb => {
      cb.checked = true;
      onAttCheckboxChange(cb.getAttribute('data-idx'));
    });
  }

  function nyahTandaSemuaHadir() {
    document.querySelectorAll('.att-checkbox').forEach(cb => {
      cb.checked = false;
      onAttCheckboxChange(cb.getAttribute('data-idx'));
    });
  }

  function simpanKehadiran() {
    const tarikh = document.getElementById('att_tarikh').value;
    const perjumpaan = document.getElementById('att_perjumpaan').value;
    const unit = document.getElementById('att_unit').value;
    const tahun = document.getElementById('att_tahun').value;

    if (!tarikh || !perjumpaan || !unit || !tahun) {
      showToast('Sila lengkapkan Tarikh, Perjumpaan Ke-, Unit dan Tahun terlebih dahulu.', 'error');
      return;
    }

    const checkboxes = document.querySelectorAll('.att-checkbox');
    if (checkboxes.length === 0) {
      showToast('Sila papar senarai murid terlebih dahulu sebelum menyimpan.', 'error');
      return;
    }

    const rekod = {};
    checkboxes.forEach(cb => {
      const key = cb.getAttribute('data-key');
      rekod[key] = cb.checked ? 'Hadir' : 'Tidak Hadir';
    });

    showLoading('Menyimpan rekod kehadiran...');
    google.script.run
      .withSuccessHandler(function(res) {
        hideLoading();
        if (res && res.status === 'success') {
          showToast(res.message);
          loadKehadiranList();
        } else {
          showToast((res && res.message) || 'Gagal menyimpan kehadiran.', 'error');
        }
      })
      .withFailureHandler(function(err) {
        hideLoading();
        showToast('Ralat: ' + err.message, 'error');
      })
      .saveKehadiran({ tarikh, perjumpaan, unit, tahun, rekod });
  }

  // ==================== MODUL: LAPORAN PERJUMPAAN & PDF ====================
  function updateLaporanUnitDropdown() {
    const kat = document.getElementById('laporan_kategori').value;
    const sel = document.getElementById('laporan_unit');
    const filtered = globalUnitList.filter(u => u.kategori === kat).map(u => u.nama_unit).sort();
    sel.innerHTML = '<option value="">Pilih Unit...</option>' + filtered.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
    checkLaporanStatus();
  }

  function onLaporanUnitChange() {
    checkLaporanStatus();
  }

  function openLaporanGuruModal() {
    const unit = document.getElementById('laporan_unit').value;
    const container = document.getElementById('laporanGuruChecklistContainer');
    const subtitle = document.getElementById('laporanGuruModalSubtitle');
    const modal = document.getElementById('laporanGuruModal');
    if (!modal || !container) return;

    if (!unit) {
      showToast('Sila pilih Unit Kokurikulum terlebih dahulu.', 'error');
      return;
    }

    if (subtitle) subtitle.textContent = `Guru penasihat bagi unit: ${unit}`;

    const matchedGuru = globalGuruList
      .filter(g =>
        isSameText(g.unit_beruniform, unit) ||
        isSameText(g.kelab_persatuan, unit) ||
        isSameText(g.sukan_permainan, unit)
      )
      .sort((a, b) => (a.nama || '').localeCompare((b.nama || ''), 'ms', { sensitivity: 'base' }));

    const currentNames = (document.getElementById('laporan_guru').value || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    if (matchedGuru.length === 0) {
      container.innerHTML = `<p class="py-6 text-center text-xs text-slate-400">Tiada guru penasihat berdaftar bagi unit ${escapeHtml(unit)}.</p>`;
    } else {
      container.innerHTML = matchedGuru.map((g, idx) => {
        const isChecked = currentNames.some(n => isSameText(n, g.nama));
        return `
          <label class="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer hover:bg-blue-50/70 transition-colors">
            <input type="checkbox" ${isChecked ? 'checked' : ''} value="${escapeHtml(g.nama)}" onchange="updateLaporanGuruSelectedCount()" class="laporan-guru-cb w-4 h-4 accent-primary rounded cursor-pointer shrink-0">
            <span class="text-xs sm:text-sm font-semibold text-primary">${escapeHtml(g.nama)}</span>
          </label>
        `;
      }).join('');
    }

    updateLaporanGuruSelectedCount();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeLaporanGuruModal() {
    const modal = document.getElementById('laporanGuruModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  function tickAllLaporanGuru(state) {
    document.querySelectorAll('.laporan-guru-cb').forEach(cb => {
      cb.checked = !!state;
    });
    updateLaporanGuruSelectedCount();
  }

  function updateLaporanGuruSelectedCount() {
    const countEl = document.getElementById('laporanGuruSelectedCount');
    if (!countEl) return;
    const checked = document.querySelectorAll('.laporan-guru-cb:checked').length;
    countEl.textContent = `${checked} dipilih`;
  }

  function applySelectedLaporanGuru() {
    const selected = Array.from(document.querySelectorAll('.laporan-guru-cb:checked'))
      .map(cb => cb.value.trim())
      .filter(Boolean);
    const txt = document.getElementById('laporan_guru');
    if (txt) {
      txt.value = selected.join(', ');
    }
    closeLaporanGuruModal();
  }

  function renderLaporanTahunStatus(filledYears, attData) {
    const container = document.getElementById('laporanTahunStatusBadges');
    if (!container) return;

    const allYears = [...new Set(globalMuridList.map(m => m.tahun).filter(Boolean))].sort();
    const targetYears = allYears.length > 0 ? allYears : ['Tahun 4', 'Tahun 5', 'Tahun 6'];
    const filledSet = new Set((filledYears || []).map(t => String(t).trim().toLowerCase()));

    // Fallback jika rekod lama tiada medan tahun: kesan dari kunci murid
    if (filledSet.size === 0 && attData && typeof attData === 'object') {
      const keys = Object.keys(attData);
      globalMuridList.forEach(m => {
        if (m.tahun && keys.includes(m.firebase_id || m.nama)) {
          filledSet.add(String(m.tahun).trim().toLowerCase());
        }
      });
    }

    const badgesHtml = targetYears.map(thn => {
      const isDone = filledSet.has(String(thn).trim().toLowerCase());
      if (isDone) {
        return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"><i class="ph-bold ph-check text-xs"></i> ${escapeHtml(thn)}</span>`;
      }
      return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200"><i class="ph-bold ph-x text-xs"></i> ${escapeHtml(thn)}</span>`;
    }).join('');

    container.innerHTML = `<span class="text-[11px] font-semibold text-slate-600">Status Kehadiran Tahun:</span> ${badgesHtml}`;
  }

  function checkLaporanStatus() {
    const tarikh = document.getElementById('laporan_tarikh').value;
    const perjumpaan = document.getElementById('laporan_perjumpaan').value;
    const unit = document.getElementById('laporan_unit').value;
    const banner = document.getElementById('laporanLockBanner');
    const fieldset = document.getElementById('laporanFormFieldset');

    document.getElementById('laporan_hadir').value = 0;
    document.getElementById('laporan_tidak_hadir').value = 0;
    document.getElementById('laporan_jumlah').value = 0;
    const pctEl = document.getElementById('laporan_peratus');
    if (pctEl) pctEl.value = '0%';

    if (!perjumpaan || !unit) {
      fieldset.disabled = true;
      const tahunContainer = document.getElementById('laporanTahunStatusBadges');
      if (tahunContainer) {
        tahunContainer.innerHTML = '<span class="text-[11px] font-semibold text-slate-500">Status Kehadiran Tahun:</span> <span class="text-[11px] text-slate-400 italic">Pilih perjumpaan &amp; unit dahulu.</span>';
      }
      banner.className = 'flex items-start gap-3 p-4 rounded-xl border bg-amber-50 border-amber-200 text-amber-800 text-sm';
      banner.innerHTML = `
        <i class="ph-fill ph-lock-key text-xl shrink-0 mt-0.5"></i>
        <div>
          <p class="font-bold">Borang Laporan Dikunci</p>
          <p class="text-xs mt-0.5">Sila pilih <strong>Perjumpaan Ke-</strong> dan <strong>Unit Kokurikulum</strong> untuk menyemak status kehadiran.</p>
        </div>
      `;
      return;
    }

    banner.className = 'flex items-start gap-3 p-4 rounded-xl border bg-blue-50 border-blue-200 text-blue-800 text-sm';
    banner.innerHTML = `
      <i class="ph ph-spinner animate-spin text-xl shrink-0 mt-0.5"></i>
      <div>
        <p class="font-bold">Menyemak Kelayakan Laporan...</p>
        <p class="text-xs mt-0.5">Mengesahkan rekod kehadiran dan laporan sedia ada di Firestore.</p>
      </div>
    `;

    google.script.run
      .withSuccessHandler(function(res) {
        if (!res || res.status !== 'success') {
          fieldset.disabled = true;
          banner.className = 'flex items-start gap-3 p-4 rounded-xl border bg-red-50 border-red-200 text-red-800 text-sm';
          banner.innerHTML = `<i class="ph-fill ph-warning-circle text-xl shrink-0 mt-0.5"></i><div><p class="font-bold">Ralat Semakan</p><p class="text-xs">${escapeHtml(res && res.message)}</p></div>`;
          return;
        }

        renderLaporanTahunStatus(res.filledYears || [], res.attendanceData || {});

        if (res.reportExists) {
          fieldset.disabled = true;
          banner.className = 'flex items-start gap-3 p-4 rounded-xl border bg-red-50 border-red-200 text-red-800 text-sm';
          banner.innerHTML = `
            <i class="ph-fill ph-prohibit text-xl shrink-0 mt-0.5"></i>
            <div>
              <p class="font-bold">Laporan Sudah Wujud</p>
              <p class="text-xs mt-0.5">Laporan bagi <strong>${escapeHtml(unit)} (Perjumpaan Ke-${escapeHtml(perjumpaan)})</strong> telah pun direkodkan sebelum ini.</p>
            </div>
          `;
          return;
        }

        if (!res.attendanceExists) {
          fieldset.disabled = true;
          banner.className = 'flex items-start gap-3 p-4 rounded-xl border bg-amber-50 border-amber-200 text-amber-800 text-sm';
          banner.innerHTML = `
            <i class="ph-fill ph-lock-key text-xl shrink-0 mt-0.5"></i>
            <div>
              <p class="font-bold">Rekod Kehadiran Belum Diisi</p>
              <p class="text-xs mt-0.5">Sila lengkapkan dan simpan rekod <strong>Kehadiran Mingguan</strong> bagi ${escapeHtml(unit)} (Perjumpaan Ke-${escapeHtml(perjumpaan)}) terlebih dahulu.</p>
            </div>
          `;
          return;
        }

        // Layak untuk mengisi laporan
        const attData = res.attendanceData || {};
        let h = 0, th = 0;
        Object.values(attData).forEach(st => {
          if (st === 'Hadir') h++;
          else th++;
        });
        const total = h + th;
        const pct = total > 0 ? Math.round((h / total) * 100) : 0;

        document.getElementById('laporan_hadir').value = h;
        document.getElementById('laporan_tidak_hadir').value = th;
        document.getElementById('laporan_jumlah').value = total;
        if (pctEl) pctEl.value = pct + '%';

        if (res.attendanceTarikh) {
          document.getElementById('laporan_tarikh').value = res.attendanceTarikh;
        }

        fieldset.disabled = false;
        banner.className = 'flex items-start gap-3 p-4 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-800 text-sm';
        banner.innerHTML = `
          <i class="ph-fill ph-check-circle text-xl shrink-0 mt-0.5"></i>
          <div>
            <p class="font-bold">Borang Laporan Dibuka</p>
            <p class="text-xs mt-0.5">Rekod kehadiran disahkan (${h} Hadir, ${th} Tidak Hadir • ${pct}%). Sila lengkapkan butiran aktiviti di bawah.</p>
          </div>
        `;
      })
      .withFailureHandler(function(err) {
        fieldset.disabled = true;
        showToast('Ralat semakan laporan: ' + err.message, 'error');
      })
      .checkLaporanEligibility(unit, perjumpaan, tarikh);
  }

  function compressImageFile(file, maxWidth, quality, callback) {
    const reader = new FileReader();
    reader.onload = function(e) {
      const img = new Image();
      img.onload = function() {
        const canvas = document.createElement('canvas');
        let w = img.width;
        let h = img.height;
        if (w > maxWidth) {
          h = Math.round((h * maxWidth) / w);
          w = maxWidth;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        callback(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function handleLaporanImages(e) {
    const files = Array.from(e.target.files || []).slice(0, 3);
    if ((e.target.files || []).length > 3) {
      showToast('Maksimum 3 keping gambar sahaja dipilih.', 'error');
    }
    laporanImagesBase64 = [];
    const preview = document.getElementById('laporanImagePreview');
    preview.innerHTML = '';

    files.forEach((file, idx) => {
      compressImageFile(file, 800, 0.75, function(base64) {
        laporanImagesBase64.push(base64);
        const div = document.createElement('div');
        div.className = 'relative rounded-xl overflow-hidden border border-slate-200 aspect-video bg-slate-100';
        div.innerHTML = `<img src="${base64}" class="w-full h-full object-cover" alt="Gambar ${idx + 1}">`;
        preview.appendChild(div);
      });
    });
  }

  function submitFormLaporan(e) {
    e.preventDefault();
    const hadir = parseInt(document.getElementById('laporan_hadir').value || 0, 10);
    const tidakHadir = parseInt(document.getElementById('laporan_tidak_hadir').value || 0, 10);
    const jumlah = parseInt(document.getElementById('laporan_jumlah').value || 0, 10);
    const peratus = jumlah > 0 ? Math.round((hadir / jumlah) * 100) : 0;

    const payload = {
      tarikh: document.getElementById('laporan_tarikh').value,
      masa: document.getElementById('laporan_masa').value.trim(),
      perjumpaan: document.getElementById('laporan_perjumpaan').value,
      kategori: document.getElementById('laporan_kategori').value,
      unit: document.getElementById('laporan_unit').value,
      hadir: hadir,
      tidak_hadir: tidakHadir,
      jumlah: jumlah,
      peratus: peratus,
      guru_bertugas: document.getElementById('laporan_guru').value.trim(),
      tajuk: document.getElementById('laporan_tajuk').value.trim(),
      aktiviti: document.getElementById('laporan_aktiviti').value.trim(),
      rumusan: document.getElementById('laporan_rumusan').value.trim(),
      gambar: laporanImagesBase64
    };

    showLoading('Menyimpan laporan perjumpaan...');
    google.script.run
      .withSuccessHandler(function(res) {
        hideLoading();
        if (res && res.status === 'success') {
          showToast(res.message);
          document.getElementById('formLaporan').reset();
          const lapMasa = document.getElementById('laporan_masa');
          if (lapMasa) lapMasa.value = appSettings.masa_perjumpaan || '2:00 - 4:00 Petang';
          laporanImagesBase64 = [];
          document.getElementById('laporanImagePreview').innerHTML = '';
          checkLaporanStatus();
          loadLaporanData();
        } else {
          showToast((res && res.message) || 'Gagal menyimpan laporan.', 'error');
        }
      })
      .withFailureHandler(function(err) {
        hideLoading();
        showToast('Ralat: ' + err.message, 'error');
      })
      .addLaporan(payload);
  }

  function loadLaporanData() {
    google.script.run
      .withSuccessHandler(function(res) {
        if (res && res.status === 'success') {
          globalLaporanList = res.data || [];
          paginationState.laporan = 1;
          updateFilterLaporanUnit();
          renderLaporanTable();
        }
      })
      .withFailureHandler(function(err) {
        const tbody = document.getElementById('tableLaporanBody');
        if (tbody) {
          tbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-red-500">Ralat memuatkan laporan: ${escapeHtml(err.message)}</td></tr>`;
        }
      })
      .getLaporanList();
  }

  function updateFilterLaporanUnit() {
    const katEl = document.getElementById('filterLaporanKategori');
    const unitSel = document.getElementById('filterLaporanUnit');
    if (!unitSel) return;

    const kat = katEl ? katEl.value : '';
    const prevUnit = unitSel.value;

    const unitFromMaster = globalUnitList
      .filter(u => !kat || u.kategori === kat)
      .map(u => u.nama_unit);

    const unitFromReports = globalLaporanList
      .filter(l => !kat || l.kategori === kat)
      .map(l => l.unit);

    const uniqueUnits = [...new Set([...unitFromMaster, ...unitFromReports].filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'ms', { sensitivity: 'base' }));

    unitSel.innerHTML = '<option value="">Semua Unit</option>' +
      uniqueUnits.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');

    if (prevUnit && uniqueUnits.includes(prevUnit)) {
      unitSel.value = prevUnit;
    }

    paginationState.laporan = 1;
    renderLaporanTable();
  }

  function resetLaporanPageAndRender() {
    paginationState.laporan = 1;
    renderLaporanTable();
  }

  function renderLaporanTable() {
    const tbody = document.getElementById('tableLaporanBody');
    if (!tbody) return;

    const katEl = document.getElementById('filterLaporanKategori');
    const unitEl = document.getElementById('filterLaporanUnit');
    const kat = katEl ? katEl.value : '';
    const unit = unitEl ? unitEl.value : '';

    const filteredLaporan = globalLaporanList.filter(lap => {
      if (kat && !isSameText(lap.kategori, kat)) return false;
      if (unit && !isSameText(lap.unit, unit)) return false;
      return true;
    });

    const badgeEl = document.getElementById('laporanCountBadge');
    if (badgeEl) {
      badgeEl.textContent = `${filteredLaporan.length} Laporan`;
    }

    if (filteredLaporan.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="py-8 text-center text-slate-400">Tiada laporan sepadan dengan tapisan.</td></tr>';
      renderPaginationControls('paginationLaporan', 0, 1, 'goToLaporanPage');
      return;
    }

    // Susun pengisian terbaru sentiasa di atas (berdasarkan timestamp / tarikh)
    const sorted = [...filteredLaporan].sort((a, b) => {
      const tsA = a.timestamp || '';
      const tsB = b.timestamp || '';
      if (tsA && tsB && tsA !== tsB) return tsB.localeCompare(tsA);
      return (b.tarikh || '').localeCompare(a.tarikh || '');
    });

    const totalPages = Math.max(1, Math.ceil(sorted.length / ROWS_PER_PAGE));
    if (paginationState.laporan > totalPages) paginationState.laporan = totalPages;
    const startIndex = (paginationState.laporan - 1) * ROWS_PER_PAGE;
    const pageItems = sorted.slice(startIndex, startIndex + ROWS_PER_PAGE);

    tbody.innerHTML = pageItems.map(lap => {
      const originalIdx = globalLaporanList.indexOf(lap);
      const safeLabel = escapeHtml(`${lap.unit} (Perjumpaan Ke-${lap.perjumpaan})`).replace(/'/g, "\\'");
      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td class="py-3 px-3 text-xs font-bold text-primary whitespace-nowrap text-center">Ke-${escapeHtml(lap.perjumpaan)}</td>
          <td class="py-3 px-3 font-semibold text-primary">${escapeHtml(lap.unit)}</td>
          <td class="py-3 px-3 text-center text-xs font-semibold text-emerald-700">${lap.hadir || 0} / ${lap.jumlah || 0}</td>
          <td class="py-3 px-3 text-right whitespace-nowrap">
            <div class="inline-flex items-center justify-end gap-1.5">
              <button type="button" onclick="generateLaporanPDF(${originalIdx})" title="Jana PDF" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary hover:bg-primaryLight text-white text-xs font-semibold shadow-xs transition-colors">
                <i class="ph-fill ph-file-pdf text-accent"></i> PDF
              </button>
              <button type="button" onclick="openEditLaporanModal(${originalIdx})" title="Edit Laporan" aria-label="Edit Laporan" class="inline-flex items-center justify-center p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm transition-colors">
                <i class="ph ph-pencil-simple"></i>
              </button>
              <button type="button" onclick="confirmDeleteLaporan('${lap.firebase_id}', '${safeLabel}')" title="Padam Laporan" aria-label="Padam Laporan" class="inline-flex items-center justify-center p-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-sm transition-colors">
                <i class="ph ph-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    renderPaginationControls('paginationLaporan', sorted.length, paginationState.laporan, 'goToLaporanPage');
  }

  function goToLaporanPage(page) {
    paginationState.laporan = page;
    renderLaporanTable();
  }

  function renderEditLaporanImagePreview() {
    const preview = document.getElementById('editLaporanImagePreview');
    if (!preview) return;
    if (!editLaporanImagesBase64 || editLaporanImagesBase64.length === 0) {
      preview.innerHTML = '<p class="col-span-3 text-[11px] text-slate-400">Tiada gambar dilampirkan.</p>';
      return;
    }
    preview.innerHTML = editLaporanImagesBase64.map((src, idx) => `
      <div class="relative rounded-xl overflow-hidden border border-slate-200 aspect-video bg-slate-100">
        <img src="${src}" class="w-full h-full object-cover" alt="Gambar ${idx + 1}">
      </div>
    `).join('');
  }

  function handleEditLaporanImages(e) {
    const files = Array.from(e.target.files || []).slice(0, 3);
    if ((e.target.files || []).length > 3) {
      showToast('Maksimum 3 keping gambar sahaja dipilih.', 'error');
    }
    editLaporanImagesBase64 = [];
    const preview = document.getElementById('editLaporanImagePreview');
    if (preview) preview.innerHTML = '';

    files.forEach((file, idx) => {
      compressImageFile(file, 800, 0.75, function(base64) {
        editLaporanImagesBase64.push(base64);
        renderEditLaporanImagePreview();
      });
    });
  }

  function clearEditLaporanImages() {
    editLaporanImagesBase64 = [];
    const inp = document.getElementById('edit_laporan_img_input');
    if (inp) inp.value = '';
    renderEditLaporanImagePreview();
  }

  function openEditLaporanModal(index) {
    const lap = globalLaporanList[index];
    if (!lap) {
      showToast('Rekod laporan tidak ditemui.', 'error');
      return;
    }

    document.getElementById('edit_laporan_id').value = lap.firebase_id || '';
    document.getElementById('editLaporanMeta').textContent = `${lap.unit} • Perjumpaan Ke-${lap.perjumpaan} (${lap.kategori})`;
    document.getElementById('edit_laporan_tarikh').value = lap.tarikh || '';
    document.getElementById('edit_laporan_masa').value = lap.masa || '';
    document.getElementById('edit_laporan_guru').value = lap.guru_bertugas || '';
    document.getElementById('edit_laporan_tajuk').value = lap.tajuk || '';
    document.getElementById('edit_laporan_aktiviti').value = lap.aktiviti || '';
    document.getElementById('edit_laporan_rumusan').value = lap.rumusan || '';

    const inp = document.getElementById('edit_laporan_img_input');
    if (inp) inp.value = '';
    editLaporanImagesBase64 = Array.isArray(lap.gambar) ? [...lap.gambar].slice(0, 3) : [];
    renderEditLaporanImagePreview();

    const modal = document.getElementById('editLaporanModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeEditLaporanModal() {
    const modal = document.getElementById('editLaporanModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  function submitEditLaporan(e) {
    e.preventDefault();
    const docId = document.getElementById('edit_laporan_id').value;
    const payload = {
      tarikh: document.getElementById('edit_laporan_tarikh').value,
      masa: document.getElementById('edit_laporan_masa').value.trim(),
      guru_bertugas: document.getElementById('edit_laporan_guru').value.trim(),
      tajuk: document.getElementById('edit_laporan_tajuk').value.trim(),
      aktiviti: document.getElementById('edit_laporan_aktiviti').value.trim(),
      rumusan: document.getElementById('edit_laporan_rumusan').value.trim(),
      gambar: editLaporanImagesBase64
    };

    showLoading('Mengemaskini laporan perjumpaan...');
    google.script.run
      .withSuccessHandler(function(res) {
        hideLoading();
        if (res && res.status === 'success') {
          closeEditLaporanModal();
          showToast(res.message);
          loadLaporanData();
        } else {
          showToast((res && res.message) || 'Gagal mengemaskini laporan.', 'error');
        }
      })
      .withFailureHandler(function(err) {
        hideLoading();
        showToast('Ralat: ' + err.message, 'error');
      })
      .updateLaporan(docId, payload);
  }

  function confirmDeleteLaporan(docId, label) {
    openConfirmDeleteModal(
      'Padam Laporan Perjumpaan',
      `Adakah anda pasti mahu memadam laporan "${label}"? Tindakan ini tidak boleh dikembalikan.`,
      function() {
        showLoading('Memadam laporan...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              checkLaporanStatus();
              loadLaporanData();
            } else {
              showToast((res && res.message) || 'Gagal memadam laporan.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteLaporan(docId);
      }
    );
  }

  function generateLaporanPDF(index) {
    const lap = globalLaporanList[index];
    if (!lap) {
      showToast('Data laporan tidak ditemui.', 'error');
      return;
    }

    const logoBlock = appSettings.logo_base64
      ? `<img src="${appSettings.logo_base64}" style="height:56px;width:56px;object-fit:contain;margin-right:12px;">`
      : '';

    const imgs = Array.isArray(lap.gambar) ? lap.gambar : [];
    let imagesHtml = '';
    if (imgs.length > 0) {
      imagesHtml = `
        <div style="margin-top:14px;page-break-inside:avoid;">
          <h4 style="background:#0f2557;color:#ffffff;padding:6px 12px;font-size:12px;font-weight:bold;border-radius:4px;margin-bottom:8px;">LAMPIRAN BERGAMBAR AKTIVITI</h4>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
            ${imgs.map(src => `<div style="border:1px solid #cbd5e1;border-radius:6px;overflow:hidden;height:130px;"><img src="${src}" style="width:100%;height:100%;object-fit:cover;"></div>`).join('')}
          </div>
        </div>
      `;
    }

    const lapHadir = parseInt(lap.hadir || 0, 10);
    const lapTidakHadir = parseInt(lap.tidak_hadir || 0, 10);
    const lapJumlah = parseInt(lap.jumlah || 0, 10);
    const lapPeratus = lap.peratus !== undefined ? lap.peratus : (lapJumlah > 0 ? Math.round((lapHadir / lapJumlah) * 100) : 0);

    const htmlContent = `
      <div style="font-family:Inter,Arial,sans-serif;color:#1e293b;padding:2px 16px 12px 16px;margin:0;line-height:1.45;">
        <!-- Kepala Surat -->
        <div style="display:flex;align-items:center;border-bottom:3px solid #0f2557;padding-bottom:8px;margin-top:0;margin-bottom:12px;">
          ${logoBlock}
          <div>
            <div style="font-size:16px;font-weight:800;color:#0f2557;text-transform:uppercase;">${escapeHtml(appSettings.nama_sekolah)}</div>
            <div style="font-size:13px;font-weight:700;color:#b49020;">LAPORAN AKTIVITI PERJUMPAAN MINGGUAN KOKURIKULUM</div>
          </div>
        </div>

        <!-- Maklumat Asas -->
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <tr>
            <td style="border:1px solid #cbd5e1;padding:6px 10px;background:#f8fafc;font-weight:bold;width:22%;">Kategori</td>
            <td style="border:1px solid #cbd5e1;padding:6px 10px;width:28%;">${escapeHtml(lap.kategori)}</td>
            <td style="border:1px solid #cbd5e1;padding:6px 10px;background:#f8fafc;font-weight:bold;width:22%;">Perjumpaan Ke-</td>
            <td style="border:1px solid #cbd5e1;padding:6px 10px;width:28%;font-weight:bold;color:#0f2557;">${escapeHtml(lap.perjumpaan)}</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1;padding:6px 10px;background:#f8fafc;font-weight:bold;">Unit Kokurikulum</td>
            <td style="border:1px solid #cbd5e1;padding:6px 10px;font-weight:bold;">${escapeHtml(lap.unit)}</td>
            <td style="border:1px solid #cbd5e1;padding:6px 10px;background:#f8fafc;font-weight:bold;">Tarikh / Masa</td>
            <td style="border:1px solid #cbd5e1;padding:6px 10px;">${escapeHtml(formatTarikhMY(lap.tarikh))} (${escapeHtml(lap.masa || '-')})</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1;padding:6px 10px;background:#f8fafc;font-weight:bold;">Guru Bertugas</td>
            <td colspan="3" style="border:1px solid #cbd5e1;padding:6px 10px;">${escapeHtml(lap.guru_bertugas)}</td>
          </tr>
        </table>

        <!-- Ringkasan Kehadiran -->
        <div style="margin-top:14px;">
          <h4 style="background:#0f2557;color:#ffffff;padding:6px 12px;font-size:12px;font-weight:bold;border-radius:4px;margin-bottom:8px;">REKOD KEHADIRAN MURID</h4>
          <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:center;">
            <tr style="background:#f1f5f9;font-weight:bold;">
              <td style="border:1px solid #cbd5e1;padding:6px;">Hadir</td>
              <td style="border:1px solid #cbd5e1;padding:6px;">Tidak Hadir</td>
              <td style="border:1px solid #cbd5e1;padding:6px;">Jumlah Ahli</td>
              <td style="border:1px solid #cbd5e1;padding:6px;">Peratus (%)</td>
            </tr>
            <tr>
              <td style="border:1px solid #cbd5e1;padding:7px;font-weight:bold;color:#15803d;">${lapHadir}</td>
              <td style="border:1px solid #cbd5e1;padding:7px;font-weight:bold;color:#b91c1c;">${lapTidakHadir}</td>
              <td style="border:1px solid #cbd5e1;padding:7px;font-weight:bold;color:#0f2557;">${lapJumlah}</td>
              <td style="border:1px solid #cbd5e1;padding:7px;font-weight:bold;color:#1d4ed8;">${lapPeratus}%</td>
            </tr>
          </table>
        </div>

        <!-- Butiran Aktiviti -->
        <div style="margin-top:14px;">
          <h4 style="background:#0f2557;color:#ffffff;padding:6px 12px;font-size:12px;font-weight:bold;border-radius:4px;margin-bottom:8px;">BUTIRAN &amp; RINGKASAN AKTIVITI</h4>
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:10px 12px;font-size:12px;">
            <div style="font-weight:bold;color:#0f2557;margin-bottom:4px;">Tajuk: ${escapeHtml(lap.tajuk)}</div>
            <div style="white-space:pre-line;">${escapeHtml(lap.aktiviti)}</div>
          </div>
        </div>

        <!-- Rumusan -->
        <div style="margin-top:14px;">
          <h4 style="background:#0f2557;color:#ffffff;padding:6px 12px;font-size:12px;font-weight:bold;border-radius:4px;margin-bottom:8px;">RUMUSAN</h4>
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:10px 12px;font-size:12px;white-space:pre-line;">
            ${escapeHtml(lap.rumusan || '-')}
          </div>
        </div>

        ${imagesHtml}

        <!-- Ruangan Tandatangan -->
        <div style="margin-top:30px;display:flex;justify-content:space-between;font-size:12px;page-break-inside:avoid;">
          <div style="width:45%;">
            <p>Disediakan oleh,</p>
            <div style="height:45px;border-bottom:1px solid #334155;margin-bottom:6px;"></div>
            <p style="font-weight:bold;">( Guru Penasihat ${escapeHtml(lap.unit)} )</p>
          </div>
          <div style="width:45%;">
            <p>Disahkan oleh,</p>
            <div style="height:45px;border-bottom:1px solid #334155;margin-bottom:6px;"></div>
            <p style="font-weight:bold;">( GPK Kokurikulum / Pentadbir )</p>
          </div>
        </div>
      </div>
    `;

    const fileName = `Laporan_${(lap.unit || 'Unit').replace(/\s+/g, '_')}_P${lap.perjumpaan || '1'}.pdf`;
    const opt = {
      margin: [1.0, 8, 0.5, 8],
      filename: fileName,
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, scrollY: 0, scrollX: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    if (typeof openPdfPreviewModal === 'function') {
      openPdfPreviewModal(`Pratonton Laporan: ${lap.unit} (P${lap.perjumpaan})`, htmlContent, opt);
    } else {
      showLoading('Menjana fail PDF rasmi...');
      const container = document.getElementById('pdfRenderContainer');
      container.innerHTML = htmlContent;
      container.classList.remove('hidden');
      html2pdf().set(opt).from(container).save().then(function() {
        container.classList.add('hidden');
        container.innerHTML = '';
        hideLoading();
        showToast('Fail PDF berjaya dijana!');
      }).catch(function(err) {
        container.classList.add('hidden');
        hideLoading();
        showToast('Gagal menjana PDF: ' + err, 'error');
      });
    }
  }