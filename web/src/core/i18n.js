import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import locale_ar from '../locales/ar.json' with { type: 'json' };
import locale_bn from '../locales/bn.json' with { type: 'json' };
import locale_de from '../locales/de.json' with { type: 'json' };
import locale_en from '../locales/en.json' with { type: 'json' };
import locale_es from '../locales/es.json' with { type: 'json' };
import locale_fil from '../locales/fil.json' with { type: 'json' };
import locale_fr from '../locales/fr.json' with { type: 'json' };
import locale_hi from '../locales/hi.json' with { type: 'json' };
import locale_id from '../locales/id.json' with { type: 'json' };
import locale_it from '../locales/it.json' with { type: 'json' };
import locale_ja from '../locales/ja.json' with { type: 'json' };
import locale_ko from '../locales/ko.json' with { type: 'json' };
import locale_ms from '../locales/ms.json' with { type: 'json' };
import locale_nl from '../locales/nl.json' with { type: 'json' };
import locale_pl from '../locales/pl.json' with { type: 'json' };
import locale_pt_BR from '../locales/pt-BR.json' with { type: 'json' };
import locale_ru from '../locales/ru.json' with { type: 'json' };
import locale_th from '../locales/th.json' with { type: 'json' };
import locale_tr from '../locales/tr.json' with { type: 'json' };
import locale_uk from '../locales/uk.json' with { type: 'json' };
import locale_vi from '../locales/vi.json' with { type: 'json' };
import locale_zh_CN from '../locales/zh-CN.json' with { type: 'json' };
import locale_zh_TW from '../locales/zh-TW.json' with { type: 'json' };

