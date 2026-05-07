export type CountryResource = {
  code: string;
  name: string;
  flag: string;
  hotlines: { name: string; number: string; hours?: string }[];
  clinics: { name: string; city?: string; phone?: string; website?: string }[];
  directories: { name: string; url: string }[];
  reading: { title: string; author: string }[];
};

export const countryResources: CountryResource[] = [
  {
    code: "tr",
    name: "Turkey",
    flag: "🇹🇷",
    hotlines: [
      { name: "Emergency", number: "112", hours: "24/7" },
      { name: "Suicide Prevention (Sağlık Bakanlığı)", number: "182 → 2", hours: "24/7" },
      { name: "Women & Family Crisis Line", number: "183", hours: "24/7" },
    ],
    clinics: [
      { name: "Bakırköy Ruh ve Sinir Hastalıkları Hastanesi", city: "İstanbul", phone: "+90 212 409 1515" },
      { name: "Erenköy Ruh ve Sinir Hastalıkları Hastanesi", city: "İstanbul", phone: "+90 216 360 9090" },
      { name: "Ankara Üniversitesi Tıp Fakültesi Psikiyatri", city: "Ankara", phone: "+90 312 595 6000" },
      { name: "Ege Üniversitesi Hastanesi Psikiyatri", city: "İzmir", phone: "+90 232 444 1343" },
    ],
    directories: [
      { name: "Türk Psikologlar Derneği — Psikolog Bul", url: "https://www.psikolog.org.tr" },
      { name: "Türkiye Psikiyatri Derneği", url: "https://psikiyatri.org.tr" },
      { name: "Hekimce — Online Therapy (TR)", url: "https://www.hekimce.com" },
    ],
    reading: [
      { title: "Kendine İyi Bak", author: "Doğan Cüceloğlu" },
      { title: "Yaşamak", author: "Engin Geçtan" },
      { title: "İçimdeki Ses", author: "Ethan Kross" },
    ],
  },
  {
    code: "kktc",
    name: "Northern Cyprus (KKTC)",
    flag: "🇨🇾",
    hotlines: [
      { name: "Emergency", number: "112", hours: "24/7" },
      { name: "Police Emergency", number: "155", hours: "24/7" },
      { name: "Mental Health Hospital (Lefkoşa)", number: "+90 392 228 5441", hours: "Daytime" },
    ],
    clinics: [
      { name: "Barış Ruh ve Sinir Hastalıkları Hastanesi", city: "Lefkoşa", phone: "+90 392 228 5441" },
      { name: "Near East University Hospital — Psychiatry", city: "Lefkoşa", phone: "+90 392 444 0535" },
      { name: "Dr. Burhan Nalbantoğlu Devlet Hastanesi — Psikiyatri", city: "Lefkoşa", phone: "+90 392 228 5441" },
      { name: "Famagusta State Hospital — Psychiatry", city: "Gazimağusa", phone: "+90 392 366 5328" },
    ],
    directories: [
      { name: "KKTC Psikologlar Derneği", url: "https://www.kktcpsikologlardernegi.com" },
      { name: "Cyprus Mental Health (search nearby)", url: "https://findahelpline.com/cy" },
    ],
    reading: [
      { title: "The Body Keeps the Score", author: "Bessel van der Kolk" },
      { title: "Maybe You Should Talk to Someone", author: "Lori Gottlieb" },
      { title: "İçimizdeki Çocuk", author: "Doğan Cüceloğlu" },
    ],
  },
  {
    code: "sd",
    name: "Sudan",
    flag: "🇸🇩",
    hotlines: [
      { name: "Emergency", number: "999", hours: "24/7" },
      { name: "Sudanese Psychiatric Association Helpline", number: "+249 183 770 100", hours: "Daytime" },
    ],
    clinics: [
      { name: "Tijani El-Mahi Psychiatric Hospital", city: "Omdurman", phone: "+249 187 555 555" },
      { name: "Khartoum Teaching Hospital — Psychiatry Unit", city: "Khartoum" },
      { name: "El-Taha Psychiatric Hospital", city: "Khartoum" },
    ],
    directories: [
      { name: "Sudanese Psychiatric Association", url: "https://spa-sd.org" },
      { name: "Find a Helpline (Sudan)", url: "https://findahelpline.com/sd" },
      { name: "WHO Mental Health — Sudan", url: "https://www.emro.who.int/sdn/programmes/mental-health.html" },
    ],
    reading: [
      { title: "Lost Connections", author: "Johann Hari" },
      { title: "Man's Search for Meaning", author: "Viktor Frankl" },
      { title: "Reasons to Stay Alive", author: "Matt Haig" },
    ],
  },
];