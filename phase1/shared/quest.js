// Legend of Navagraha — Quest Bab 1 (Tahap 3): logika murni bersama
// client (solo) + server (otoritatif) + tes. Tanpa DOM/Colyseus.
// Di browser: window.NavQuest. Di Node: require().
//
// Rantai Bab 1:
//   belum-mulai --(terima tugas dari Surya)--> tugas-surya
//   tugas-surya --(menang battle field 3x)--> lapor-surya
//   lapor-surya --(lapor ke Surya: +EXP/+emas SEKALI)--> temui-chandra
//   temui-chandra --(bicara Chandra)--> pilih-guru
//   pilih-guru --(pilih 1 dari 9 Graha: Berkah)--> selesai
//
// Semua transisi dijaga tahap saat ini: aksi di tahap yang salah ditolak
// (tidak bisa lompat tahap, tidak bisa double-claim reward, tidak bisa
// ganti guru sesudah memilih). Server menjalankan applyAction yang sama
// atas state tersimpan; solo menjalankan atas state localStorage.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NavQuest = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const WINS_NEEDED = 3;
  const REPORT_REWARD = Object.freeze({ exp: 100, gold: 150 });
  const STAGES = Object.freeze([
    'belum-mulai', 'tugas-surya', 'lapor-surya',
    'temui-chandra', 'pilih-guru', 'selesai',
  ]);

  // Sembilan Graha: identitas visual (ikon+warna) + Berkah awal.
  // stat = field unit battle-engine (atk/def/hp/apGain) karakter utama.
  const GRAHA = Object.freeze([
    { id: 'surya', name: 'Surya', title: 'Graha Matahari', icon: '☀', color: '#ffd76a', gender: 'male',
      lore: 'Aku Surya, cahaya yang membuka hari. Orang Luar sepertimu tidak terikat ramalan — jalanmu kau pilih sendiri, dan pilihan itu yang membuatmu berbahaya bagi tatanan lama.',
      blessing: { stat: 'atk', amount: 6, label: 'Berkah Surya', desc: 'ATK karakter utama +6' } },
    { id: 'chandra', name: 'Chandra', title: 'Graha Bulan', icon: '☾', color: '#cfe3ff', gender: 'female',
      lore: 'Aku Chandra. Pasang surut air dan hati manusia mengikuti tarikanku. Tenang bukan berarti lemah, Orang Luar — bulan menggerakkan samudra tanpa suara.',
      blessing: { stat: 'hp', amount: 60, label: 'Berkah Chandra', desc: 'HP karakter utama +60' } },
    { id: 'mangala', name: 'Mangala', title: 'Graha Mars', icon: '♂', color: '#ff7a5c', gender: 'male',
      lore: 'Mangala. Perang, keberanian, dan darah yang mendidih — itu wilayahku. Kalau kau berguru padaku, jangan harap diajari mundur.',
      blessing: { stat: 'atk', amount: 10, label: 'Berkah Mangala', desc: 'ATK karakter utama +10' } },
    { id: 'budha', name: 'Budha', title: 'Graha Merkurius', icon: '☿', color: '#7fe0c3', gender: 'male',
      lore: 'Budha, utusan dan pedagang kata. Informasi adalah mata uang tertua, Orang Luar. Siapa cepat membaca keadaan, dialah yang pulang membawa untung.',
      blessing: { stat: 'apGain', amount: 4, label: 'Berkah Budha', desc: 'AP gain karakter utama +4' } },
    { id: 'brihaspati', name: 'Brihaspati', title: 'Graha Jupiter', icon: '♃', color: '#ffca7a', gender: 'male',
      lore: 'Aku Brihaspati, guru para dewa. Ilmu yang benar membuat party kecil menahan badai. Duduklah, Orang Luar, dan dengarkan sebelum bertindak.',
      blessing: { stat: 'def', amount: 8, label: 'Berkah Brihaspati', desc: 'DEF karakter utama +8' } },
    { id: 'shukra', name: 'Shukra', title: 'Graha Venus', icon: '♀', color: '#ffb3d9', gender: 'female',
      lore: 'Shukra. Keindahan, cinta, dan seni memenangkan hati sebelum pedang terhunus. Kota yang hidup adalah kota yang mau berdagang dan merayakan.',
      blessing: { stat: 'hp', amount: 40, label: 'Berkah Shukra', desc: 'HP karakter utama +40' } },
    { id: 'shani', name: 'Shani', title: 'Graha Saturnus', icon: '♄', color: '#9aa7ff', gender: 'male',
      lore: 'Shani. Aku tidak menghukum — aku menagih. Setiap perbuatan kembali pada pelakunya, lambat tapi pasti. Bertahanlah, dan waktu berpihak padamu.',
      blessing: { stat: 'def', amount: 12, label: 'Berkah Shani', desc: 'DEF karakter utama +12' } },
    { id: 'rahu', name: 'Rahu', title: 'Graha Gerhana', icon: '☊', color: '#c39aff', gender: 'male',
      lore: 'Rahu, kepala tanpa badan yang menelan matahari. Ambisi adalah laparku, Orang Luar. Berguru padaku berarti berani menginginkan lebih dari jatahmu.',
      blessing: { stat: 'atk', amount: 8, label: 'Berkah Rahu', desc: 'ATK karakter utama +8' } },
    { id: 'ketu', name: 'Ketu', title: 'Graha Ekor Gerhana', icon: '☋', color: '#a8e6a1', gender: 'female',
      lore: 'Ketu, ekor tanpa kepala. Aku melepaskan yang dunia genggam erat. Yang tidak terikat apa-apa, tidak bisa diancam apa-apa.',
      blessing: { stat: 'apGain', amount: 6, label: 'Berkah Ketu', desc: 'AP gain karakter utama +6' } },
  ]);
  const grahaById = new Map(GRAHA.map((g) => [g.id, g]));
  const getGraha = (id) => (typeof id === 'string' ? grahaById.get(id) || null : null);

  const defaultQuest = () => ({ stage: 'belum-mulai', wins: 0, guru: null });

  // State dari penyimpanan apa pun -> state sah. Kombinasi mustahil
  // (selesai tanpa guru, guru sebelum pilih-guru, wins di luar rentang)
  // dibetulkan ke kombinasi terdekat yang sah, tidak pernah dipercaya
  // mentah-mentah dari client/berkas rusak.
  function sanitizeQuest(input) {
    const q = defaultQuest();
    if (!input || typeof input !== 'object') return q;
    if (STAGES.includes(input.stage)) q.stage = input.stage;
    if (Number.isInteger(input.wins)) q.wins = Math.max(0, Math.min(WINS_NEEDED, input.wins));
    const guru = getGraha(input.guru);
    if (q.stage === 'selesai') {
      if (!guru) { q.stage = 'pilih-guru'; q.wins = WINS_NEEDED; }
      else { q.guru = guru.id; q.wins = WINS_NEEDED; }
    } else if (q.stage === 'pilih-guru' || q.stage === 'temui-chandra') {
      q.wins = WINS_NEEDED;
    } else if (q.stage === 'lapor-surya') {
      q.wins = WINS_NEEDED;
    } else if (q.stage === 'tugas-surya' && q.wins >= WINS_NEEDED) {
      q.stage = 'lapor-surya';
    } else if (q.stage === 'belum-mulai') {
      q.wins = 0;
    }
    return q;
  }

  // Tujuan tampil di panel quest.
  function objective(q0) {
    const q = sanitizeQuest(q0);
    switch (q.stage) {
      case 'belum-mulai':
        return { title: 'Bab 1 — Orang Luar', text: 'Bicara dengan Surya di plaza Kota Awal.', progress: null };
      case 'tugas-surya':
        return { title: 'Bab 1 — Ujian Padang Rumput', text: 'Menangkan battle di Padang Rumput (timur kota).', progress: q.wins + '/' + WINS_NEEDED + ' kemenangan' };
      case 'lapor-surya':
        return { title: 'Bab 1 — Ujian Padang Rumput', text: 'Kembali dan lapor kepada Surya di Kota Awal.', progress: WINS_NEEDED + '/' + WINS_NEEDED + ' kemenangan' };
      case 'temui-chandra':
        return { title: 'Bab 1 — Cahaya Bulan', text: 'Temui Chandra di sisi barat air mancur plaza.', progress: null };
      case 'pilih-guru':
        return { title: 'Bab 1 — Memilih Guru', text: 'Pilih satu dari sembilan Graha sebagai gurumu. Pilihan ini tetap.', progress: null };
      case 'selesai': {
        const g = getGraha(q.guru);
        return { title: 'Bab 1 — Selesai', text: 'Kau berguru pada ' + (g ? g.name : '?') + '. ' + (g ? g.blessing.desc + '.' : ''), progress: null };
      }
      default: return { title: 'Bab 1', text: '', progress: null };
    }
  }

  // Satu aksi quest. Mengembalikan { ok, quest, rewards?, event? } atau
  // { ok:false, error, quest } (quest tidak berubah pada penolakan).
  // action: {type:'accept'|'report'|'meet-chandra'|'choose-guru', graha?}
  // Panggilan hanya sah dari dialog NPC yang tepat — pemanggil (server/
  // solo) memastikan npcId cocok; di sini tahap yang dijaga.
  function applyAction(q0, action) {
    const q = sanitizeQuest(q0);
    const type = action && typeof action.type === 'string' ? action.type : '';
    const reject = (error) => ({ ok: false, error, quest: q });
    switch (type) {
      case 'accept':
        if (q.stage !== 'belum-mulai') return reject('wrong-stage');
        return { ok: true, quest: { stage: 'tugas-surya', wins: 0, guru: null }, event: 'quest-accepted' };
      case 'report':
        if (q.stage !== 'lapor-surya') return reject('wrong-stage');
        return {
          ok: true,
          quest: { stage: 'temui-chandra', wins: WINS_NEEDED, guru: null },
          rewards: { ...REPORT_REWARD }, event: 'quest-reported',
        };
      case 'meet-chandra':
        if (q.stage !== 'temui-chandra') return reject('wrong-stage');
        return { ok: true, quest: { stage: 'pilih-guru', wins: WINS_NEEDED, guru: null }, event: 'quest-chandra' };
      case 'choose-guru': {
        if (q.stage !== 'pilih-guru') return reject('wrong-stage');
        const g = getGraha(action.graha);
        if (!g) return reject('unknown-graha');
        return {
          ok: true,
          quest: { stage: 'selesai', wins: WINS_NEEDED, guru: g.id },
          event: 'quest-guru', guru: g.id, blessing: { ...g.blessing },
        };
      }
      default:
        return reject('unknown-action');
    }
  }

  // Kemenangan battle field dicatat hanya selama tugas Surya berjalan.
  // Menang sebelum menerima tugas / sesudah lapor tidak dihitung, dan
  // hitungan tidak pernah melewati kebutuhan (tidak bisa farming progres).
  function recordBattleWin(q0) {
    const q = sanitizeQuest(q0);
    if (q.stage !== 'tugas-surya') return { ok: false, error: 'wrong-stage', quest: q, counted: false };
    const wins = Math.min(WINS_NEEDED, q.wins + 1);
    const stage = wins >= WINS_NEEDED ? 'lapor-surya' : 'tugas-surya';
    return { ok: true, quest: { stage, wins, guru: null }, counted: true, event: stage === 'lapor-surya' ? 'quest-wins-done' : 'quest-win' };
  }

  // Dialog Graha menurut tahap quest. choices[].action = aksi quest yang
  // dijalankan bila dipilih, {type:'lore'} = tampilkan lore Graha ini,
  // null = tutup dialog. Server/solo memetakan indeks pilihan ke daftar
  // ini dari state quest MEREKA — client tidak mengirim aksi apa pun.
  function dialogFor(npcId, q0) {
    const g = getGraha(npcId);
    if (!g) return null;
    const q = sanitizeQuest(q0);
    const loreChoice = { label: 'Ceritakan tentang dirimu.', action: { type: 'lore' } };
    const bye = { label: 'Sampai jumpa, ' + g.name + '.', action: null };
    const guruChoice = {
      label: 'Aku memilihmu sebagai guruku. (' + g.blessing.desc + ')',
      action: { type: 'choose-guru', graha: g.id },
    };

    if (q.stage === 'selesai') {
      const guru = getGraha(q.guru);
      if (g.id === q.guru) {
        return {
          text: 'Muridku. ' + g.blessing.label + ' menyertaimu (' + g.blessing.desc + '). Bab berikutnya akan menguji apakah pilihanmu bijak — berlatihlah di Padang Rumput dan jaga party-mu.',
          choices: [loreChoice, bye],
        };
      }
      return {
        text: 'Kau telah memilih ' + (guru ? guru.name : 'gurumu') + ', Orang Luar. Hormati pilihan itu; sembilan jalan tidak bisa ditempuh sekaligus.',
        choices: [loreChoice, bye],
      };
    }

    if (g.id === 'surya') {
      if (q.stage === 'belum-mulai') {
        return {
          text: 'Selamat datang di Kota Awal, Orang Luar. Aku Surya, salah satu dari sembilan Graha. Sebelum kau memilih guru di akhir Bab 1, buktikan dulu party-mu: menangkan ' + WINS_NEEDED + ' battle di Padang Rumput sebelah timur kota. Sentuh koin monster untuk bertarung dalam formasi 3×3 — ingat, karakter utama gugur berarti party kalah.',
          choices: [
            { label: 'Baik, aku terima tugasnya.', action: { type: 'accept' } },
            loreChoice, bye,
          ],
        };
      }
      if (q.stage === 'tugas-surya') {
        return {
          text: 'Ujianmu belum selesai, Orang Luar: ' + q.wins + ' dari ' + WINS_NEEDED + ' kemenangan di Padang Rumput. Gerbang timur kota menunggumu.',
          choices: [loreChoice, bye],
        };
      }
      if (q.stage === 'lapor-surya') {
        return {
          text: 'Tiga kemenangan. Party-mu terbukti bisa menjaga satu sama lain. Terimalah hadiah Bab 1 ini: ' + REPORT_REWARD.exp + ' EXP dan ' + REPORT_REWARD.gold + ' emas. Sesudah ini, temui Chandra di sisi barat air mancur — ia yang membuka jalan memilih guru.',
          choices: [
            { label: 'Terima kasih, Surya. (Terima hadiah)', action: { type: 'report' } },
            loreChoice,
          ],
        };
      }
      // temui-chandra / pilih-guru
      return {
        text: q.stage === 'temui-chandra'
          ? 'Hadiahmu sudah kuberikan. Sekarang temui Chandra di sisi barat air mancur plaza.'
          : 'Chandra telah membukakan jalan. Temui Graha yang kau pilih sebagai guru — kami bersembilan menunggu di kota ini. Pikirkan baik-baik, pilihan guru itu tetap.',
        choices: [loreChoice, bye],
      };
    }

    if (g.id === 'chandra' && q.stage === 'temui-chandra') {
      return {
        text: 'Surya mengirimmu padaku. Ujian Padang Rumput sudah kau lewati, Orang Luar. Kini dengarkan: di akhir Bab 1 setiap Orang Luar berguru pada satu dari sembilan Graha dan menerima Berkahnya. Temui kami satu per satu di kota ini, dengarkan jalan masing-masing, lalu nyatakan pilihanmu pada Graha itu langsung. Pilihan guru tidak bisa diganti.',
        choices: [
          { label: 'Aku mengerti. Aku akan menemui kesembilan Graha.', action: { type: 'meet-chandra' } },
          loreChoice,
        ],
      };
    }

    if (q.stage === 'pilih-guru') {
      return {
        text: g.lore + ' Berkahku: ' + g.blessing.desc + '. Nyatakan pilihanmu bila jalan ini yang kau mau — sesudah itu tidak ada jalan kembali.',
        choices: [guruChoice, { label: 'Aku masih ingin menemui Graha lain dulu.', action: null }],
      };
    }

    // Tahap awal: Graha selain Surya/Chandra-quest hanya lore + petunjuk.
    const hint = q.stage === 'belum-mulai'
      ? ' Mulailah dari Surya di timur air mancur; ia yang memberi tugas Bab 1.'
      : q.stage === 'temui-chandra'
        ? ' Chandra menunggumu di sisi barat air mancur.'
        : ' Selesaikan dulu ujian dari Surya di Padang Rumput.';
    return { text: g.lore + hint, choices: [loreChoice, bye] };
  }

  // Payload quest aman untuk client (panel quest + Berkah tampil).
  function publicQuest(q0) {
    const q = sanitizeQuest(q0);
    const g = getGraha(q.guru);
    return {
      stage: q.stage, wins: q.wins, winsNeeded: WINS_NEEDED,
      guru: q.guru,
      guruName: g ? g.name : null,
      blessing: g ? { ...g.blessing } : null,
      objective: objective(q),
    };
  }

  return {
    WINS_NEEDED, REPORT_REWARD, STAGES, GRAHA,
    getGraha, defaultQuest, sanitizeQuest, objective,
    applyAction, recordBattleWin, dialogFor, publicQuest,
  };
});