const dictionaries = {
  'ar': locale_ar,
  'bn': locale_bn,
  'de': locale_de,
  'en': locale_en,
  'es': locale_es,
  'fil': locale_fil,
  'fr': locale_fr,
  'hi': locale_hi,
  'id': locale_id,
  'it': locale_it,
  'ja': locale_ja,
  'ko': locale_ko,
  'ms': locale_ms,
  'nl': locale_nl,
  'pl': locale_pl,
  'pt-BR': locale_pt_BR,
  'ru': locale_ru,
  'th': locale_th,
  'tr': locale_tr,
  'uk': locale_uk,
  'vi': locale_vi,
  'zh-CN': locale_zh_CN,
  'zh-TW': locale_zh_TW,
};
// Core transfer and startup recovery copy is kept here as a supplemental pack so
// the first-run overlay and native bridge errors can use the same locale lookup.
const supplementalTranslations = {
  ar: {
    'Cross-device sharing':'مشاركة بين الأجهزة','SEND SAVES':'إرسال ملفات الحفظ','RECEIVE SAVES':'استلام ملفات الحفظ','ACCEPT TRANSFER':'قبول النقل','DECLINE':'رفض',
    'Game startup failed. Your save data has not been changed.':'تعذر بدء اللعبة. لم يتم تغيير بيانات الحفظ.','RELOAD GAME':'إعادة تحميل اللعبة','COPY DIAGNOSTICS':'نسخ معلومات التشخيص','Stage: {stage} | {message}':'المرحلة: {stage} | {message}','The sending device disconnected.':'انقطع اتصال جهاز الإرسال.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'تتجاوز حزمة الحفظ حد النقل البالغ 12 ميغابايت عبر Bluetooth. استخدم Wi‑Fi للحزم الأكبر.','The received Bluetooth package could not be read.':'تعذرت قراءة حزمة Bluetooth المستلمة.','Secure package checksums are unavailable in this browser.':'التحقق الآمن من الحزمة غير متاح في هذا المتصفح.'
  },
  bn: {
    'Cross-device sharing':'ডিভাইসের মধ্যে শেয়ারিং','SEND SAVES':'সেভ পাঠান','RECEIVE SAVES':'সেভ গ্রহণ করুন','ACCEPT TRANSFER':'ট্রান্সফার গ্রহণ করুন','DECLINE':'প্রত্যাখ্যান',
    'Game startup failed. Your save data has not been changed.':'গেম চালু করা যায়নি। আপনার সেভ ডেটা পরিবর্তন করা হয়নি।','RELOAD GAME':'গেম আবার লোড করুন','COPY DIAGNOSTICS':'ডায়াগনস্টিক কপি করুন','Stage: {stage} | {message}':'ধাপ: {stage} | {message}','The sending device disconnected.':'প্রেরণকারী ডিভাইসের সংযোগ বিচ্ছিন্ন হয়েছে।','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'ব্লুটুথ সেভ প্যাকেজ ১২ MB ট্রান্সফার সীমা ছাড়িয়েছে। বড় প্যাকেজের জন্য Wi‑Fi ব্যবহার করুন।','The received Bluetooth package could not be read.':'প্রাপ্ত ব্লুটুথ প্যাকেজটি পড়া যায়নি।','Secure package checksums are unavailable in this browser.':'এই ব্রাউজারে নিরাপদ প্যাকেজ যাচাই উপলভ্য নয়।'
  },
  de: {
    'Cross-device sharing':'Geräteübergreifendes Teilen','SEND SAVES':'SPIELSTÄNDE SENDEN','RECEIVE SAVES':'SPIELSTÄNDE EMPFANGEN','ACCEPT TRANSFER':'ÜBERTRAGUNG ANNEHMEN','DECLINE':'ABLEHNEN',
    'Game startup failed. Your save data has not been changed.':'Das Spiel konnte nicht gestartet werden. Deine Speicherdaten wurden nicht verändert.','RELOAD GAME':'SPIEL NEU LADEN','COPY DIAGNOSTICS':'DIAGNOSEDATEN KOPIEREN','Stage: {stage} | {message}':'Phase: {stage} | {message}','The sending device disconnected.':'Die Verbindung zum sendenden Gerät wurde getrennt.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Das Bluetooth-Speicherpaket überschreitet das Übertragungslimit von 12 MB. Verwende für größere Pakete WLAN.','The received Bluetooth package could not be read.':'Das empfangene Bluetooth-Paket konnte nicht gelesen werden.','Secure package checksums are unavailable in this browser.':'Sichere Paketprüfungen sind in diesem Browser nicht verfügbar.'
  },
  en: {
    'Cross-device sharing':'Cross-device sharing','SEND SAVES':'SEND SAVES','RECEIVE SAVES':'RECEIVE SAVES','ACCEPT TRANSFER':'ACCEPT TRANSFER','DECLINE':'DECLINE',
    'Game startup failed. Your save data has not been changed.':'Game startup failed. Your save data has not been changed.','RELOAD GAME':'RELOAD GAME','COPY DIAGNOSTICS':'COPY DIAGNOSTICS','Stage: {stage} | {message}':'Stage: {stage} | {message}','The sending device disconnected.':'The sending device disconnected.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.','The received Bluetooth package could not be read.':'The received Bluetooth package could not be read.','Secure package checksums are unavailable in this browser.':'Secure package checksums are unavailable in this browser.'
  },
  es: {
    'Cross-device sharing':'Compartir entre dispositivos','SEND SAVES':'ENVIAR PARTIDAS','RECEIVE SAVES':'RECIBIR PARTIDAS','ACCEPT TRANSFER':'ACEPTAR TRANSFERENCIA','DECLINE':'RECHAZAR',
    'Game startup failed. Your save data has not been changed.':'No se pudo iniciar el juego. Tus datos guardados no se han modificado.','RELOAD GAME':'RECARGAR JUEGO','COPY DIAGNOSTICS':'COPIAR DIAGNÓSTICO','Stage: {stage} | {message}':'Etapa: {stage} | {message}','The sending device disconnected.':'O dispositivo remetente foi desconectado.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'O pacote de salvamento Bluetooth excede o limite de transferência de 12 MB. Use Wi-Fi para pacotes maiores.','The received Bluetooth package could not be read.':'Não foi possível ler o pacote Bluetooth recebido.','Secure package checksums are unavailable in this browser.':'A verificação segura de pacotes não está disponível neste navegador.','The sending device disconnected.':'Se desconectó el dispositivo emisor.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'El paquete de guardado Bluetooth supera el límite de transferencia de 12 MB. Usa Wi-Fi para paquetes más grandes.','The received Bluetooth package could not be read.':'No se pudo leer el paquete Bluetooth recibido.','Secure package checksums are unavailable in this browser.':'Las comprobaciones seguras del paquete no están disponibles en este navegador.'
  },
  fil: {
    'Cross-device sharing':'Pagbabahagi sa pagitan ng mga device','SEND SAVES':'IPADALA ANG MGA SAVE','RECEIVE SAVES':'TUMANGGAP NG MGA SAVE','ACCEPT TRANSFER':'TANGGAPIN ANG PAGLIPAT','DECLINE':'TANGGIHAN',
    'Game startup failed. Your save data has not been changed.':'Hindi nasimulan ang laro. Hindi binago ang iyong save data.','RELOAD GAME':'I-RELOAD ANG LARO','COPY DIAGNOSTICS':'KOPYAHIN ANG DIAGNOSTICS','Stage: {stage} | {message}':'Yugto: {stage} | {message}','The sending device disconnected.':'Nadiskonekta ang nagpapadalang device.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Lumampas sa 12 MB na limitasyon ang Bluetooth save package. Gumamit ng Wi-Fi para sa mas malalaking package.','The received Bluetooth package could not be read.':'Hindi mabasa ang natanggap na Bluetooth package.','Secure package checksums are unavailable in this browser.':'Hindi available ang secure na pag-check ng package sa browser na ito.'
  },
  fr: {
    'Cross-device sharing':'Partage entre appareils','SEND SAVES':'ENVOYER LES SAUVEGARDES','RECEIVE SAVES':'RECEVOIR LES SAUVEGARDES','ACCEPT TRANSFER':'ACCEPTER LE TRANSFERT','DECLINE':'REFUSER',
    'Game startup failed. Your save data has not been changed.':'Le jeu n’a pas pu démarrer. Vos sauvegardes n’ont pas été modifiées.','RELOAD GAME':'RECHARGER LE JEU','COPY DIAGNOSTICS':'COPIER LES DIAGNOSTICS','Stage: {stage} | {message}':'Étape : {stage} | {message}','The sending device disconnected.':'L’appareil expéditeur s’est déconnecté.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Le paquet de sauvegarde Bluetooth dépasse la limite de transfert de 12 Mo. Utilisez le Wi-Fi pour les paquets plus volumineux.','The received Bluetooth package could not be read.':'Impossible de lire le paquet Bluetooth reçu.','Secure package checksums are unavailable in this browser.':'La vérification sécurisée des paquets n’est pas disponible dans ce navigateur.'
  },
  hi: {
    'Cross-device sharing':'डिवाइस के बीच साझा करें','SEND SAVES':'सेव भेजें','RECEIVE SAVES':'सेव प्राप्त करें','ACCEPT TRANSFER':'ट्रांसफ़र स्वीकार करें','DECLINE':'अस्वीकार करें',
    'Game startup failed. Your save data has not been changed.':'गेम शुरू नहीं हो सका। आपका सेव डेटा नहीं बदला गया है।','RELOAD GAME':'गेम फिर से लोड करें','COPY DIAGNOSTICS':'डायग्नोस्टिक्स कॉपी करें','Stage: {stage} | {message}':'चरण: {stage} | {message}','The sending device disconnected.':'भेजने वाले डिवाइस का कनेक्शन टूट गया।','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'ब्लूटूथ सेव पैकेज 12 MB की ट्रांसफ़र सीमा से बड़ा है। बड़े पैकेज के लिए Wi-Fi इस्तेमाल करें।','The received Bluetooth package could not be read.':'मिला हुआ ब्लूटूथ पैकेज पढ़ा नहीं जा सका।','Secure package checksums are unavailable in this browser.':'इस ब्राउज़र में सुरक्षित पैकेज जाँच उपलब्ध नहीं है।'
  },
  id: {
    'Cross-device sharing':'Berbagi antarperangkat','SEND SAVES':'KIRIM SIMPANAN','RECEIVE SAVES':'TERIMA SIMPANAN','ACCEPT TRANSFER':'TERIMA TRANSFER','DECLINE':'TOLAK',
    'Game startup failed. Your save data has not been changed.':'Game gagal dimulai. Data simpanan Anda tidak diubah.','RELOAD GAME':'MUAT ULANG GAME','COPY DIAGNOSTICS':'SALIN DIAGNOSTIK','Stage: {stage} | {message}':'Tahap: {stage} | {message}','The sending device disconnected.':'Perangkat pengirim terputus.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Paket simpanan Bluetooth melebihi batas transfer 12 MB. Gunakan Wi-Fi untuk paket yang lebih besar.','The received Bluetooth package could not be read.':'Paket Bluetooth yang diterima tidak dapat dibaca.','Secure package checksums are unavailable in this browser.':'Pemeriksaan checksum paket yang aman tidak tersedia di browser ini.'
  },
  it: {
    'Cross-device sharing':'Condivisione tra dispositivi','SEND SAVES':'INVIA SALVATAGGI','RECEIVE SAVES':'RICEVI SALVATAGGI','ACCEPT TRANSFER':'ACCETTA TRASFERIMENTO','DECLINE':'RIFIUTA',
    'Game startup failed. Your save data has not been changed.':'Avvio del gioco non riuscito. I dati di salvataggio non sono stati modificati.','RELOAD GAME':'RICARICA IL GIOCO','COPY DIAGNOSTICS':'COPIA DIAGNOSTICA','Stage: {stage} | {message}':'Fase: {stage} | {message}','The sending device disconnected.':'De verbinding met het verzendende apparaat is verbroken.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Het Bluetooth-opslagpakket overschrijdt de overdrachtslimiet van 12 MB. Gebruik wifi voor grotere pakketten.','The received Bluetooth package could not be read.':'Het ontvangen Bluetooth-pakket kon niet worden gelezen.','Secure package checksums are unavailable in this browser.':'Veilige pakketcontroles zijn niet beschikbaar in deze browser.','The sending device disconnected.':'Il dispositivo mittente si è disconnesso.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Il pacchetto di salvataggio Bluetooth supera il limite di trasferimento di 12 MB. Usa il Wi-Fi per pacchetti più grandi.','The received Bluetooth package could not be read.':'Impossibile leggere il pacchetto Bluetooth ricevuto.','Secure package checksums are unavailable in this browser.':'I controlli sicuri del pacchetto non sono disponibili in questo browser.'
  },
  ja: {
    'Cross-device sharing':'デバイス間共有','SEND SAVES':'セーブデータを送信','RECEIVE SAVES':'セーブデータを受信','ACCEPT TRANSFER':'転送を承認','DECLINE':'拒否',
    'Game startup failed. Your save data has not been changed.':'ゲームを起動できませんでした。セーブデータは変更されていません。','RELOAD GAME':'ゲームを再読み込み','COPY DIAGNOSTICS':'診断情報をコピー','Stage: {stage} | {message}':'段階：{stage} | {message}','The sending device disconnected.':'送信側のデバイスとの接続が切断されました。','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Bluetoothのセーブパッケージが転送上限の12 MBを超えています。大きなパッケージにはWi-Fiを使用してください。','The received Bluetooth package could not be read.':'受信したBluetoothパッケージを読み取れませんでした。','Secure package checksums are unavailable in this browser.':'このブラウザーでは安全なパッケージチェックサムを利用できません。'
  },
  ko: {
    'Cross-device sharing':'기기 간 공유','SEND SAVES':'저장 데이터 보내기','RECEIVE SAVES':'저장 데이터 받기','ACCEPT TRANSFER':'전송 수락','DECLINE':'거절',
    'Game startup failed. Your save data has not been changed.':'게임을 시작하지 못했습니다. 저장 데이터는 변경되지 않았습니다.','RELOAD GAME':'게임 다시 불러오기','COPY DIAGNOSTICS':'진단 정보 복사','Stage: {stage} | {message}':'단계: {stage} | {message}','The sending device disconnected.':'전송 기기의 연결이 끊어졌습니다.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'블루투스 저장 패키지가 12MB 전송 한도를 초과했습니다. 더 큰 패키지는 Wi-Fi를 사용하세요.','The received Bluetooth package could not be read.':'수신한 블루투스 패키지를 읽을 수 없습니다.','Secure package checksums are unavailable in this browser.':'이 브라우저에서는 안전한 패키지 체크섬을 사용할 수 없습니다.'
  },
  ms: {
    'Cross-device sharing':'Perkongsian antara peranti','SEND SAVES':'HANTAR SIMPANAN','RECEIVE SAVES':'TERIMA SIMPANAN','ACCEPT TRANSFER':'TERIMA PEMINDAHAN','DECLINE':'TOLAK',
    'Game startup failed. Your save data has not been changed.':'Permainan gagal dimulakan. Data simpanan anda tidak diubah.','RELOAD GAME':'MUAT SEMULA PERMAINAN','COPY DIAGNOSTICS':'SALIN DIAGNOSTIK','Stage: {stage} | {message}':'Peringkat: {stage} | {message}','The sending device disconnected.':'Peranti penghantar terputus sambungan.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Pakej simpanan Bluetooth melebihi had pemindahan 12 MB. Gunakan Wi-Fi untuk pakej yang lebih besar.','The received Bluetooth package could not be read.':'Pakej Bluetooth yang diterima tidak dapat dibaca.','Secure package checksums are unavailable in this browser.':'Semakan checksum pakej yang selamat tidak tersedia dalam pelayar ini.'
  },
  nl: {
    'Cross-device sharing':'Delen tussen apparaten','SEND SAVES':'OPSLAG VERZENDEN','RECEIVE SAVES':'OPSLAG ONTVANGEN','ACCEPT TRANSFER':'OVERDRACHT ACCEPTEREN','DECLINE':'WEIGEREN',
    'Game startup failed. Your save data has not been changed.':'De game kon niet worden gestart. Je opgeslagen gegevens zijn niet gewijzigd.','RELOAD GAME':'GAME OPNIEUW LADEN','COPY DIAGNOSTICS':'DIAGNOSTIEK KOPIËREN','Stage: {stage} | {message}':'Fase: {stage} | {message}'
  },
  pl: {
    'Cross-device sharing':'Udostępnianie między urządzeniami','SEND SAVES':'WYŚLIJ ZAPISY','RECEIVE SAVES':'ODBIERZ ZAPISY','ACCEPT TRANSFER':'AKCEPTUJ TRANSFER','DECLINE':'ODRZUĆ',
    'Game startup failed. Your save data has not been changed.':'Nie udało się uruchomić gry. Dane zapisu nie zostały zmienione.','RELOAD GAME':'URUCHOM GRĘ PONOWNIE','COPY DIAGNOSTICS':'KOPIUJ DIAGNOSTYKĘ','Stage: {stage} | {message}':'Etap: {stage} | {message}','The sending device disconnected.':'Urządzenie wysyłające zostało rozłączone.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Pakiet zapisu Bluetooth przekracza limit transferu 12 MB. W przypadku większych pakietów użyj Wi-Fi.','The received Bluetooth package could not be read.':'Nie można odczytać odebranego pakietu Bluetooth.','Secure package checksums are unavailable in this browser.':'Bezpieczne sumy kontrolne pakietów nie są dostępne w tej przeglądarce.'
  },
  'pt-BR': {
    'Cross-device sharing':'Compartilhamento entre dispositivos','SEND SAVES':'ENVIAR SALVAMENTOS','RECEIVE SAVES':'RECEBER SALVAMENTOS','ACCEPT TRANSFER':'ACEITAR TRANSFERÊNCIA','DECLINE':'RECUSAR',
    'Game startup failed. Your save data has not been changed.':'Não foi possível iniciar o jogo. Seus dados salvos não foram alterados.','RELOAD GAME':'RECARREGAR JOGO','COPY DIAGNOSTICS':'COPIAR DIAGNÓSTICOS','Stage: {stage} | {message}':'Etapa: {stage} | {message}'
  },
  ru: {
    'Cross-device sharing':'Обмен между устройствами','SEND SAVES':'ОТПРАВИТЬ СОХРАНЕНИЯ','RECEIVE SAVES':'ПОЛУЧИТЬ СОХРАНЕНИЯ','ACCEPT TRANSFER':'ПРИНЯТЬ ПЕРЕДАЧУ','DECLINE':'ОТКЛОНИТЬ',
    'Game startup failed. Your save data has not been changed.':'Не удалось запустить игру. Данные сохранения не изменены.','RELOAD GAME':'ПЕРЕЗАГРУЗИТЬ ИГРУ','COPY DIAGNOSTICS':'КОПИРОВАТЬ ДИАГНОСТИКУ','Stage: {stage} | {message}':'Этап: {stage} | {message}','The sending device disconnected.':'Соединение с отправляющим устройством прервано.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Размер пакета сохранения Bluetooth превышает лимит передачи 12 МБ. Для больших пакетов используйте Wi-Fi.','The received Bluetooth package could not be read.':'Не удалось прочитать полученный пакет Bluetooth.','Secure package checksums are unavailable in this browser.':'Безопасная проверка контрольных сумм пакета недоступна в этом браузере.'
  },
  th: {
    'Cross-device sharing':'แชร์ข้อมูลระหว่างอุปกรณ์','SEND SAVES':'ส่งข้อมูลเซฟ','RECEIVE SAVES':'รับข้อมูลเซฟ','ACCEPT TRANSFER':'ยอมรับการโอนย้าย','DECLINE':'ปฏิเสธ',
    'Game startup failed. Your save data has not been changed.':'เริ่มเกมไม่สำเร็จ ข้อมูลเซฟของคุณไม่ถูกเปลี่ยนแปลง','RELOAD GAME':'โหลดเกมใหม่','COPY DIAGNOSTICS':'คัดลอกข้อมูลวินิจฉัย','Stage: {stage} | {message}':'ขั้นตอน: {stage} | {message}','The sending device disconnected.':'อุปกรณ์ที่ส่งยกเลิกการเชื่อมต่อแล้ว','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'แพ็กเกจเซฟ Bluetooth มีขนาดเกินขีดจำกัดการโอน 12 MB โปรดใช้ Wi-Fi สำหรับแพ็กเกจขนาดใหญ่','The received Bluetooth package could not be read.':'ไม่สามารถอ่านแพ็กเกจ Bluetooth ที่ได้รับได้','Secure package checksums are unavailable in this browser.':'เบราว์เซอร์นี้ไม่รองรับการตรวจสอบ checksum ของแพ็กเกจอย่างปลอดภัย'
  },
  tr: {
    'Cross-device sharing':'Cihazlar arası paylaşım','SEND SAVES':'KAYITLARI GÖNDER','RECEIVE SAVES':'KAYITLARI AL','ACCEPT TRANSFER':'AKTARIMI KABUL ET','DECLINE':'REDDET',
    'Game startup failed. Your save data has not been changed.':'Oyun başlatılamadı. Kayıt verileriniz değiştirilmedi.','RELOAD GAME':'OYUNU YENİDEN YÜKLE','COPY DIAGNOSTICS':'TANI BİLGİLERİNİ KOPYALA','Stage: {stage} | {message}':'Aşama: {stage} | {message}','The sending device disconnected.':'Gönderen cihazın bağlantısı kesildi.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Bluetooth kayıt paketi 12 MB aktarım sınırını aşıyor. Daha büyük paketler için Wi-Fi kullanın.','The received Bluetooth package could not be read.':'Alınan Bluetooth paketi okunamadı.','Secure package checksums are unavailable in this browser.':'Bu tarayıcıda güvenli paket sağlama toplamı denetimleri kullanılamıyor.'
  },
  uk: {
    'Cross-device sharing':'Обмін між пристроями','SEND SAVES':'НАДІСЛАТИ ЗБЕРЕЖЕННЯ','RECEIVE SAVES':'ОТРИМАТИ ЗБЕРЕЖЕННЯ','ACCEPT TRANSFER':'ПРИЙНЯТИ ПЕРЕДАЧУ','DECLINE':'ВІДХИЛИТИ',
    'Game startup failed. Your save data has not been changed.':'Не вдалося запустити гру. Дані збереження не змінено.','RELOAD GAME':'ПЕРЕЗАВАНТАЖИТИ ГРУ','COPY DIAGNOSTICS':'КОПІЮВАТИ ДІАГНОСТИКУ','Stage: {stage} | {message}':'Етап: {stage} | {message}','The sending device disconnected.':'З’єднання з пристроєм-відправником втрачено.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Пакет збереження Bluetooth перевищує ліміт передавання 12 МБ. Для більших пакетів використовуйте Wi-Fi.','The received Bluetooth package could not be read.':'Не вдалося прочитати отриманий пакет Bluetooth.','Secure package checksums are unavailable in this browser.':'Безпечна перевірка контрольних сум пакета недоступна в цьому браузері.'
  },
  vi: {
    'Cross-device sharing':'Chia sẻ giữa các thiết bị','SEND SAVES':'GỬI BẢN LƯU','RECEIVE SAVES':'NHẬN BẢN LƯU','ACCEPT TRANSFER':'CHẤP NHẬN TRUYỀN TẢI','DECLINE':'TỪ CHỐI',
    'Game startup failed. Your save data has not been changed.':'Không thể khởi chạy trò chơi. Dữ liệu lưu của bạn không bị thay đổi.','RELOAD GAME':'TẢI LẠI TRÒ CHƠI','COPY DIAGNOSTICS':'SAO CHÉP CHẨN ĐOÁN','Stage: {stage} | {message}':'Giai đoạn: {stage} | {message}','The sending device disconnected.':'Thiết bị gửi đã ngắt kết nối.','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'Gói bản lưu Bluetooth vượt quá giới hạn truyền 12 MB. Hãy dùng Wi-Fi cho gói lớn hơn.','The received Bluetooth package could not be read.':'Không thể đọc gói Bluetooth đã nhận.','Secure package checksums are unavailable in this browser.':'Trình duyệt này không hỗ trợ kiểm tra checksum gói an toàn.'
  },
  'zh-CN': {
    'Cross-device sharing':'跨设备分享','SEND SAVES':'发送存档','RECEIVE SAVES':'接收存档','ACCEPT TRANSFER':'接受传输','DECLINE':'拒绝',
    'Game startup failed. Your save data has not been changed.':'游戏启动失败。你的存档数据未被更改。','RELOAD GAME':'重新加载游戏','COPY DIAGNOSTICS':'复制诊断信息','Stage: {stage} | {message}':'阶段：{stage} | {message}','The sending device disconnected.':'发送设备已断开连接。','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'蓝牙存档包超过 12 MB 的传输限制。较大的存档包请使用 Wi-Fi。','The received Bluetooth package could not be read.':'无法读取收到的蓝牙数据包。','Secure package checksums are unavailable in this browser.':'此浏览器不支持安全的数据包校验。'
  },
  'zh-TW': {
    'Cross-device sharing':'跨裝置分享','SEND SAVES':'傳送存檔','RECEIVE SAVES':'接收存檔','ACCEPT TRANSFER':'接受傳輸','DECLINE':'拒絕',
    'Game startup failed. Your save data has not been changed.':'遊戲啟動失敗。你的存檔資料未遭更改。','RELOAD GAME':'重新載入遊戲','COPY DIAGNOSTICS':'複製診斷資訊','Stage: {stage} | {message}':'階段：{stage} | {message}','The sending device disconnected.':'傳送裝置已中斷連線。','Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.':'藍牙存檔封包超過 12 MB 的傳輸限制。較大的封包請使用 Wi-Fi。','The received Bluetooth package could not be read.':'無法讀取收到的藍牙封包。','Secure package checksums are unavailable in this browser.':'此瀏覽器不支援安全的封包校驗。'
  }
};

