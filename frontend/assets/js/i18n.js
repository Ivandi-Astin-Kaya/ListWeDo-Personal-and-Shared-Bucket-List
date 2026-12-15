var LANG = 'id';
var I18N = {
  id: {tagline:'Setiap daftar punya cerita untuk dijalani.',welcome:'Masuk atau daftar',signin_title:'Masuk',create_account:'Buat akun',back_to_login:'Kembali ke Masuk',username_ph:'Username',password_ph:'Kata sandi (min. 8 karakter)',confirm_password_ph:'Konfirmasi kata sandi',login:'Masuk',register:'Daftar',logout:'Keluar',
    title_ph:'Apa targetmu?',steps_ph:'Langkah kecil, satu per baris',year_ph:'Tahun target',add:'Tambah target',all:'Semua',empty:'Belum ada target di sini.',complete:'Tandai Selesai',done_title:'Target Selesai',
    status_all:'Semua',status_active:'Berjalan',status_done:'Selesai',done_badge:'Selesai',
    view_memory:'Lihat Catatan & Foto',edit_memory:'Edit Catatan & Foto',no_note:'Belum ada catatan yang dipelajari.',close:'Tutup',
    learn_ph:'Apa yang kamu pelajari dari target ini?',learned:'Hal yang dipelajari',photo:'Foto kenangan (opsional)',remove_photo:'Hapus foto',save:'Simpan',cancel:'Batal',
    theme_dark:'Gelap',theme_light:'Terang',auth_hint:'Username: 3–20 huruf, angka, atau garis bawah (_). Kata sandi minimal 8 karakter.',
    ok_register:'Akun berhasil dibuat. Selamat datang!',ok_login:'Berhasil masuk.',ok_logout:'Kamu telah keluar.',ok_added:'Target baru ditambahkan.',ok_completed:'Target ditandai selesai.',ok_saved:'Perubahan tersimpan.',ok_deleted:'Target dihapus.',ok_board_deleted:'Board dihapus.',
    delete:'Hapus',delete_board:'Hapus board',confirm_delete:'Yakin ingin menghapus item ini?',
    cat_travel:'Perjalanan',cat_career:'Karier',cat_health:'Kesehatan',cat_learning:'Belajar',cat_life:'Hidup',cat_other:'Lainnya',
    err_invalid:'Data tidak valid (username 3–20 huruf/angka/_, sandi min. 8).',err_username_taken:'Username sudah dipakai.',err_bad_credentials:'Username atau sandi salah.',err_password_mismatch:'Kata sandi dan konfirmasi kata sandi tidak cocok.',err_bad_photo:'Foto tidak valid (JPG/PNG/WebP, maks 5 MB).',err_steps_incomplete:'Selesaikan semua langkah kecil terlebih dahulu sebelum menandai target selesai.',err_generic:'Terjadi kesalahan, coba lagi.'},
  en: {tagline:'Every List Has a Story to Live.',welcome:'Sign in or register',signin_title:'Sign in',create_account:'Create account',back_to_login:'Back to Sign in',username_ph:'Username',password_ph:'Password (min. 8 chars)',confirm_password_ph:'Confirm password',login:'Log in',register:'Sign up',logout:'Log out',
    title_ph:"What's your goal?",steps_ph:'Micro-steps, one per line',year_ph:'Target year',add:'Add goal',all:'All',empty:'No goals here yet.',complete:'Mark as Done',done_title:'Goal Completed',
    status_all:'All',status_active:'Active',status_done:'Completed',done_badge:'Completed',
    view_memory:'View Note & Photo',edit_memory:'Edit Note & Photo',no_note:'No reflection note yet.',close:'Close',
    learn_ph:'What did you learn from this goal?',learned:'What I learned',photo:'Memory photo (optional)',remove_photo:'Remove photo',save:'Save',cancel:'Cancel',
    theme_dark:'Dark',theme_light:'Light',auth_hint:'Username: 3–20 letters, digits, or underscore (_). Password min. 8 chars.',
    ok_register:'Account created. Welcome!',ok_login:'Signed in successfully.',ok_logout:'You have signed out.',ok_added:'New goal added.',ok_completed:'Goal marked as completed.',ok_saved:'Changes saved.',ok_deleted:'Goal deleted.',ok_board_deleted:'Board deleted.',
    delete:'Delete',delete_board:'Delete board',confirm_delete:'Are you sure you want to delete this?',
    cat_travel:'Travel',cat_career:'Career',cat_health:'Health',cat_learning:'Learning',cat_life:'Life',cat_other:'Other',
    err_invalid:'Invalid input (username 3–20 letters/digits/_, password min. 8).',err_username_taken:'Username is already taken.',err_bad_credentials:'Wrong username or password.',err_password_mismatch:'Password and confirm password do not match.',err_bad_photo:'Invalid photo (JPG/PNG/WebP, max 5 MB).',err_steps_incomplete:'Complete all micro-steps first before marking this goal as done.',err_generic:'Something went wrong, please try again.'}
};
function t(k){ return (I18N[LANG] && I18N[LANG][k]) || k; }
function setLanguage(l){
  LANG = l === 'en' ? 'en' : 'id';
  try { localStorage.setItem('lwd_lang', LANG); } catch (e) {}
  document.documentElement.lang = LANG;
  [].forEach.call(document.querySelectorAll('[data-i18n]'), function (n) { n.textContent = t(n.getAttribute('data-i18n')); });
  [].forEach.call(document.querySelectorAll('[data-ph]'), function (n) { n.placeholder = t(n.getAttribute('data-ph')); });
  [].forEach.call(document.querySelectorAll('[data-i18n-msg]'), function (n) {
    var k = n.getAttribute('data-i18n-msg');
    n.textContent = k ? t(k) : '';
  });
  [].forEach.call(document.querySelectorAll('[data-lang-opt]'), function (n) {
    var active = n.getAttribute('data-lang-opt') === LANG;
    n.classList.toggle('on', active);
    n.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.dispatchEvent(new Event('langchange'));
}
Object.assign(I18N.id, {mode_personal:'Personal',mode_coop:'Bersama',notif:'Notifikasi',no_notif:'Belum ada notifikasi.',inv_title:'Undangan',no_inv:'Belum ada undangan.',accept:'Terima',reject:'Tolak',cancel_inv:'Batalkan',
  st_pending:'menunggu',st_accepted:'diterima',st_rejected:'ditolak',st_canceled:'dibatalkan',board_name_ph:'Nama bucket list bersama',create_board:'Buat board',no_boards:'Belum ada board bersama.',members:'Anggota',
  search_ph:'Cari username',search:'Cari',invite:'Undang',add_item_ph:'Target baru untuk board ini',learn_save:'Simpan',log_title:'Jejak aktivitas',
  err_conflict:'Item baru saja diubah anggota lain. Data dimuat ulang, silakan ulangi perubahanmu.',err_already_member:'Sudah menjadi anggota.',err_already_invited:'Undangan masih menunggu.',err_not_found:'Tidak ditemukan.',err_invalid_state:'Undangan sudah tidak berlaku.',err_forbidden:'Akses ditolak.',
  n_invite_sent:'{u} mengundangmu ke "{b}".',n_invite_accepted:'{u} menerima undangan ke "{b}".',n_invite_rejected:'{u} menolak undangan ke "{b}".',n_invite_canceled:'{u} membatalkan undangan ke "{b}".',n_item_done:'{u} menyelesaikan "{t}".',
  log_board_created:'{u} membuat board: {d}',log_item_added:'{u} menambah target: {d}',log_item_done:'{u} menyelesaikan: {d}',log_item_undone:'{u} membuka kembali: {d}',log_item_deleted:'{u} menghapus: {d}',log_step_updated:'{u} mengubah langkah di: {d}',log_title_updated:'{u} mengganti judul menjadi: {d}',log_learn_saved:'{u} mengisi What You Learn: {d}',log_invite_sent:'{u} mengundang {d}',log_member_joined:'{u} bergabung'});
Object.assign(I18N.en, {mode_personal:'Personal',mode_coop:'Shared',notif:'Notifications',no_notif:'No notifications yet.',inv_title:'Invitations',no_inv:'No invitations yet.',accept:'Accept',reject:'Reject',cancel_inv:'Cancel',
  st_pending:'pending',st_accepted:'accepted',st_rejected:'rejected',st_canceled:'canceled',board_name_ph:'Shared bucket list name',create_board:'Create board',no_boards:'No shared boards yet.',members:'Members',
  search_ph:'Search username',search:'Search',invite:'Invite',add_item_ph:'New goal for this board',learn_save:'Save',log_title:'Activity log',
  err_conflict:'Someone else just changed this item. Data was reloaded, please redo your change.',err_already_member:'Already a member.',err_already_invited:'An invitation is still pending.',err_not_found:'Not found.',err_invalid_state:'This invitation is no longer valid.',err_forbidden:'Access denied.',
  n_invite_sent:'{u} invited you to "{b}".',n_invite_accepted:'{u} accepted your invite to "{b}".',n_invite_rejected:'{u} declined your invite to "{b}".',n_invite_canceled:'{u} canceled the invite to "{b}".',n_item_done:'{u} completed "{t}".',
  log_board_created:'{u} created the board: {d}',log_item_added:'{u} added a goal: {d}',log_item_done:'{u} completed: {d}',log_item_undone:'{u} reopened: {d}',log_item_deleted:'{u} deleted: {d}',log_step_updated:'{u} updated a step in: {d}',log_title_updated:'{u} renamed a goal to: {d}',log_learn_saved:'{u} filled What You Learn: {d}',log_invite_sent:'{u} invited {d}',log_member_joined:'{u} joined'});
