# Requirements Document

## Introduction

Expense & Budget Equalizer adalah aplikasi web berbasis browser yang membantu pengguna mencatat pengeluaran harian, menetapkan anggaran per kategori, dan melihat keseimbangan antara anggaran dan realisasi pengeluaran. Aplikasi ini berjalan sepenuhnya di sisi klien menggunakan HTML, CSS, dan Vanilla JavaScript, tanpa server backend. Data disimpan secara persisten di browser menggunakan Local Storage API. Tampilan menggunakan tema pink soft/pastel yang bersih dan nyaman digunakan.

---

## Glossary

- **App**: Aplikasi web "Expense & Budget Equalizer" yang berjalan di browser.
- **User**: Pengguna akhir yang mengakses App melalui browser.
- **Budget**: Jumlah anggaran maksimum yang ditetapkan User untuk suatu kategori pengeluaran dalam satu periode.
- **Expense**: Catatan pengeluaran tunggal yang terdiri dari nama item, jumlah nominal, kategori, dan tanggal.
- **Category**: Kelompok pengelompokan pengeluaran, misalnya Makanan, Transportasi, Hiburan.
- **Balance**: Selisih antara Budget dan total Expense dalam satu kategori (Budget - Total Expense).
- **Local_Storage**: Browser Local Storage API yang digunakan untuk menyimpan semua data App secara client-side.
- **Dashboard**: Halaman utama App yang menampilkan ringkasan anggaran dan pengeluaran.
- **Expense_Form**: Form input yang digunakan User untuk menambah atau mengedit Expense.
- **Budget_Form**: Form input yang digunakan User untuk menetapkan atau mengedit Budget per Category.
- **Expense_List**: Daftar semua Expense yang telah dicatat.
- **Budget_Summary**: Tampilan ringkasan per Category yang menampilkan Budget, total Expense, dan Balance.
- **Storage_Manager**: Modul JavaScript yang mengelola operasi baca/tulis ke Local_Storage.
- **UI_Renderer**: Modul JavaScript yang bertanggung jawab merender ulang tampilan setelah perubahan data.

---

## Requirements

### Requirement 1: Manajemen Anggaran (Budget)

**User Story:** As a User, I want to set a budget for each spending category, so that I can plan and control my total expenditure per category.

#### Acceptance Criteria

1. THE App SHALL menyediakan Budget_Form yang memungkinkan User memasukkan nama Category (maksimal 50 karakter) dan jumlah Budget (antara 0.01 hingga 999,999,999.99).
2. WHEN User menyimpan Budget melalui Budget_Form, THE Storage_Manager SHALL menyimpan data Budget ke Local_Storage dan THE App SHALL menampilkan konfirmasi keberhasilan penyimpanan.
3. WHEN User menyimpan Budget untuk Category yang sudah ada, THE App SHALL memperbarui nilai Budget Category tersebut di Local_Storage.
4. THE App SHALL menampilkan daftar semua Category beserta nilai Budget yang telah ditetapkan, diurutkan berdasarkan urutan penambahan (insertion order).
5. WHEN User menghapus sebuah Category, THE App SHALL menghapus Budget dan semua Expense yang terkait dengan Category tersebut dari Local_Storage.
6. IF User mengosongkan nama Category atau memasukkan nama Category yang melebihi 50 karakter, THEN THE App SHALL menampilkan pesan kesalahan yang deskriptif pada field nama Category dan mencegah penyimpanan data.
7. IF User mengosongkan jumlah Budget, memasukkan nilai bukan angka, nilai nol, nilai negatif, atau nilai melebihi 999,999,999.99, THEN THE App SHALL menampilkan pesan kesalahan yang deskriptif pada field jumlah Budget dan mencegah penyimpanan data.
8. IF operasi tulis ke Local_Storage gagal saat menyimpan Budget, THEN THE App SHALL menampilkan pesan kesalahan yang menginformasikan kegagalan penyimpanan dan data Budget yang dimasukkan SHALL tetap tersedia di Budget_Form.

---

### Requirement 2: Pencatatan Pengeluaran (Expense)

**User Story:** As a User, I want to record my daily expenses with a category, amount, and date, so that I can track where my money is being spent.

#### Acceptance Criteria