const chromeResetTranslations = {"ar":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"إعادة ضبط كل شيء في Chrome؟ سيؤدي ذلك إلى حذف جميع بيانات Techy Clicker، بما فيها الحفظ والملف الشخصي والموسيقى والإعدادات وموارد اللعبة المخزنة مؤقتًا. لا يمكن التراجع. هل تريد المتابعة؟","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"دليل مسح بيانات Chrome\n\nAndroid: ⋮ ← الإعدادات ← إعدادات المواقع ← جميع المواقع ← {site} ← محو البيانات وإعادة الضبط.\n\nالكمبيوتر: الإعدادات ← الخصوصية والأمان ← إعدادات المواقع ← عرض الأذونات والبيانات المخزنة. ابحث عن {site} واحذف بياناته.\n\nبعد ذلك افتح Techy Clicker مجددًا لبدء حفظ محلي جديد."},"bn":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Chrome-এ সবকিছু রিসেট করবেন? এতে Techy Clicker-এর সব সেভ, প্রোফাইল, মিউজিক, সেটিংস ও ক্যাশ করা রিসোর্স মুছে যাবে। এটি ফেরানো যাবে না। চালিয়ে যাবেন?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Chrome সাইট ডেটা মুছুন\n\nAndroid: ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nকম্পিউটার: Settings → Privacy and security → Site settings → View permissions and data stored across sites খুলুন। {site} খুঁজে ডেটা মুছুন।\n\nতারপর Techy Clicker আবার খুলে নতুন স্থানীয় সেভ শুরু করুন।"},"de":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Alles in Chrome zurücksetzen? Dadurch werden alle Techy-Clicker-Daten gelöscht: Speicherstände, Profil, Musik, Einstellungen und zwischengespeicherte Ressourcen. Dies kann nicht rückgängig gemacht werden. Fortfahren?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Chrome-Websitedaten löschen\n\nAndroid: ⋮ → Einstellungen → Website-Einstellungen → Alle Websites → {site} → Daten löschen und zurücksetzen.\n\nComputer: Einstellungen → Datenschutz und Sicherheit → Website-Einstellungen → gespeicherte Berechtigungen und Daten ansehen. Suche {site} und lösche die Daten.\n\nÖffne Techy Clicker danach erneut, um mit einem neuen lokalen Spielstand zu starten."},"en":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save."},"es":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"¿Restablecer todo en Chrome? Se eliminarán todos los datos de Techy Clicker: partidas, perfil, música, ajustes y recursos en caché. No se puede deshacer. ¿Continuar?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Borrar datos del sitio en Chrome\n\nAndroid: ⋮ → Configuración → Configuración de sitios → Todos los sitios → {site} → Borrar y restablecer.\n\nOrdenador: Configuración → Privacidad y seguridad → Configuración de sitios → Ver permisos y datos almacenados. Busca {site} y elimina sus datos.\n\nVuelve a abrir Techy Clicker para empezar con una partida local nueva."},"fil":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"I-reset ang lahat sa Chrome? Buburahin nito ang lahat ng data ng Techy Clicker: mga save, profile, musika, settings, at naka-cache na resources. Hindi ito maibabalik. Magpatuloy?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Pagbura ng site data sa Chrome\n\nAndroid: ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nComputer: Settings → Privacy and security → Site settings → View permissions and data stored across sites. Hanapin ang {site} at burahin ang data.\n\nBuksan muli ang Techy Clicker para magsimula sa bagong lokal na save."},"fr":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Tout réinitialiser dans Chrome ? Cela supprimera toutes les données Techy Clicker : sauvegardes, profil, musique, paramètres et ressources en cache. Cette action est irréversible. Continuer ?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Effacer les données du site Chrome\n\nAndroid : ⋮ → Paramètres → Paramètres des sites → Tous les sites → {site} → Effacer et réinitialiser.\n\nOrdinateur : Paramètres → Confidentialité et sécurité → Paramètres des sites → Afficher les autorisations et données stockées. Recherchez {site} et supprimez ses données.\n\nRouvrez Techy Clicker pour commencer avec une nouvelle sauvegarde locale."},"hi":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Chrome में सब कुछ रीसेट करें? इससे Techy Clicker के सभी सेव, प्रोफ़ाइल, संगीत, सेटिंग्स और कैश संसाधन हट जाएंगे। इसे वापस नहीं किया जा सकता। जारी रखें?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Chrome साइट डेटा मिटाएं\n\nAndroid: ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nकंप्यूटर: Settings → Privacy and security → Site settings → View permissions and data stored across sites खोलें। {site} खोजकर डेटा मिटाएं।\n\nTechy Clicker फिर खोलें और नया स्थानीय सेव शुरू करें।"},"id":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Reset semua di Chrome? Ini akan menghapus semua data Techy Clicker: slot simpanan, profil, musik, pengaturan, dan sumber daya cache. Tidak dapat dibatalkan. Lanjutkan?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Hapus data situs Chrome\n\nAndroid: ⋮ → Setelan → Setelan situs → Semua situs → {site} → Hapus & reset.\n\nKomputer: Setelan → Privasi dan keamanan → Setelan situs → Lihat izin dan data yang disimpan di seluruh situs. Cari {site}, lalu hapus datanya.\n\nBuka kembali Techy Clicker untuk memulai dengan simpanan lokal baru."},"it":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Reimpostare tutto in Chrome? Verranno eliminati tutti i dati di Techy Clicker: salvataggi, profilo, musica, impostazioni e risorse nella cache. È irreversibile. Continuare?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Cancella i dati del sito Chrome\n\nAndroid: ⋮ → Impostazioni → Impostazioni sito → Tutti i siti → {site} → Cancella e reimposta.\n\nComputer: Impostazioni → Privacy e sicurezza → Impostazioni sito → Visualizza autorizzazioni e dati memorizzati. Cerca {site} ed elimina i dati.\n\nRiapri Techy Clicker per iniziare con un nuovo salvataggio locale."},"ja":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Chromeですべてリセットしますか？Techy Clickerのセーブ、プロフィール、音楽、設定、キャッシュ済みリソースがすべて削除されます。元に戻せません。続行しますか？","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Chromeのサイトデータを消去\n\nAndroid：⋮ → 設定 → サイトの設定 → すべてのサイト → {site} → データを消去してリセット。\n\nパソコン：設定 → プライバシーとセキュリティ → サイトの設定 → 保存されている権限とデータを表示。{site}を検索して削除します。\n\nTechy Clickerを再度開くと、新しいローカルセーブで開始します。"},"ko":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Chrome에서 모두 초기화할까요? Techy Clicker의 모든 저장 데이터, 프로필, 음악, 설정 및 캐시 리소스가 삭제됩니다. 되돌릴 수 없습니다. 계속할까요?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Chrome 사이트 데이터 삭제\n\nAndroid: ⋮ → 설정 → 사이트 설정 → 모든 사이트 → {site} → 데이터 삭제 및 초기화.\n\n컴퓨터: 설정 → 개인정보 보호 및 보안 → 사이트 설정 → 사이트에 저장된 권한 및 데이터 보기. {site}를 검색해 삭제하세요.\n\nTechy Clicker를 다시 열면 새 로컬 저장 데이터로 시작합니다."},"ms":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Tetapkan semula semuanya dalam Chrome? Semua data Techy Clicker akan dipadamkan: simpanan, profil, muzik, tetapan dan sumber cache. Tidak boleh dibuat asal. Teruskan?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Kosongkan data tapak Chrome\n\nAndroid: ⋮ → Tetapan → Tetapan tapak → Semua tapak → {site} → Kosongkan & tetapkan semula.\n\nKomputer: Tetapan → Privasi dan keselamatan → Tetapan tapak → Lihat kebenaran dan data yang disimpan. Cari {site} dan padam datanya.\n\nBuka semula Techy Clicker untuk bermula dengan simpanan setempat baharu."},"nl":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Alles resetten in Chrome? Alle Techy Clicker-gegevens worden verwijderd: opslagvakken, profiel, muziek, instellingen en gecachte bestanden. Dit kan niet ongedaan worden gemaakt. Doorgaan?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Chrome-sitegegevens wissen\n\nAndroid: ⋮ → Instellingen → Site-instellingen → Alle sites → {site} → Wissen en resetten.\n\nComputer: Instellingen → Privacy en beveiliging → Site-instellingen → opgeslagen rechten en gegevens bekijken. Zoek {site} en verwijder de gegevens.\n\nOpen Techy Clicker opnieuw om met een nieuwe lokale opslag te beginnen."},"pl":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Zresetować wszystko w Chrome? Wszystkie dane Techy Clicker zostaną usunięte: zapisy, profil, muzyka, ustawienia i zasoby z pamięci podręcznej. Nie można tego cofnąć. Kontynuować?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Wyczyść dane witryny Chrome\n\nAndroid: ⋮ → Ustawienia → Ustawienia witryn → Wszystkie witryny → {site} → Wyczyść i zresetuj.\n\nKomputer: Ustawienia → Prywatność i bezpieczeństwo → Ustawienia witryn → wyświetl zapisane uprawnienia i dane. Wyszukaj {site} i usuń dane.\n\nOtwórz ponownie Techy Clicker, aby rozpocząć z nowym lokalnym zapisem."},"pt-BR":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Redefinir tudo no Chrome? Todos os dados do Techy Clicker serão removidos: salvamentos, perfil, músicas, configurações e recursos em cache. Não é possível desfazer. Continuar?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Limpar dados do site no Chrome\n\nAndroid: ⋮ → Configurações → Configurações do site → Todos os sites → {site} → Limpar e redefinir.\n\nComputador: Configurações → Privacidade e segurança → Configurações do site → Ver permissões e dados armazenados. Pesquise {site} e exclua os dados.\n\nAbra o Techy Clicker novamente para começar com um novo salvamento local."},"ru":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Сбросить всё в Chrome? Будут удалены все данные Techy Clicker: сохранения, профиль, музыка, настройки и кэшированные ресурсы. Отменить это нельзя. Продолжить?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Очистка данных сайта Chrome\n\nAndroid: ⋮ → Настройки → Настройки сайтов → Все сайты → {site} → Очистить и сбросить.\n\nКомпьютер: Настройки → Конфиденциальность и безопасность → Настройки сайтов → Просмотреть сохранённые разрешения и данные. Найдите {site} и удалите данные.\n\nСнова откройте Techy Clicker, чтобы начать с нового локального сохранения."},"th":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"รีเซ็ตทุกอย่างใน Chrome หรือไม่ ข้อมูล Techy Clicker ทั้งหมดจะถูกลบ รวมถึงช่องบันทึก โปรไฟล์ เพลง การตั้งค่า และทรัพยากรในแคช ไม่สามารถยกเลิกได้ ดำเนินการต่อหรือไม่","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"ล้างข้อมูลเว็บไซต์ Chrome\n\nAndroid: ⋮ → การตั้งค่า → การตั้งค่าเว็บไซต์ → เว็บไซต์ทั้งหมด → {site} → ล้างและรีเซ็ต\n\nคอมพิวเตอร์: การตั้งค่า → ความเป็นส่วนตัวและความปลอดภัย → การตั้งค่าเว็บไซต์ → ดูสิทธิ์และข้อมูลที่จัดเก็บ ค้นหา {site} แล้วลบข้อมูล\n\nเปิด Techy Clicker อีกครั้งเพื่อเริ่มด้วยข้อมูลบันทึกในเครื่องชุดใหม่"},"tr":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Chrome'daki her şey sıfırlansın mı? Tüm Techy Clicker verileri silinir: kayıtlar, profil, müzik, ayarlar ve önbellek kaynakları. Geri alınamaz. Devam edilsin mi?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Chrome site verilerini temizle\n\nAndroid: ⋮ → Ayarlar → Site ayarları → Tüm siteler → {site} → Temizle ve sıfırla.\n\nBilgisayar: Ayarlar → Gizlilik ve güvenlik → Site ayarları → kayıtlı izinleri ve verileri görüntüle. {site} aratıp silin.\n\nYeni yerel kayıtla başlamak için Techy Clicker'ı yeniden açın."},"uk":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Скинути все в Chrome? Усі дані Techy Clicker буде видалено: збереження, профіль, музику, налаштування та кешовані ресурси. Дію неможливо скасувати. Продовжити?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Очистити дані сайту Chrome\n\nAndroid: ⋮ → Налаштування → Налаштування сайтів → Усі сайти → {site} → Очистити й скинути.\n\nКомп’ютер: Налаштування → Конфіденційність і безпека → Налаштування сайтів → переглянути збережені дозволи й дані. Знайдіть {site} і видаліть дані.\n\nЗнову відкрийте Techy Clicker, щоб почати з нового локального збереження."},"vi":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"Đặt lại mọi thứ trong Chrome? Toàn bộ dữ liệu Techy Clicker sẽ bị xóa: bản lưu, hồ sơ, nhạc, cài đặt và tài nguyên bộ nhớ đệm. Không thể hoàn tác. Tiếp tục?","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"Xóa dữ liệu trang web Chrome\n\nAndroid: ⋮ → Cài đặt → Cài đặt trang web → Tất cả trang web → {site} → Xóa và đặt lại.\n\nMáy tính: Cài đặt → Quyền riêng tư và bảo mật → Cài đặt trang web → xem quyền và dữ liệu đã lưu. Tìm {site} rồi xóa dữ liệu.\n\nMở lại Techy Clicker để bắt đầu với bản lưu cục bộ mới."},"zh-CN":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"要重置 Chrome 中的所有内容吗？这会删除 Techy Clicker 的所有数据，包括存档、个人资料、音乐、设置和缓存资源。此操作无法撤销。继续吗？","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"清除 Chrome 网站数据\n\nAndroid：⋮ → 设置 → 网站设置 → 所有网站 → {site} → 清除并重置。\n\n电脑：设置 → 隐私和安全 → 网站设置 → 查看已存储的权限和数据。搜索 {site} 并删除数据。\n\n重新打开 Techy Clicker，即可使用全新的本地存档启动。"},"zh-TW":{"Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?":"要重設 Chrome 中的所有內容嗎？這會刪除 Techy Clicker 的所有資料，包括存檔、個人資料、音樂、設定及快取資源。此操作無法復原。要繼續嗎？","Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.":"清除 Chrome 網站資料\n\nAndroid：⋮ → 設定 → 網站設定 → 所有網站 → {site} → 清除並重設。\n\n電腦：設定 → 隱私權和安全性 → 網站設定 → 查看已儲存的權限和資料。搜尋 {site} 並刪除資料。\n\n重新開啟 Techy Clicker，即可使用全新的本機存檔啟動。"}};

