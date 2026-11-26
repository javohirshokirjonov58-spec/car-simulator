import { Language } from '../types';

export type LocalizationDict = Record<string, Record<Language, string>>;

export const LOCALIZATION_TABLE: LocalizationDict = {
  'app.title': {
    uz: 'EuroAgro Drive 3D',
    ru: 'EuroAgro Drive 3D',
    en: 'EuroAgro Drive 3D',
  },
  'app.subtitle': {
    uz: 'Professional Avto, Logistika va Ferma 3D Simulyatori',
    ru: 'Профессиональный 3D Симулятор Авто, Логистики и Фермы',
    en: 'Professional 3D Auto, Logistics & Farm Simulator',
  },
  'menu.play': {
    uz: "O'yinni boshlash",
    ru: 'Начать игру',
    en: 'Start Simulation',
  },
  'menu.sandbox': {
    uz: 'Erkin rejim (Sandbox)',
    ru: 'Свободный режим',
    en: 'Free Sandbox Mode',
  },
  'menu.contracts': {
    uz: 'Shartnomalar',
    ru: 'Контракты',
    en: 'Contracts',
  },
  'menu.garage': {
    uz: 'Garaj va Tyuning',
    ru: 'Гараж и Тюнинг',
    en: 'Garage & Tuning',
  },
  'menu.company': {
    uz: 'Logistika Kompaniyasi',
    ru: 'Логистическая Компания',
    en: 'Logistics Company',
  },
  'menu.farm': {
    uz: 'Ferma va Agro-Bozor',
    ru: 'Ферма и Агро-Рынок',
    en: 'Farm & Agro Market',
  },
  'menu.graphics': {
    uz: 'Grafika va FPS',
    ru: 'Графика и FPS',
    en: 'Graphics & FPS',
  },
  'menu.controls': {
    uz: 'Boshqaruv',
    ru: 'Управление',
    en: 'Controls',
  },
  'menu.audio': {
    uz: 'Ovoz',
    ru: 'Звук',
    en: 'Audio',
  },
  'menu.save': {
    uz: 'Saqlash / Yuklash',
    ru: 'Сохранение / Загрузка',
    en: 'Save / Load',
  },
  'menu.tutorial': {
    uz: "O'quv missiyasi",
    ru: 'Обучение',
    en: 'Tutorial',
  },
  'menu.close': {
    uz: 'Yopish',
    ru: 'Закрыть',
    en: 'Close',
  },
  'hud.speed': {
    uz: 'TEZLIK',
    ru: 'СКОРОСТЬ',
    en: 'SPEED',
  },
  'hud.rpm': {
    uz: 'AYLANISH',
    ru: 'ОБОРОТЫ',
    en: 'RPM',
  },
  'hud.gear': {
    uz: 'UZATMA',
    ru: 'ПЕРЕДАЧА',
    en: 'GEAR',
  },
  'hud.fuel': {
    uz: "Yoqilg'i",
    ru: 'Топливо',
    en: 'Fuel',
  },
  'hud.fatigue': {
    uz: 'Charchoq',
    ru: 'Усталость',
    en: 'Fatigue',
  },
  'hud.money': {
    uz: 'Balans',
    ru: 'Баланс',
    en: 'Balance',
  },
  'hud.rating': {
    uz: 'Reyting',
    ru: 'Рейтинг',
    en: 'Rating',
  },
  'hud.level': {
    uz: 'Daraja',
    ru: 'Уровень',
    en: 'Level',
  },
  'hud.surface': {
    uz: 'Yuza',
    ru: 'Поверхность',
    en: 'Surface',
  },
  'hud.weather': {
    uz: 'Ob-havo',
    ru: 'Погода',
    en: 'Weather',
  },
  'hud.season': {
    uz: 'Fasl',
    ru: 'Сезон',
    en: 'Season',
  },
  'hud.camera': {
    uz: 'Kamera',
    ru: 'Камера',
    en: 'Camera',
  },
  'hud.transmission': {
    uz: 'Quti',
    ru: 'КПП',
    en: 'Trans',
  },
  'hud.no_contract': {
    uz: 'Faol shartnoma yo‘q — Shartnomalar menyusidan tanlang',
    ru: 'Нет активного контракта — выберите в меню',
    en: 'No active contract — pick one from Contracts',
  },
  'hud.brake_fade': {
    uz: 'TORMOZ QIZIB KETDI!',
    ru: 'ПЕРЕГРЕВ ТОРМОЗОВ!',
    en: 'BRAKE OVERHEAT!',
  },
  'hud.rollover_warn': {
    uz: "AG'DARILISH XAVFI!",
    ru: 'РИСК ОПРОКИДЫВАНИЯ!',
    en: 'ROLLOVER WARNING!',
  },
  'hud.stalled': {
    uz: "DVIGATEL O'CHDI! Ta'mirlang yoki [R] bilan ishga tushiring",
    ru: 'ДВИГАТЕЛЬ ЗАГЛОХ! Почините или нажмите [R]',
    en: 'ENGINE STALLED! Repair or press [R]',
  },
  'surface.asphalt': {
    uz: 'Quruq asfalt',
    ru: 'Сухой асфальт',
    en: 'Dry Asphalt',
  },
  'surface.wet_asphalt': {
    uz: "Ho'l asfalt",
    ru: 'Мокрый асфальт',
    en: 'Wet Asphalt',
  },
  'surface.sand': {
    uz: 'Qum',
    ru: 'Песок',
    en: 'Sand',
  },
  'surface.mud': {
    uz: 'Loy',
    ru: 'Грязь',
    en: 'Mud',
  },
  'surface.snow': {
    uz: 'Qor',
    ru: 'Снег',
    en: 'Snow',
  },
  'surface.ice': {
    uz: 'Muz',
    ru: 'Лёд',
    en: 'Ice',
  },
  'weather.clear': {
    uz: 'Ochiq quyosh',
    ru: 'Ясно',
    en: 'Clear',
  },
  'weather.rain': {
    uz: "Yomg'ir",
    ru: 'Дождь',
    en: 'Rain',
  },
  'weather.fog': {
    uz: 'Tuman',
    ru: 'Туман',
    en: 'Fog',
  },
  'weather.snow': {
    uz: 'Qor yog‘ishi',
    ru: 'Снегопад',
    en: 'Snow',
  },
  'weather.storm': {
    uz: "Bo'ron",
    ru: 'Шторм',
    en: 'Storm',
  },
  'season.spring': {
    uz: 'Bahor',
    ru: 'Весна',
    en: 'Spring',
  },
  'season.summer': {
    uz: 'Yoz',
    ru: 'Лето',
    en: 'Summer',
  },
  'season.autumn': {
    uz: 'Kuz',
    ru: 'Осень',
    en: 'Autumn',
  },
  'season.winter': {
    uz: 'Qish',
    ru: 'Зима',
    en: 'Winter',
  },
  'camera.cabin': {
    uz: 'Kabina (1-shaxs)',
    ru: 'Кабина (1-е лицо)',
    en: 'Cabin (1st Person)',
  },
  'camera.chase': {
    uz: 'Tashqi (3-shaxs)',
    ru: 'Внешняя (3-е лицо)',
    en: 'Chase (3rd Person)',
  },
  'camera.work': {
    uz: 'Ishchi / Tirkama',
    ru: 'Рабочая / Сцепка',
    en: 'Work / Hitch',
  },
  'camera.free': {
    uz: 'Erkin kinokamera',
    ru: 'Свободная камера',
    en: 'Free Camera',
  },
  'trans.auto': {
    uz: 'Avtomat',
    ru: 'Автомат',
    en: 'Automatic',
  },
  'trans.semi_auto': {
    uz: 'Yarim-avtomat',
    ru: 'Полуавтомат',
    en: 'Semi-Auto',
  },
  'trans.manual': {
    uz: 'Mexanika + Ssepleniye',
    ru: 'Механика + Сцепление',
    en: 'Manual + Clutch',
  },
  'vehicle.semi_truck': {
    uz: 'Yuk Mashinasi (Tirkamali)',
    ru: 'Грузовой Тягач',
    en: 'Heavy Semi-Truck',
  },
  'vehicle.pickup_car': {
    uz: 'Yengil Pikap Avto',
    ru: 'Пикап / Внедорожник',
    en: 'Utility Pickup',
  },
  'vehicle.tractor': {
    uz: 'Agro Traktor (260 HP)',
    ru: 'Агро Трактор (260 л.с.)',
    en: 'Agro Tractor (260 HP)',
  },
  'vehicle.harvester': {
    uz: 'Don Kombayni',
    ru: 'Зерновой Комбайн',
    en: 'Combine Harvester',
  },
  'action.refuel': {
    uz: 'AYoQSh: Yoqilg‘i quyish',
    ru: 'АЗС: Заправка',
    en: 'Gas Station: Refuel',
  },
  'action.rest': {
    uz: 'Dam olish maskani: Uxlash',
    ru: 'Зона отдыха: Сон',
    en: 'Rest Stop: Sleep',
  },
  'action.repair': {
    uz: 'Ustaxona: Ta’mirlash',
    ru: 'Сервис: Ремонт',
    en: 'Workshop: Repair',
  },
  'action.wash': {
    uz: 'Moyka: Bosimli suv bilan yuvish',
    ru: 'Мойка: Смыть грязь',
    en: 'Car Wash: Pressure Clean',
  },
  'action.helper_ai': {
    uz: 'AI Ishchi (Yoqish/O‘chirish)',
    ru: 'AI Помощник (Вкл/Выкл)',
    en: 'AI Helper (Toggle)',
  },
  'yhq.speeding': {
    uz: 'Tezlikni oshirish! Radar jarimasi',
    ru: 'Превышение скорости! Штраф с радара',
    en: 'Speeding! Radar fine issued',
  },
  'yhq.red_light': {
    uz: 'Qizil svetofordan o‘tish! Jarima',
    ru: 'Проезд на красный! Штраф',
    en: 'Red light violation! Fine issued',
  },
  'yhq.oncoming_lane': {
    uz: 'Qarama-qarshi yo‘lakka chiqish!',
    ru: 'Выезд на встречную полосу!',
    en: 'Oncoming lane violation!',
  },
  'tutorial.step1.title': {
    uz: '1-qadam: Boshqaruv va Kamera',
    ru: 'Шаг 1: Управление и Камера',
    en: 'Step 1: Controls & Camera',
  },
  'tutorial.step1.desc': {
    uz: 'Harakatlanish uchun W/A/S/D, Qo‘l tormozi uchun Space, Kamera rejimini o‘zgartirish uchun [C] tugmasini bosing.',
    ru: 'Используйте W/A/S/D для движения, Space для ручника, [C] для смены камеры.',
    en: 'Use W/A/S/D to drive, Space for handbrake, and [C] to switch camera modes.',
  },
  'tutorial.step2.title': {
    uz: '2-qadam: Uzatmalar qutisi va Yuk tashish',
    ru: 'Шаг 2: КПП и Доставка груза',
    en: 'Step 2: Gearbox & Cargo Delivery',
  },
  'tutorial.step2.desc': {
    uz: '[T] bilan Avtomat/Mexanika rejimini tanlang, [Shift/Ctrl] bilan uzatmani almashtiring. Shartnomalar menyusidan birinchi yukni oling.',
    ru: 'Нажмите [T] для смены режима КПП, [Shift/Ctrl] для передач. Выберите первый груз в меню Контрактов.',
    en: 'Press [T] to switch Auto/Manual, [Shift/Ctrl] to shift gears. Accept a contract from Contracts menu.',
  },
  'tutorial.step3.title': {
    uz: '3-qadam: Ferma va Agro-tsikl',
    ru: 'Шаг 3: Ферма и Агро-цикл',
    en: 'Step 3: Farm & Agro Cycle',
  },
  'tutorial.step3.desc': {
    uz: 'Traktor yoki Kombaynga o‘tib, [B] tugmasi bilan agregatni ishga tushiring: Haydash -> Kultivatsiya -> Ekish -> O‘g‘itlash -> Yig‘im-terim.',
    ru: 'Пересядьте на трактор или комбайн, нажмите [B] для работы: Пахота -> Культивация -> Посев -> Удобрение -> Уборка.',
    en: 'Switch to Tractor or Harvester, press [B] to engage implements: Plow -> Cultivate -> Seed -> Fertilize -> Harvest.',
  },
  'tutorial.skip': {
    uz: 'O‘tkazib yuborish',
    ru: 'Пропустить',
    en: 'Skip Tutorial',
  },
  'tutorial.next': {
    uz: 'Keyingi qadam',
    ru: 'Следующий шаг',
    en: 'Next Step',
  },
  'tutorial.finish': {
    uz: 'Yakunlash',
    ru: 'Завершить',
    en: 'Finish',
  },
};

export class LocalizationService {
  private currentLang: Language = 'uz';
  private listeners = new Set<(lang: Language) => void>();

  constructor(initialLang: Language = 'uz') {
    this.currentLang = initialLang;
  }

  public getLanguage(): Language {
    return this.currentLang;
  }

  public setLanguage(lang: Language): void {
    if (this.currentLang === lang) return;
    this.currentLang = lang;
    for (const cb of this.listeners) {
      cb(lang);
    }
  }

  public onChange(cb: (lang: Language) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public t(key: string, params?: Record<string, string | number>): string {
    const entry = LOCALIZATION_TABLE[key];
    let text = entry ? entry[this.currentLang] ?? entry.en ?? key : key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replace(`{${k}}`, String(v));
      }
    }
    return text;
  }
}

export const i18n = new LocalizationService('uz');
