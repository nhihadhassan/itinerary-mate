export const groups = [
  "Meeting people",
  "Food & drinks",
  "Asking for directions",
  "Planning activities",
];
const english = [
  "Good morning!",
  "Hello!",
  "How are you?",
  "My name is ___.",
  "Nice to meet you.",
  "Do you speak English?",
  "Thank you.",
  "Please.",
  "I'd like a coffee, please.",
  "Water, please.",
  "How much is it?",
  "The bill, please.",
  "I have a food allergy.",
  "Excuse me.",
  "Where is the restroom?",
  "Where is the station?",
  "To the left.",
  "Turn right.",
  "Could you repeat that more slowly?",
  "Where is the pharmacy?",
  "Where does the boat leave from?",
  "I'd like to visit this museum.",
  "Where do we meet the guide?",
  "What time does it open?",
  "Can I buy a ticket here?",
];
const rows: Record<string, [string, string]> = {
  "pt-BR": [
    "Brazilian Portuguese",
    "Bom dia!|Oi, tudo bem?|Oi, meu nome é ___.|Prazer!|Como é seu nome?|Você é do Rio?|Eu sou de ___.|Eu queria um café, por favor.|Quero sorvete de sobremesa.|Quanto custa?|A conta, por favor.|Por favor.|Obrigado / Obrigada.|Com licença.|Posso fazer uma pergunta?|Onde fica o banheiro?|Onde encontro uma farmácia?|À esquerda.|Vire à direita.|Pode repetir mais devagar?|De onde sai o barco para Ilha Grande?|Eu gostaria de visitar esse museu.|Onde encontramos o guia?|Como chego à cachoeira?|Podemos fazer um piquenique na praia?",
  ],
  "pt-PT": [
    "European Portuguese",
    "Bom dia!|Olá!|Tudo bem?|Chamo-me ___.|Muito prazer.|Fala inglês?|Obrigado / Obrigada.|Por favor.|Queria um café, se faz favor.|Água, se faz favor.|Quanto custa?|A conta, se faz favor.|Tenho uma alergia alimentar.|Com licença.|Onde fica a casa de banho?|Onde fica a estação?|À esquerda.|Vire à direita.|Pode repetir mais devagar?|Onde fica a farmácia?|De onde parte o barco?|Gostava de visitar este museu.|Onde nos encontramos com o guia?|A que horas abre?|Posso comprar um bilhete aqui?",
  ],
  es: [
    "Spanish",
    "¡Buenos días!|¡Hola!|¿Cómo estás?|Me llamo ___.|Mucho gusto.|¿Habla inglés?|Gracias.|Por favor.|Quisiera un café, por favor.|Agua, por favor.|¿Cuánto cuesta?|La cuenta, por favor.|Tengo una alergia alimentaria.|Disculpe.|¿Dónde está el baño?|¿Dónde está la estación?|A la izquierda.|Gire a la derecha.|¿Puede repetirlo más despacio?|¿Dónde está la farmacia?|¿De dónde sale el barco?|Me gustaría visitar este museo.|¿Dónde nos encontramos con el guía?|¿A qué hora abre?|¿Puedo comprar un boleto aquí?",
  ],
  it: [
    "Italian",
    "Buongiorno!|Ciao!|Come sta?|Mi chiamo ___.|Piacere.|Parla inglese?|Grazie.|Per favore.|Vorrei un caffè, per favore.|Acqua, per favore.|Quanto costa?|Il conto, per favore.|Ho un'allergia alimentare.|Mi scusi.|Dov'è il bagno?|Dov'è la stazione?|A sinistra.|Giri a destra.|Può ripetere più lentamente?|Dov'è la farmacia?|Da dove parte il battello?|Vorrei visitare questo museo.|Dove incontriamo la guida?|A che ora apre?|Posso comprare un biglietto qui?",
  ],
  fr: [
    "French",
    "Bonjour !|Salut !|Comment allez-vous ?|Je m’appelle ___.|Enchanté(e).|Parlez-vous anglais ?|Merci.|S’il vous plaît.|Je voudrais un café, s’il vous plaît.|De l’eau, s’il vous plaît.|Combien ça coûte ?|L’addition, s’il vous plaît.|J’ai une allergie alimentaire.|Excusez-moi.|Où sont les toilettes ?|Où est la gare ?|À gauche.|Tournez à droite.|Pouvez-vous répéter plus lentement ?|Où est la pharmacie ?|D’où part le bateau ?|Je voudrais visiter ce musée.|Où retrouve-t-on le guide ?|À quelle heure ça ouvre ?|Puis-je acheter un billet ici ?",
  ],
  ja: [
    "Japanese",
    "おはようございます！|こんにちは！|お元気ですか？|私の名前は___です。|はじめまして。|英語を話せますか？|ありがとうございます。|お願いします。|コーヒーをお願いします。|お水をお願いします。|いくらですか？|お会計をお願いします。|食物アレルギーがあります。|すみません。|トイレはどこですか？|駅はどこですか？|左です。|右に曲がってください。|もう少しゆっくり言ってください。|薬局はどこですか？|船はどこから出ますか？|この博物館に行きたいです。|ガイドとはどこで会いますか？|何時に開きますか？|ここで切符を買えますか？",
  ],
  ko: [
    "Korean",
    "좋은 아침이에요!|안녕하세요!|잘 지내세요?|제 이름은 ___입니다.|만나서 반갑습니다.|영어를 하세요?|감사합니다.|부탁드립니다.|커피 한 잔 주세요.|물 주세요.|얼마예요?|계산해 주세요.|음식 알레르기가 있어요.|실례합니다.|화장실이 어디예요?|역이 어디예요?|왼쪽이에요.|오른쪽으로 도세요.|천천히 다시 말해 주세요.|약국이 어디예요?|배는 어디에서 출발해요?|이 박물관에 가고 싶어요.|가이드는 어디에서 만나요?|몇 시에 문을 열어요?|여기서 표를 살 수 있어요?",
  ],
  vi: [
    "Vietnamese",
    "Chào buổi sáng!|Xin chào!|Bạn khỏe không?|Tôi tên là ___.|Rất vui được gặp bạn.|Bạn có nói tiếng Anh không?|Cảm ơn.|Làm ơn.|Cho tôi một ly cà phê.|Cho tôi nước.|Bao nhiêu tiền?|Cho tôi thanh toán.|Tôi bị dị ứng thực phẩm.|Xin lỗi.|Nhà vệ sinh ở đâu?|Nhà ga ở đâu?|Bên trái.|Rẽ phải.|Bạn có thể nói lại chậm hơn không?|Hiệu thuốc ở đâu?|Tàu khởi hành từ đâu?|Tôi muốn tham quan bảo tàng này.|Chúng tôi gặp hướng dẫn viên ở đâu?|Mấy giờ mở cửa?|Tôi mua vé ở đây được không?",
  ],
  th: [
    "Thai",
    "สวัสดีตอนเช้า|สวัสดี|สบายดีไหม|ฉันชื่อ ___|ยินดีที่ได้รู้จัก|พูดภาษาอังกฤษได้ไหม|ขอบคุณ|กรุณา|ขอกาแฟหนึ่งแก้ว|ขอน้ำเปล่า|ราคาเท่าไหร่|คิดเงินด้วย|ฉันแพ้อาหาร|ขอโทษ|ห้องน้ำอยู่ที่ไหน|สถานีอยู่ที่ไหน|ทางซ้าย|เลี้ยวขวา|พูดอีกครั้งช้าลงได้ไหม|ร้านขายยาอยู่ที่ไหน|เรือออกจากที่ไหน|อยากไปพิพิธภัณฑ์นี้|พบไกด์ที่ไหน|เปิดกี่โมง|ซื้อตั๋วที่นี่ได้ไหม",
  ],
  id: [
    "Indonesian",
    "Selamat pagi!|Halo!|Apa kabar?|Nama saya ___.|Senang bertemu dengan Anda.|Apakah Anda bisa berbahasa Inggris?|Terima kasih.|Tolong.|Saya mau kopi, tolong.|Minta air putih, ya.|Berapa harganya?|Minta bonnya, ya.|Saya punya alergi makanan.|Permisi.|Di mana toilet?|Di mana stasiun?|Ke kiri.|Belok kanan.|Bisa ulangi lebih pelan?|Di mana apotek?|Dari mana kapal berangkat?|Saya ingin mengunjungi museum ini.|Di mana kita bertemu pemandu?|Buka jam berapa?|Bisa beli tiket di sini?",
  ],
  sl: [
    "Slovenian",
    "Dobro jutro!|Živjo!|Kako ste?|Ime mi je ___.|Me veseli.|Govorite angleško?|Hvala.|Prosim.|Rad/a bi kavo, prosim.|Vodo, prosim.|Koliko stane?|Račun, prosim.|Imam alergijo na hrano.|Oprostite.|Kje je stranišče?|Kje je postaja?|Levo.|Zavijte desno.|Lahko ponovite počasneje?|Kje je lekarna?|Od kod odpluje ladja?|Rad/a bi obiskal/a ta muzej.|Kje se dobimo z vodnikom?|Kdaj se odpre?|Lahko kupim vozovnico tukaj?",
  ],
  is: [
    "Icelandic",
    "Góðan morgun!|Halló!|Hvernig hefurðu það?|Ég heiti ___.|Gaman að kynnast þér.|Talarðu ensku?|Takk.|Vinsamlegast.|Ég vil fá kaffi, takk.|Vatn, takk.|Hvað kostar þetta?|Reikninginn, takk.|Ég er með fæðuofnæmi.|Afsakið.|Hvar er klósettið?|Hvar er stöðin?|Til vinstri.|Beygðu til hægri.|Geturðu endurtekið hægar?|Hvar er apótekið?|Hvaðan fer báturinn?|Mig langar að heimsækja þetta safn.|Hvar hittum við leiðsögumanninn?|Hvenær opnar?|Get ég keypt miða hér?",
  ],
  el: [
    "Greek",
    "Καλημέρα!|Γεια σας!|Τι κάνετε;|Με λένε ___.|Χάρηκα.|Μιλάτε αγγλικά;|Ευχαριστώ.|Παρακαλώ.|Θα ήθελα έναν καφέ, παρακαλώ.|Νερό, παρακαλώ.|Πόσο κοστίζει;|Τον λογαριασμό, παρακαλώ.|Έχω τροφική αλλεργία.|Συγγνώμη.|Πού είναι η τουαλέτα;|Πού είναι ο σταθμός;|Αριστερά.|Στρίψτε δεξιά.|Μπορείτε να το επαναλάβετε πιο αργά;|Πού είναι το φαρμακείο;|Από πού φεύγει το πλοίο;|Θα ήθελα να επισκεφθώ αυτό το μουσείο.|Πού συναντάμε τον ξεναγό;|Τι ώρα ανοίγει;|Μπορώ να αγοράσω εισιτήριο εδώ;",
  ],
  "ar-MA": [
    "Moroccan Arabic",
    "صباح الخير|السلام عليكم|لاباس؟|سميتي ___|متشرف|كتهضر بالإنجليزية؟|شكراً|عافاك|بغيت قهوة عافاك|بغيت الما عافاك|بشحال؟|الحساب عافاك|عندي الحساسية من الماكلة|سمح ليا|فين كاين الطواليط؟|فين كاينة المحطة؟|على اليسر|دور على ليمن|عاود بشوية عافاك|فين كاينة الفارماسيان؟|منين كيخرج الفلوكة؟|بغيت نزور هاد المتحف|فين نتلاقاو مع المرشد؟|فوقاش كيحل؟|نقدر نشري التذكرة هنا؟",
  ],
  en: ["English", english.join("|")],
};
// Transliteration is a reading aid, not a phonetic transcription.
const reading: Record<string, string[]> = {
  ja: "Ohayō gozaimasu|Konnichiwa|Ogenki desu ka?|Watashi no namae wa ___ desu|Hajimemashite|Eigo o hanasemasu ka?|Arigatō gozaimasu|Onegai shimasu|Kōhī o onegai shimasu|Omizu o onegai shimasu|Ikura desu ka?|Okaikei o onegai shimasu|Shokumotsu arerugī ga arimasu|Sumimasen|Toire wa doko desu ka?|Eki wa doko desu ka?|Hidari desu|Migi ni magatte kudasai|Mō sukoshi yukkuri itte kudasai|Yakkyoku wa doko desu ka?|Fune wa doko kara demasu ka?|Kono hakubutsukan ni ikitai desu|Gaido to wa doko de aimasu ka?|Nanji ni akimasu ka?|Koko de kippu o kaemasu ka?".split(
    "|",
  ),
  ko: "Joeun achimieyo|Annyeonghaseyo|Jal jinaeseyo?|Je ireumeun ___ imnida|Mannaseo bangapseumnida|Yeongeoreul haseyo?|Gamsahamnida|Butakdeurimnida|Keopi han jan juseyo|Mul juseyo|Eolmayeyo?|Gyesanhae juseyo|Eumsik allereugiga isseoyo|Sillyehamnida|Hwajangsiri eodiyeyo?|Yeogi eodiyeyo?|Oenjjogieyo|Oreunjjogeuro doseyo|Cheoncheonhi dasi malhae juseyo|Yakgugi eodiyeyo?|Baeneun eodieseo chulbalhaeyo?|I bangmulgwane gago sipeoyo|Gaideuneun eodieseo mannayo?|Myeot sie muneul yeoreoyo?|Yeogiseo pyoreul sal su isseoyo?".split(
    "|",
  ),
  "ar-MA":
    "Sbaḥ l-khir|S-salamu ʿalaykum|Labas?|Smiyti ___|Mtsharref|Kat-hder b-l-ingliziya?|Shukran|ʿAfak|Bghit qhwa ʿafak|Bghit l-ma ʿafak|Bshḥal?|L-ḥsab ʿafak|ʿAndi l-ḥasasiya mn l-makla|Smeḥ liya|Fin kayn t-twalet?|Fin kayna l-maḥaṭṭa?".split(
      "|",
    ),
};
// Regional wording, where it differs in everyday travel.
rows["es-ES"] = [
  "Spanish (Spain)",
  rows.es[1]
    .replace("¿Dónde está el baño?", "¿Dónde están los aseos?")
    .replace("un boleto", "un billete"),
];
rows["es-PE"] = ["Spanish (Peru)", rows.es[1]];
rows["es-MX"] = ["Spanish (Mexico)", rows.es[1]];
rows["es-CO"] = ["Spanish (Colombia)", rows.es[1]];
rows["fr-CA"] = ["French (Canada)", rows.fr[1]];
const brazilEnglish = [
  "Good morning!",
  "Hi, how are you?",
  "Hi, my name is ___.",
  "Nice to meet you!",
  "What’s your name?",
  "Are you from Rio?",
  "I’m from ___.",
  "I’d like a coffee, please.",
  "I’d like ice cream for dessert.",
  "How much is it?",
  "The bill, please.",
  "Please.",
  "Thank you.",
  "Excuse me.",
  "Can I ask a question?",
  "Where’s the restroom?",
  "Where can I find a pharmacy?",
  "To the left.",
  "Turn right.",
  "Could you repeat that more slowly?",
  "Where does the boat to Ilha Grande leave from?",
  "I’d like to visit this museum.",
  "Where do we meet the guide?",
  "How do I get to the waterfall?",
  "Can we have a picnic on the beach?",
];
export const locales = Object.fromEntries(
  Object.entries(rows).map(([id, [name, text]]) => [
    id,
    {
      name,
      phrases: text.split("|").map((local, i) => ({
        local,
        pronunciation: reading[id]?.[i],
        english: id === "pt-BR" ? brazilEnglish[i] : english[i],
        group: i < 7 ? 0 : i < 13 ? 1 : i < 20 ? 2 : 3,
      })),
    },
  ]),
);
export const destinationLanguages: Record<string, string[]> = {
  Japan: ["ja"],
  Peru: ["es-PE"],
  Portugal: ["pt-PT"],
  Vietnam: ["vi"],
  Slovenia: ["sl"],
  Italy: ["it"],
  Morocco: ["ar-MA", "fr"],
  Iceland: ["is"],
  Thailand: ["th"],
  Canada: ["en", "fr-CA"],
  Brazil: ["pt-BR"],
  Spain: ["es-ES"],
  Mexico: ["es-MX"],
  Greece: ["el"],
  Colombia: ["es-CO"],
  "South Korea": ["ko"],
  Indonesia: ["id"],
};