const localizedDictionaries = Object.fromEntries(Object.entries(dictionaries).map(([language, base]) => [language, Object.fromEntries(Object.entries({ ...base, ...(supplementalTranslations[language] || {}), ...(chromeResetTranslations[language] || {}) }).map(([key, value]) => [key.replace(/[\\t\\n\\r ]+/g, ' ').trim(), value]))]));
const sourceText = new WeakMap();
const renderedText = new WeakMap();
const sourceAttributes = new WeakMap();
const renderedAttributes = new WeakMap();
const localizedElements = new WeakMap();
const META_KEYS = new Set(['locale_code','locale_language','locale_native_name','test']);
const ATTRIBUTES = ['placeholder','aria-label','aria-description','aria-valuetext','title','alt','data-tooltip','data-placeholder'];
const languageNames = {
  en:'English', fil:'Filipino', es:'Spanish', fr:'French', de:'German',
  'pt-BR':'Portuguese (Brazil)', ja:'Japanese', ko:'Korean', 'zh-CN':'Chinese (Simplified)',
  'zh-TW':'Chinese (Traditional)', id:'Indonesian', th:'Thai', vi:'Vietnamese',
  ru:'Russian', ar:'Arabic', hi:'Hindi', tr:'Turkish', it:'Italian',
  nl:'Dutch', pl:'Polish', uk:'Ukrainian', bn:'Bengali', ms:'Malay'
};
const localeTags = { en:'en-US', fil:'fil-PH', es:'es-ES', fr:'fr-FR', de:'de-DE', 'pt-BR':'pt-BR', ja:'ja-JP', ko:'ko-KR', 'zh-CN':'zh-CN', 'zh-TW':'zh-TW', id:'id-ID', th:'th-TH', vi:'vi-VN', ru:'ru-RU', ar:'ar', hi:'hi-IN', tr:'tr-TR', it:'it-IT', nl:'nl-NL', pl:'pl-PL', uk:'uk-UA', bn:'bn-BD', ms:'ms-MY' };
let activeLanguage = 'en';
let reactI18nextInitialized = false;

