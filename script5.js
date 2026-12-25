
  // ==================== MODUL: DATA MURID ====================
  function loadMuridData() {
    google.script.run
      .withSuccessHandler(function(res) {
        if (res && res.status === 'success') {
          globalMuridList = res.data || [];
          const welcomeEl = document.getElementById('statWelcomeMurid');
          if (welcomeEl) welcomeEl.textContent = globalMuridList.length;
          populateTahunAndKelasFilters();
          renderMuridTable();
        }
      })
      .withFailureHandler(function(err) {
        const tbody = document.getElementById('tableMuridBody');
        if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-red-500">Ralat memuatkan data murid: ${escapeHtml(err.message)}</td></tr>`;
      })
      .getMuridList();
  }

  function populateTahunAndKelasFilters() {
    const tahunSet = [...new Set(globalMuridList.map(m => m.tahun).filter(Boolean))].sort();
    const kelasSet = [...new Set(globalMuridList.map(m => m.kelas).filter(Boolean))].sort();

    const tahunOpts = '<option value="">Semua Tahun</option>' + tahunSet.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
    const attTahunOpts = '<option value="">Pilih Tahun...</option>' + tahunSet.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
    const kelasOpts = '<option value="">Semua Kelas</option>' + kelasSet.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('');

    const attTahunEl = document.getElementById('att_tahun');
    if (attTahunEl) attTahunEl.innerHTML = attTahunOpts;

    ['filterMuridTahun', 'filterStatTahun'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = tahunOpts;
    });

    const fKelas = document.getElementById('filterMuridKelas');
    if (fKelas) fKelas.innerHTML = kelasOpts;

    renderPajskMuridChecklist();
  }

  function submitFormMurid(e) {
    e.preventDefault();
    const payload = {
      nama: document.getElementById('nama_murid').value.trim(),
      jantina: document.getElementById('jantina_murid').value,
      tahun: document.getElementById('tahun_murid').value,
      kelas: document.getElementById('kelas_murid').value.trim(),
      unit_beruniform: document.getElementById('ub_murid').value,
      kelab_persatuan: document.getElementById('kp_murid').value,
      sukan_permainan: document.getElementById('sp_murid').value
    };

    showLoading('Menyimpan rekod murid...');
    google.script.run
      .withSuccessHandler(function(res) {
        hideLoading();
        if (res && res.status === 'success') {
          showToast(res.message);
          document.getElementById('formMurid').reset();
          loadMuridData();
        } else {
          showToast((res && res.message) || 'Gagal menyimpan murid.', 'error');
        }
      })
      .withFailureHandler(function(err) {
        hideLoading();
        showToast('Ralat: ' + err.message, 'error');
      })
      .addMurid(payload);
  }

  function updateFilterMuridUnit() {
    const katEl = document.getElementById('filterMuridKategori');
    const sel = document.getElementById('filterMuridUnit');
    if (!katEl || !sel) return;
    const kat = katEl.value;
    const filtered = kat ? globalUnitList.filter(u => u.kategori === kat) : globalUnitList;
    const names = [...new Set(filtered.map(u => u.nama_unit))].sort();
    sel.innerHTML = '<option value="">Semua Unit</option>' + names.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
    paginationState.murid = 1;
    renderMuridTable();
  }

  function resetMuridPageAndRender() {
    paginationState.murid = 1;
    renderMuridTable();
  }

  function goToMuridPage(page) {
    paginationState.murid = page;
    renderMuridTable();
  }

  function renderMuridTable() {
    const tbody = document.getElementById('tableMuridBody');
    if (!tbody) return;
    const kat = document.getElementById('filterMuridKategori').value;
    const unit = document.getElementById('filterMuridUnit').value;
    const jantina = document.getElementById('filterMuridJantina').value;
    const tahun = document.getElementById('filterMuridTahun').value;
    const kelas = document.getElementById('filterMuridKelas').value;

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

    document.getElementById('muridCountBadge').textContent = `${filtered.length} Murid`;

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-slate-400">Tiada rekod murid ditemui.</td></tr>';
      renderPaginationControls('paginationMurid', 0, 1, 'goToMuridPage');
      return;
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / ROWS_PER_PAGE));
    if (paginationState.murid > totalPages) paginationState.murid = totalPages;
    const startIndex = (paginationState.murid - 1) * ROWS_PER_PAGE;
    const pageItems = filtered.slice(startIndex, startIndex + ROWS_PER_PAGE);

    tbody.innerHTML = pageItems.map((m, idx) => {
      const j = normalizeJantina(m.jantina);
      const jBadge = j === 'Lelaki'
        ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200"><i class="ph-fill ph-gender-male"></i> Lelaki</span>'
        : j === 'Perempuan'
          ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-pink-50 text-pink-700 border border-pink-200"><i class="ph-fill ph-gender-female"></i> Perempuan</span>'
          : '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500">Belum ditetapkan</span>';

      const safeName = escapeHtml(m.nama).replace(/'/g, "\\'");
      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td class="py-3 px-3 text-slate-500">${startIndex + idx + 1}</td>
          <td class="py-3 px-3">
            <div class="font-semibold text-primary">${escapeHtml(m.nama)}</div>
            <div class="mt-1">${jBadge}</div>
          </td>
          <td class="py-3 px-3 text-xs">
            <div class="font-semibold text-slate-700">${escapeHtml(m.tahun)}</div>
            <div class="text-slate-500">${escapeHtml(m.kelas)}</div>
          </td>
          <td class="py-3 px-3">
            <div class="flex flex-wrap gap-1">
              ${m.unit_beruniform ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 text-indigo-700">${escapeHtml(m.unit_beruniform)}</span>` : ''}
              ${m.kelab_persatuan ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700">${escapeHtml(m.kelab_persatuan)}</span>` : ''}
              ${m.sukan_permainan ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700">${escapeHtml(m.sukan_permainan)}</span>` : ''}
            </div>
          </td>
          <td class="py-3 px-3 text-right">
            <div class="inline-flex items-center justify-end gap-1.5">
              <button type="button" onclick="openEditMuridModal('${m.firebase_id}')" title="Edit Murid" aria-label="Edit Murid" class="inline-flex items-center justify-center p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm transition-colors">
                <i class="ph ph-pencil-simple"></i>
              </button>
              <button type="button" onclick="confirmDeleteMurid('${m.firebase_id}', '${safeName}')" title="Padam Murid" aria-label="Padam Murid" class="inline-flex items-center justify-center p-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-sm transition-colors">
                <i class="ph ph-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    renderPaginationControls('paginationMurid', filtered.length, paginationState.murid, 'goToMuridPage');
  }

  function ensureSelectOption(selectEl, value) {
    if (!selectEl || !value) return;
    const exists = Array.from(selectEl.options).some(opt => opt.value === value);
    if (!exists) {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = value;
      selectEl.appendChild(opt);
    }
  }

  function openEditMuridModal(docId) {
    const murid = globalMuridList.find(m => m.firebase_id === docId);
    if (!murid) {
      showToast('Rekod murid tidak ditemui.', 'error');
      return;
    }

    document.getElementById('edit_murid_id').value = murid.firebase_id;
    document.getElementById('edit_nama_murid').value = murid.nama || '';
    document.getElementById('edit_jantina_murid').value = normalizeJantina(murid.jantina) || 'Lelaki';

    const selTahun = document.getElementById('edit_tahun_murid');
    ensureSelectOption(selTahun, murid.tahun);
    selTahun.value = murid.tahun || 'Tahun 4';

    document.getElementById('edit_kelas_murid').value = murid.kelas || '';

    const selUb = document.getElementById('edit_ub_murid');
    const selKp = document.getElementById('edit_kp_murid');
    const selSp = document.getElementById('edit_sp_murid');

    ensureSelectOption(selUb, murid.unit_beruniform);
    ensureSelectOption(selKp, murid.kelab_persatuan);
    ensureSelectOption(selSp, murid.sukan_permainan);

    selUb.value = murid.unit_beruniform || '';
    selKp.value = murid.kelab_persatuan || '';
    selSp.value = murid.sukan_permainan || '';

    const modal = document.getElementById('editMuridModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeEditMuridModal() {
    const modal = document.getElementById('editMuridModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function submitEditMurid(e) {
    e.preventDefault();
    const docId = document.getElementById('edit_murid_id').value;
    const payload = {
      nama: document.getElementById('edit_nama_murid').value.trim(),
      jantina: document.getElementById('edit_jantina_murid').value,
      tahun: document.getElementById('edit_tahun_murid').value,
      kelas: document.getElementById('edit_kelas_murid').value.trim(),
      unit_beruniform: document.getElementById('edit_ub_murid').value,
      kelab_persatuan: document.getElementById('edit_kp_murid').value,
      sukan_permainan: document.getElementById('edit_sp_murid').value
    };

    showLoading('Mengemaskini rekod murid...');
    google.script.run
      .withSuccessHandler(function(res) {
        hideLoading();
        if (res && res.status === 'success') {
          closeEditMuridModal();
          showToast(res.message);
          loadMuridData();
        } else {
          showToast((res && res.message) || 'Gagal mengemaskini murid.', 'error');
        }
      })
      .withFailureHandler(function(err) {
        hideLoading();
        showToast('Ralat: ' + err.message, 'error');
      })
      .updateMurid(docId, payload);
  }

  function confirmDeleteMurid(docId, muridName) {
    openConfirmDeleteModal(
      'Padam Rekod Murid',
      `Adakah anda pasti mahu memadam rekod murid "${muridName}"?`,
      function() {
        showLoading('Memadam rekod murid...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              loadMuridData();
            } else {
              showToast((res && res.message) || 'Gagal memadam murid.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteMurid(docId);
      }
    );
  }

  function downloadMuridCsvTemplate() {
    const csvContent = "Nama,Jantina,Tahun,Kelas,Unit Beruniform,Kelab Persatuan,Sukan Permainan\nAhmad bin Ali,Lelaki,Tahun 4,Amanah,Pengakap,Kelab STEM,Bola Sepak\nSiti binti Abu,Perempuan,Tahun 5,Bestari,Puteri Islam,Persatuan Bahasa Melayu,Bola Jaring";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Templat_Murid_Kokurikulum.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function parseCsvLines(text) {
    const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
    return lines.map(line => {
      const result = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
          result.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      result.push(cur.trim());
      return result;
    });
  }

  function processCSVUpload() {
    const input = document.getElementById('csvFileInput');
    if (!input || !input.files || input.files.length === 0) {
      showToast('Sila pilih fail CSV murid terlebih dahulu.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = function(evt) {
      const rows = parseCsvLines(evt.target.result);
      if (rows.length < 2) {
        showToast('Fail CSV kosong atau tiada baris data.', 'error');
        return;
      }

      const bulkData = [];
      for (let i = 1; i < rows.length; i++) {
        const cols = rows[i];
        if (!cols[0]) continue;
        bulkData.push({
          nama: cols[0] || '',
          jantina: normalizeJantina(cols[1]) || 'Lelaki',
          tahun: cols[2] || 'Tahun 4',
          kelas: cols[3] || '',
          unit_beruniform: cols[4] || '',
          kelab_persatuan: cols[5] || '',
          sukan_permainan: cols[6] || ''
        });
      }

      if (bulkData.length === 0) {
        showToast('Tiada rekod sah ditemui dalam fail CSV.', 'error');
        return;
      }

      showLoading(`Memuat naik ${bulkData.length} rekod murid...`);
      google.script.run
        .withSuccessHandler(function(res) {
          hideLoading();
          if (res && res.status === 'success') {
            showToast(res.message);
            input.value = '';
            loadMuridData();
          } else {
            showToast((res && res.message) || 'Gagal memuat naik CSV.', 'error');
          }
        })
        .withFailureHandler(function(err) {
          hideLoading();
          showToast('Ralat: ' + err.message, 'error');
        })
        .addMuridBulk(bulkData);
    };
    reader.readAsText(input.files[0]);
  }

  // ==================== MODUL: DATA GURU ====================
  function loadGuruData() {
    google.script.run
      .withSuccessHandler(function(res) {
        if (res && res.status === 'success') {
          globalGuruList = res.data || [];
          const welcomeEl = document.getElementById('statWelcomeGuru');
          if (welcomeEl) welcomeEl.textContent = globalGuruList.length;
          renderGuruTable();
        }
      })
      .withFailureHandler(function(err) {
        const tbody = document.getElementById('tableGuruBody');
        if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-red-500">Ralat memuatkan data guru: ${escapeHtml(err.message)}</td></tr>`;
      })
      .getGuruList();
  }

  function submitFormGuru(e) {
    e.preventDefault();
    const payload = {
      nama: document.getElementById('nama_guru').value.trim(),
      unit_beruniform: document.getElementById('ub_guru').value,
      kelab_persatuan: document.getElementById('kp_guru').value,
      sukan_permainan: document.getElementById('sp_guru').value
    };

    showLoading('Menyimpan rekod guru...');
    google.script.run
      .withSuccessHandler(function(res) {
        hideLoading();
        if (res && res.status === 'success') {
          showToast(res.message);
          document.getElementById('formGuru').reset();
          loadGuruData();
        } else {
          showToast((res && res.message) || 'Gagal menyimpan guru.', 'error');
        }
      })
      .withFailureHandler(function(err) {
        hideLoading();
        showToast('Ralat: ' + err.message, 'error');
      })
      .addGuru(payload);
  }

  function renderGuruTable() {
    const tbody = document.getElementById('tableGuruBody');
    if (!tbody) return;
    document.getElementById('guruCountBadge').textContent = globalGuruList.length + ' Guru';

    if (globalGuruList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="py-8 text-center text-slate-400">Tiada rekod guru berdaftar.</td></tr>';
      renderPaginationControls('paginationGuru', 0, 1, 'goToGuruPage');
      return;
    }

    // Susun mengikut turutan abjad A-Z nama guru
    const sorted = [...globalGuruList].sort((a, b) =>
      (a.nama || '').localeCompare((b.nama || ''), 'ms', { sensitivity: 'base' })
    );

    const totalPages = Math.max(1, Math.ceil(sorted.length / ROWS_PER_PAGE));
    if (paginationState.guru > totalPages) paginationState.guru = totalPages;
    const startIndex = (paginationState.guru - 1) * ROWS_PER_PAGE;
    const pageItems = sorted.slice(startIndex, startIndex + ROWS_PER_PAGE);

    tbody.innerHTML = pageItems.map((g, idx) => {
      const safeName = escapeHtml(g.nama).replace(/'/g, "\\'");
      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td class="py-3 px-3 text-slate-500">${startIndex + idx + 1}</td>
          <td class="py-3 px-3 font-semibold text-primary">${escapeHtml(g.nama)}</td>
          <td class="py-3 px-3">
            <div class="flex flex-wrap gap-1">
              ${g.unit_beruniform ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 text-indigo-700">${escapeHtml(g.unit_beruniform)}</span>` : ''}
              ${g.kelab_persatuan ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700">${escapeHtml(g.kelab_persatuan)}</span>` : ''}
              ${g.sukan_permainan ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700">${escapeHtml(g.sukan_permainan)}</span>` : ''}
            </div>
          </td>
          <td class="py-3 px-3 text-right">
            <button type="button" onclick="confirmDeleteGuru('${g.firebase_id}', '${safeName}')" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold transition-colors">
              <i class="ph ph-trash"></i> Padam
            </button>
          </td>
        </tr>
      `;
    }).join('');

    renderPaginationControls('paginationGuru', sorted.length, paginationState.guru, 'goToGuruPage');
  }

  function goToGuruPage(page) {
    paginationState.guru = page;
    renderGuruTable();
  }

  function confirmDeleteGuru(docId, guruName) {
    openConfirmDeleteModal(
      'Padam Rekod Guru',
      `Adakah anda pasti mahu memadam rekod guru "${guruName}"?`,
      function() {
        showLoading('Memadam rekod guru...');
        google.script.run
          .withSuccessHandler(function(res) {
            hideLoading();
            if (res && res.status === 'success') {
              showToast(res.message);
              loadGuruData();
            } else {
              showToast((res && res.message) || 'Gagal memadam guru.', 'error');
            }
          })
          .withFailureHandler(function(err) {
            hideLoading();
            showToast('Ralat: ' + err.message, 'error');
          })
          .deleteGuru(docId);
      }
    );
  }

  function processCSVGuruUpload() {
    const input = document.getElementById('csvGuruInput');
    if (!input || !input.files || input.files.length === 0) {
      showToast('Sila pilih fail CSV guru terlebih dahulu.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = function(evt) {
      const rows = parseCsvLines(evt.target.result);
      if (rows.length < 2) {
        showToast('Fail CSV guru kosong atau tiada data.', 'error');
        return;
      }

      const bulkData = [];
      for (let i = 1; i < rows.length; i++) {
        const cols = rows[i];
        if (!cols[0]) continue;
        bulkData.push({
          nama: cols[0] || '',
          unit_beruniform: cols[1] || '',
          kelab_persatuan: cols[2] || '',
          sukan_permainan: cols[3] || ''
        });
      }

      if (bulkData.length === 0) {
        showToast('Tiada rekod guru sah dalam fail CSV.', 'error');
        return;
      }

      showLoading(`Memuat naik ${bulkData.length} rekod guru...`);
      google.script.run
        .withSuccessHandler(function(res) {
          hideLoading();
          if (res && res.status === 'success') {
            showToast(res.message);
            input.value = '';
            loadGuruData();
          } else {
            showToast((res && res.message) || 'Gagal memuat naik CSV guru.', 'error');
          }
        })
        .withFailureHandler(function(err) {
          hideLoading();
          showToast('Ralat: ' + err.message, 'error');
        })
        .addGuruBulk(bulkData);
    };
    reader.readAsText(input.files[0]);
  }