1. THE App SHALL menyediakan Expense_Form yang memungkinkan User memasukkan nama item (maksimal 100 karakter), jumlah nominal (antara 1 hingga 999,999,999), Category, dan tanggal pengeluaran.
2. WHEN User menyimpan Expense melalui Expense_Form, THE Storage_Manager SHALL menyimpan data Expense ke Local_Storage dalam waktu kurang dari 500ms.
3. THE Expense_Form SHALL menyediakan dropdown Category yang diisi dari daftar Category yang sudah dibuat oleh User, diurutkan secara alfabetikal berdasarkan nama Category.
4. WHEN User menyimpan Expense, THE UI_Renderer SHALL memperbarui tampilan Expense_List dan Budget_Summary tanpa memuat ulang halaman dalam waktu kurang dari 500ms.
5. WHEN User mengedit sebuah Expense, THE App SHALL mengisi Expense_Form dengan semua data Expense yang dipilih (nama item, jumlah nominal, Category, dan tanggal) dan menyimpan seluruh perubahan ke Local_Storage setelah User mengkonfirmasi.
6. WHEN User menghapus sebuah Expense, THE App SHALL menampilkan dialog konfirmasi terlebih dahulu, dan setelah dikonfirmasi, THE App SHALL menghapus Expense tersebut dari Local_Storage dan memperbarui tampilan.
7. IF User mengosongkan nama item, memasukkan nama item melebihi 100 karakter, memasukkan jumlah nominal yang nol, negatif, bukan angka, atau melebihi 999,999,999, atau tidak memilih Category, THEN THE App SHALL menampilkan pesan kesalahan yang deskriptif pada field yang bermasalah dan mencegah penyimpanan data.
8. IF User mencoba menambah Expense tetapi belum ada Category yang tersedia, THEN THE App SHALL menampilkan pesan yang menginstruksikan User untuk membuat Category terlebih dahulu dan menonaktifkan tombol simpan pada Expense_Form.
9. IF operasi tulis ke Local_Storage gagal saat menyimpan Expense, THEN THE App SHALL menampilkan pesan kesalahan yang menginformasikan kegagalan penyimpanan dan data Expense yang dimasukkan SHALL tetap tersedia di Expense_Form.

---

### Requirement 3: Ringkasan Keseimbangan Anggaran (Budget Summary)

**User Story:** As a User, I want to see a summary of my budget versus actual spending per category, so that I know which categories are over or under budget.

#### Acceptance Criteria

1. THE Dashboard SHALL menampilkan Budget_Summary untuk setiap Category yang berisi: nama Category, nilai Budget, total Expense, dan nilai Balance.
2. THE App SHALL menghitung Balance sebagai selisih Budget dikurangi total Expense untuk setiap Category; Balance dapat bernilai positif, nol, atau negatif.
3. WHEN total Expense suatu Category melebihi Budget-nya, THE UI_Renderer SHALL menampilkan Balance dengan indikator visual merah atau warna berbeda yang membedakannya dari Balance positif atau nol.
4. WHEN total Expense suatu Category kurang dari atau sama dengan Budget-nya, THE UI_Renderer SHALL menampilkan Balance dengan indikator visual hijau atau warna yang menunjukkan status aman.
5. THE Dashboard SHALL menampilkan ringkasan keseluruhan yang berisi total Budget (jumlah seluruh Budget per Category), total Expense (jumlah seluruh Expense), dan total Balance (total Budget dikurangi total Expense).
6. WHEN tidak ada Category yang tersedia, THE Dashboard SHALL menampilkan pesan kosong yang mengundang User untuk mulai membuat Category, tanpa menampilkan baris ringkasan.
7. THE Dashboard SHALL memuat dan merender seluruh data Budget_Summary dalam waktu kurang dari 3 detik sejak halaman dimuat.
8. IF data Budget atau Expense gagal dimuat dari Local_Storage, THEN THE App SHALL menampilkan pesan kesalahan yang menginformasikan kegagalan pemuatan data dan merender Dashboard ke kondisi kosong tanpa melempar exception yang tidak tertangani.

---

### Requirement 4: Persistensi Data (Data Persistence)

**User Story:** As a User, I want my budget and expense data to be saved automatically, so that I do not lose my records when I close or refresh the browser.

#### Acceptance Criteria

1. WHEN User menyimpan, mengedit, atau menghapus Budget atau Expense, THE Storage_Manager SHALL menulis perubahan ke Local_Storage dalam waktu kurang dari 500ms sejak operasi dilakukan.
2. WHEN App dimuat di browser, THE Storage_Manager SHALL membaca semua data Budget dan Expense dari Local_Storage dan THE UI_Renderer SHALL merender tampilan sesuai data yang dimuat dalam waktu kurang dari 1000ms sejak App mulai dimuat.
3. THE Storage_Manager SHALL menyimpan data dalam format JSON yang valid di Local_Storage, sehingga data dapat di-parse ulang menggunakan JSON.parse() tanpa melempar exception.
4. FOR ALL data Budget dan Expense yang disimpan ke Local_Storage, membaca ulang data tersebut lalu menyimpannya kembali SHALL menghasilkan data yang setara dengan mempertahankan semua field dan nilai numerik secara identik (round-trip property).
5. IF Local_Storage tidak tersedia atau operasi tulis gagal, THEN THE App SHALL menampilkan pesan kesalahan yang menginformasikan User bahwa data tidak dapat disimpan, dan data yang belum tersimpan SHALL tetap dapat diakses pada sesi browser aktif.
6. IF data di Local_Storage rusak atau tidak dapat di-parse sebagai JSON yang valid, THEN THE Storage_Manager SHALL mengabaikan data yang rusak, merender App ke kondisi kosong, dan menampilkan pesan yang menginformasikan User bahwa data sebelumnya tidak dapat dimuat.