function syncReactI18next() {
  if (!reactI18nextInitialized) {
    const resources = Object.fromEntries(Object.entries(localizedDictionaries).map(([language, translation]) => [language, { translation }]));
    i18next.use(initReactI18next).init({
      resources,
      lng: activeLanguage,
      fallbackLng: 'en',
      supportedLngs: Object.keys(dictionaries),
      defaultNS: 'translation',
      keySeparator: false,
      nsSeparator: false,
      interpolation: { escapeValue: false },
      returnNull: false,
      returnEmptyString: false,
      initImmediate: false
    });
    reactI18nextInitialized = true;
    return;
  }
  if (i18next.language !== activeLanguage) i18next.changeLanguage(activeLanguage);
}
let observer;
let nativeDialogsPatched = false;

function normalizeSource(value) {
  return String(value ?? '')
    .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/\u00a0/g, ' ')
    .replace(/[\t\n\r ]+/g, ' ')
    .trim();
}
function matchTemplate(value, source) {
  const pieces = source.split(/\{([a-zA-Z0-9_]+)\}/g);
  const values = {};
  let cursor = 0;
  for (let index = 0; index < pieces.length; index++) {
    if (index % 2 === 0) {
      const literal = pieces[index];
      if (!value.startsWith(literal, cursor)) return null;
      cursor += literal.length;
      continue;
    }
    const name = pieces[index];
    const nextLiteral = pieces[index + 1] || '';
    const end = nextLiteral ? value.indexOf(nextLiteral, cursor) : value.length;
    if (end < cursor) return null;
    values[name] = value.slice(cursor, end);
    cursor = end;
  }
  return cursor === value.length ? values : null;
}
function templateEntries() {
  return Object.keys(dictionary('en')).filter(key => /\{[a-zA-Z0-9_]+\}/.test(key));
}
function dictionary(language = activeLanguage) {
  return localizedDictionaries[language] || localizedDictionaries.en || {};
}
function interpolate(template, values) {
  return String(template).replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) =>
    Object.hasOwn(values, key) ? String(values[key]) : match
  );
}

/** Translate an authoritative English source string. Use {name}-style placeholders for runtime values. */
export function t(source, values = {}) {
  const key = normalizeSource(source);
  const locale = dictionary();
  const english = dictionary('en');
  let translated = locale[key];
  let templateValues = values;
  if (typeof translated !== 'string') {
    for (const template of templateEntries()) {
      const match = matchTemplate(key, template);
      if (!match) continue;
      translated = locale[template] ?? english[template];
      templateValues = { ...values, ...match };
      break;
    }
  }
  const result = typeof translated === 'string' && translated.trim()
    ? translated
    : (typeof english[key] === 'string' ? english[key] : key);
  return interpolate(result, templateValues);
}

export function setLocalizedText(element, source, values = {}) {
  if (!(element instanceof Element)) return;
  localizedElements.set(element, { source, values });
  element.setAttribute('data-i18n', normalizeSource(source));
  element.textContent = t(source, values);
}

function getOriginalText(node) {
  const current = node.nodeValue;
  return current === renderedText.get(node) ? sourceText.get(node) : current;
}
function translateTextNode(node) {
  if (!node.parentElement || node.parentElement.closest('script,style,code,pre,[data-i18n-skip],[data-i18n]')) return;
  const original = getOriginalText(node);
  if (original == null) return;
  sourceText.set(node, original);
  const leading = original.match(/^\s*/)?.[0] || '';
  const trailing = original.match(/\s*$/)?.[0] || '';
  const key = normalizeSource(original);
  if (!key) return;
  const next = leading + t(key) + trailing;
  renderedText.set(node, next);
  if (node.nodeValue !== next) node.nodeValue = next;
}
function translateElement(element) {
  if (!(element instanceof Element) || element.closest('[data-i18n-skip]')) return;
  const localized = localizedElements.get(element);
  if (localized) {
    const nextText = t(localized.source, localized.values);
    if (element.textContent !== nextText) element.textContent = nextText;
  } else if (element.hasAttribute('data-i18n')) {
    const source = element.getAttribute('data-i18n') || '';
    const nextText = t(source);
    if (element.textContent !== nextText) element.textContent = nextText;
  }
  const attrs = [...ATTRIBUTES];
  if (element instanceof HTMLInputElement && ['button','submit','reset'].includes(element.type)) attrs.push('value');
  let originals = sourceAttributes.get(element);
  let rendered = renderedAttributes.get(element);
  if (!originals) { originals = Object.create(null); sourceAttributes.set(element, originals); }
  if (!rendered) { rendered = Object.create(null); renderedAttributes.set(element, rendered); }
  for (const attr of attrs) {
    if (!element.hasAttribute(attr)) continue;
    const current = element.getAttribute(attr);
    const original = current === rendered[attr] ? originals[attr] : current;
    if (original == null) continue;
    originals[attr] = original;
    const translated = t(original);
    rendered[attr] = translated;
    if (current !== translated) element.setAttribute(attr, translated);
  }
}
export function translateTree(root = document) {
  if (root instanceof Element) translateElement(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) translateTextNode(node);
  if (root.querySelectorAll) root.querySelectorAll('*').forEach(translateElement);
}
function resolveLanguage(language) {
  if (language === 'auto') {
    const device = (navigator.languages?.[0] || navigator.language || 'en').replaceAll('_','-');
    const exact = Object.keys(dictionaries).find(code =>
      (localeTags[code] || code).toLowerCase() === device.toLowerCase() || code.toLowerCase() === device.toLowerCase()
    );
    const base = device.split('-')[0].toLowerCase();
    return exact || (base === 'zh'
      ? (/(tw|hk|hant)/i.test(device) ? 'zh-TW' : 'zh-CN')
      : dictionaries[base] ? base
      : base === 'pt' && dictionaries['pt-BR'] ? 'pt-BR'
      : 'en');
  }
  if (language === 'en-US') return 'en';
  return dictionaries[language] ? language : 'en';
}
export function setLanguage(language) {
  activeLanguage = resolveLanguage(language);
  syncReactI18next();
  document.documentElement.lang = localeTags[activeLanguage] || activeLanguage;
  document.documentElement.dir = activeLanguage === 'ar' ? 'rtl' : 'ltr';
  translateTree(document);
  return activeLanguage;
}
export function getLanguage() { return activeLanguage; }