---

### Requirement 5: Antarmuka dan Tampilan Visual

**User Story:** As a User, I want a clean and visually pleasant interface with a soft pink theme, so that using the app feels comfortable and intuitive.

#### Acceptance Criteria

1. THE App SHALL menggunakan palet warna berbasis pink soft/pastel sebagai tema utama untuk latar belakang, kartu, dan elemen UI, tanpa menggunakan warna yang mencolok atau saturasi tinggi.
2. THE App SHALL menampilkan tipografi yang memenuhi rasio kontras minimum WCAG AA sebesar 4.5:1 antara warna teks dan latar belakang untuk semua teks konten utama.
3. THE App SHALL merender tampilan yang responsif pada lebar layar desktop (≥1024px) maupun mobile (≥320px) tanpa konten yang terpotong (overflow) atau tumpang tindih yang tidak diinginkan.
4. WHEN User berinteraksi dengan tombol atau elemen interaktif, THE App SHALL memberikan umpan balik visual (misalnya perubahan warna, efek hover, atau perubahan kursor) dalam waktu kurang dari 100ms sejak interaksi terjadi.
5. THE App SHALL menggunakan layout yang memisahkan area Budget_Form/Budget_Summary dan Expense_Form/Expense_List secara visual sehingga kedua area tidak tumpang tindih dan dapat dibedakan tanpa ambiguitas.
6. THE App SHALL dapat berjalan sebagai standalone web page yang dibuka langsung dari file sistem (protokol `file://`) tanpa memerlukan server, dengan seluruh fungsionalitas inti tetap berjalan normal.

---

### Requirement 6: Manajemen Data (Reset)

**User Story:** As a User, I want to be able to reset all my data, so that I can start fresh without needing to manually delete each record.

#### Acceptance Criteria

1. THE App SHALL menyediakan tombol "Reset All Data" yang terlihat dan dapat diakses dari antarmuka utama aplikasi.
2. WHEN User memilih "Reset All Data", THE App SHALL menampilkan dialog konfirmasi yang berisi peringatan bahwa seluruh data Budget dan Expense akan dihapus secara permanen sebelum melanjutkan proses penghapusan.
3. WHEN User mengkonfirmasi reset, THE Storage_Manager SHALL menghapus semua data Budget dan Expense dari Local_Storage sehingga tidak ada entri Budget atau Expense yang tersisa.
4. WHEN User mengkonfirmasi reset dan penghapusan berhasil, THE UI_Renderer SHALL merender ulang tampilan ke kondisi kosong dengan nol entri dan nilai ringkasan keseluruhan sebesar nol.
5. IF User membatalkan aksi reset, THEN THE App SHALL menutup dialog konfirmasi dan seluruh data Budget dan Expense sebelumnya SHALL tetap terlihat dan tidak berubah.
6. IF operasi penghapusan ke Local_Storage gagal saat reset, THEN THE App SHALL menampilkan pesan kesalahan yang menginformasikan kegagalan reset dan seluruh data yang ada SHALL tetap tersimpan dan tidak berubah di Local_Storage.

---

## Technical Constraints

- **TC-1**: THE App SHALL dibangun menggunakan HTML untuk struktur, CSS untuk styling, dan Vanilla JavaScript tanpa framework atau library eksternal.
- **TC-2**: THE Storage_Manager SHALL menggunakan Browser Local Storage API sebagai satu-satunya mekanisme penyimpanan data, tanpa komunikasi ke server backend.
- **TC-3**: THE App SHALL dapat dijalankan pada modern browsers terkini termasuk Chrome, Firefox, Edge, dan Safari, serta dapat digunakan sebagai standalone web app atau browser extension.

## Non-Functional Requirements

- **NFR-1**: THE App SHALL menyediakan antarmuka yang bersih dan minimal tanpa setup yang kompleks, sehingga User baru dapat langsung menggunakan App tanpa konfigurasi awal.
- **NFR-2**: WHEN User melakukan interaksi yang memperbarui data, THE UI_Renderer SHALL memperbarui tampilan dalam waktu kurang dari 200ms.
- **NFR-3**: THE App SHALL menerapkan hierarki visual yang jelas dengan tipografi yang mudah dibaca menggunakan tema pink soft/pastel sebagai identitas visual utama.