/** Coverage counts real translations separately from missing and English-fallback entries. */
export function getLocalizationCoverage(language = activeLanguage) {
  const code = resolveLanguage(language);
  const locale = dictionary(code);
  const english = dictionary('en');
  const keys = Object.keys(english).filter(key => !META_KEYS.has(key));
  const missing = keys.filter(key => typeof locale[key] !== 'string' || !locale[key].trim());
  const fallback = code === 'en' ? [] : keys.filter(key =>
    !missing.includes(key) && normalizeSource(locale[key]) === normalizeSource(english[key])
  );
  const translated = keys.length - missing.length - fallback.length;
  return {
    language: code, translated, total: keys.length,
    percentage: keys.length ? Math.round(translated / keys.length * 100) : 100,
    missing, fallback
  };
}
export function getLanguages() {
  return Object.entries(dictionaries).map(([code, locale]) => ({
    code,
    localeCode: locale.locale_code || localeTags[code] || code,
    name: locale.locale_language || languageNames[code] || code,
    nativeName: locale.locale_native_name || locale.locale_language || languageNames[code] || code
  }));
}
export function initI18n(language = 'en') {
  setLanguage(language);
  // The inline HTML startup guard runs before the game UI is ready. Expose the
  // same translator so failures and recovery controls stay in the chosen locale.
  window.__TC_T = t;
  const devMenu = document.querySelector('#developer-menu');
  if (devMenu && !devMenu.querySelector('#locale-test-value')) {
    const test = document.createElement('p');
    test.id = 'locale-test-value';
    test.className = 'about-description';
    test.textContent = t('test');
    devMenu.append(test);
  }
  if (!nativeDialogsPatched) {
    const nativeAlert = window.alert.bind(window);
    const nativeConfirm = window.confirm.bind(window);
    const nativePrompt = window.prompt.bind(window);
    window.alert = message => nativeAlert(t(String(message ?? '')));
    window.confirm = message => nativeConfirm(t(String(message ?? '')));
    window.prompt = (message, value = '') => nativePrompt(t(String(message ?? '')), value);
    nativeDialogsPatched = true;
  }
  observer?.disconnect();
  observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') translateTextNode(record.target);
      if (record.type === 'attributes') translateElement(record.target);
      for (const node of record.addedNodes || []) {
        if (node.nodeType === Node.TEXT_NODE) translateTextNode(node);
        else if (node.nodeType === Node.ELEMENT_NODE) translateTree(node);
      }
    }
  });
  observer.observe(document.body, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: [...ATTRIBUTES, 'value']
  });
}
