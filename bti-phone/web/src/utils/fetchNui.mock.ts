/**
 * ブラウザ開発・nui-preview 用のモック応答。
 * fetchNui.ts から import.meta.env.DEV 配下でのみ dynamic import される。
 * 本番ビルド（FiveM NUI）には入らない。
 */
import { detectDmMediaType } from "../components/apps/PiyotterApp/types";

// EventApp(クルー編成)のブラウザデモ用に、簡易的なインメモリ状態を保持する
let mockCrewState: any = { inCrew: false, invite: null };

// MessagesApp(グループ名変更)のブラウザデモ用に、変更後のグループ名を保持する
const mockGroupNames: Record<number, string> = { 2: "釣り仲間" };

// TrackerApp(探知)のブラウザデモ用に、呼ぶたびに縮まる疑似距離を保持する
let mockSignalDistance = 140;
// TitanHackソロ自動ハッキングのブラウザデモ用進捗(0〜1)
let mockAutoHackProgress = 0;
// TaxiAppのブラウザデモ用状態
let mockInsuranceWrecks: any[] = [
  {
    vehicleId: 101,
    plate: "WRECK 01",
    model: "elegy",
    label: "エレジー RH8",
    fee: 24000,
    wreckedAt: Date.now() - 86400000 * 2,
    garage: "Motel Parking",
  },
  {
    vehicleId: 102,
    plate: "BROKEN 9",
    model: "sultan",
    label: "サルタン",
    fee: 6200,
    wreckedAt: Date.now() - 3600000 * 5,
    garage: "Legion Square",
  },
];

let mockTaxiState: any = {
  available: true,
  state: "idle",
  vehicles: [
    {
      id: "taxi",
      name: "タクシー",
      seats: 4,
      passengers: 3,
      callFee: 1500,
      perHundredMeters: 80,
      illegalCallFee: 4500,
      illegalPerHundredMeters: 240,
    },
    {
      id: "noway",
      name: "ノーウェイ",
      seats: 4,
      passengers: 3,
      callFee: 1950,
      perHundredMeters: 104,
      illegalCallFee: 5850,
      illegalPerHundredMeters: 312,
      note: "自動運転。運転手はいません",
    },
    {
      id: "coach",
      name: "ダッシュハウンド",
      seats: 10,
      passengers: 9,
      callFee: 2400,
      perHundredMeters: 128,
      illegalCallFee: 7200,
      illegalPerHundredMeters: 384,
    },
    {
      id: "volatus",
      name: "ヴォラタス",
      seats: 4,
      passengers: 3,
      callFee: 6000,
      perHundredMeters: 320,
      illegalCallFee: 18000,
      illegalPerHundredMeters: 960,
      note: "空を飛びます。渋滞も地形も関係ありません",
    },
  ],
  fare: 0,
  distance: 0,
  debt: 0,
  refundAmount: 1500,
  illegal: false,
  illegalMultiplier: 3,
  waitSecondsLeft: 60,
  pendingDestination: "リージョン・スクエア",
  estimatedFare: 3200,
  breakdown: null,
  paidFrom: "cash",
  message: null,
};

export function getBrowserMock(eventName: string, data: unknown = {}): any {
if (eventName === "getVehicles") {
  return [
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "sultan",
      model: "sultan",
      name: "サルタン",
      plate: "TEST 777",
      state: 1,
      garage: "Motel Parking",
      fuel: 85,
      engine: 950,
      body: 990
    },
    {
      vehicle: "t20",
      model: "t20",
      name: "T20 (スーパーカー)",
      plate: "SPEEDY 1",
      state: 0,
      garage: "",
      fuel: 60,
      engine: 850,
      body: 700
    },
    {
      vehicle: "elegy",
      model: "elegy",
      name: "エレジー RH8",
      plate: "WRECK 01",
      state: 2,
      garage: "bti_insurance",
      fuel: 0,
      engine: 0,
      body: 0,
      vehicleType: "automobile",
      deliveryMode: "flatbed",
      deliveryLabel: "レッカー車で配送します",
      deliveryButtonLabel: "レッカー手配",
    },
    {
      vehicle: "invalidmodelname",
      model: "invalidmodelname",
      name: "アドオン車両 (画像なし)",
      plate: "NO IMAGE",
      state: 2,
      garage: "sapcounsel",
      fuel: 100,
      engine: 1000,
      body: 1000
    }
  ] as any;
} else if (eventName === "getGuildVehicles") {
  // ギルドのタブ（陸上と船・航空機を1つの一覧にまとめる）の見本
  return {
    inGuild: true,
    vehicles: [
      {
        id: 901,
        vehicle: "sultan",
        model: "sultan",
        name: "サルタン",
        plate: "GUILD 01",
        state: 1,
        garage: "Legion Square",
        fuel: 82,
        engine: 940,
        body: 970,
        vehicleType: "automobile",
        deliveryMode: "flatbed",
        deliveryLabel: "レッカー車で配送します",
        deliveryButtonLabel: "レッカー手配",
      },
      {
        id: 902,
        vehicle: "dinghy",
        model: "dinghy",
        name: "ディンギー",
        plate: "GUILD 02",
        state: 1,
        garage: "Paleto Cove",
        fuel: 70,
        engine: 900,
        body: 930,
        vehicleType: "boat",
        deliveryMode: "marina",
        deliveryLabel: "マリーナへ配送します",
        deliveryButtonLabel: "マリーナ手配",
      },
      {
        id: 903,
        vehicle: "frogger",
        model: "frogger",
        name: "フロガー",
        plate: "GUILD 03",
        state: 0,
        garage: "",
        fuel: 95,
        engine: 1000,
        body: 1000,
        vehicleType: "heli",
        deliveryMode: "airfield",
        deliveryLabel: "発着場へ配送します",
        deliveryButtonLabel: "発着場手配",
      }
    ],
  } as any;
} else if (eventName === "getWrecks") {
  return {
    wrecks: mockInsuranceWrecks.map((w) => ({ ...w })),
    error: null,
    message: null,
  } as any;
} else if (eventName === "restoreWreck") {
  const payload = data as { vehicleId?: number };
  const id = Number(payload?.vehicleId);
  mockInsuranceWrecks = mockInsuranceWrecks.filter((w) => w.vehicleId !== id);
  return { success: true, reason: null } as any;
} else if (eventName === "trackVehicle") {
  return { success: true, message: "位置追跡を設定しました (ブラウザデモ)" } as any;
} else if (eventName === "requestTow") {
  return { success: true, message: "レッカー車を要請しました (ブラウザデモ)" } as any;
} else if (eventName === "getWalletBalance") {
  return { cash: 15200, bank: 345000 } as any;
} else if (eventName === "getWalletHistory") {
  const now = new Date();
  const d = (dayOffset: number, h: number, m: number) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - dayOffset);
    dt.setHours(h, m, 0, 0);
    return dt.toISOString();
  };
  return [
    { id: 1, isOutgoing: false, targetName: "田中 一郎", message: "送金", amount: 25000, date: d(0, 14, 32), txNumber: "#1042" },
    { id: 2, isOutgoing: true, targetName: "佐藤 花子", message: "送金", amount: 8000, date: d(0, 11, 5), txNumber: "#1041" },
    { id: 3, isOutgoing: true, targetName: null, message: "ATM引き出し", amount: 50000, date: d(0, 9, 18), txNumber: null },
    { id: 4, isOutgoing: false, targetName: "給与", message: "入金", amount: 120000, date: d(1, 18, 0), txNumber: "#1039" },
    { id: 5, isOutgoing: true, targetName: "山田 太郎", message: "送金", amount: 15000, date: d(1, 12, 44), txNumber: "#1038" },
    { id: 6, isOutgoing: false, targetName: "鈴木 次郎", message: "送金", amount: 3200, date: d(3, 20, 11), txNumber: "#1035" },
    { id: 7, isOutgoing: true, targetName: null, message: "銀行預け入れ", amount: 40000, date: d(5, 15, 30), txNumber: null }
  ] as any;
} else if (eventName === "transferMoney") {
  return { success: true, message: "送金に成功しました (ブラウザデモ)" } as any;
} else if (eventName === "getTransferTargetPreview") {
  const targetId = (data as any)?.targetId;
  if (!targetId || targetId === 999) {
    return null as any;
  }
  return { name: "山田 太郎", avatar: "" } as any;
} else if (eventName === "getCryptoPrices") {
  const coin = (data as any).coinName;
  let mockPrices = [];
  if (coin === "waho") {
    mockPrices = [
      { price: 1000, timestamp: "" },
      { price: 800, timestamp: "" },
      { price: 1200, timestamp: "" },
      { price: 600, timestamp: "" },
      { price: 300, timestamp: "" },
      { price: 455, timestamp: "" }
    ];
  } else if (coin === "hokkyoku") {
    mockPrices = [
      { price: 1000, timestamp: "" },
      { price: 1020, timestamp: "" },
      { price: 980, timestamp: "" },
      { price: 1050, timestamp: "" },
      { price: 1010, timestamp: "" },
      { price: 1080, timestamp: "" }
    ];
  } else {
    mockPrices = [
      { price: 1000, timestamp: "" },
      { price: 1005, timestamp: "" },
      { price: 1002, timestamp: "" },
      { price: 1008, timestamp: "" },
      { price: 1006, timestamp: "" },
      { price: 1012, timestamp: "" }
    ];
  }
  return mockPrices as any;
} else if (eventName === "getCryptoPortfolio") {
  return {
    waho: { amount: 15, avgPrice: 620 },
    hokkyoku: { amount: 50, avgPrice: 1005 },
    dainagon: { amount: 120, avgPrice: 1010 }
  } as any;
} else if (eventName === "getCryptoBalance") {
  return { crypto: 12500, bank: 345000, secondsRemaining: 180 } as any;
} else if (eventName === "tradeCrypto") {
  const d = data as any;
  return {
    success: true,
    data: {
      action: d.action,
      coin: d.coinName,
      amount: Math.floor(Number(d.amount) || 0),
      price: 455,
      total: 455 * Math.floor(Number(d.amount) || 0),
      avgPrice: 455,
      realized: 120.5,
      holding: 20
    }
  } as any;
} else if (eventName === "exchangeCrypto") {
  const d = data as any;
  return {
    success: true,
    data: { direction: d.direction, amount: Math.floor(Number(d.amount) || 0) }
  } as any;
} else if (eventName === "getNotifications") {
  return [
    {
      id: 1001,
      app: "ウォレット",
      appId: "wallet",
      title: "入金がありました",
      message: "$1,000 を受け取りました",
      icon: "cash",
      iconColor: "text-green-500",
      isRead: false,
      createdAt: "2026-07-01 09:41:00"
    },
    {
      id: 1002,
      app: "レッカー",
      appId: null,
      title: "到着予定",
      message: "レッカー車が現場に向かっています",
      icon: "car",
      iconColor: "text-orange-500",
      isRead: false,
      createdAt: "2026-07-01 09:35:00"
    }
  ] as any;
} else if (
  eventName === "markNotificationRead" ||
  eventName === "markAllNotificationsRead" ||
  eventName === "clearNotifications"
) {
  return { success: true } as any;
} else if (eventName === "getPhoneData") {
  return {
    settings: {},
    phone: {
      theme: "dark",
      volume: 50,
      locale: "ja",
      wallpaperUrl: "",
      scale: 1.0,
      ownNumber: "555-0199",
      ownName: "デモユーザー",
      avatar: ""
    },
    contacts: [
      {
        id: 1,
        name: "山田 太郎",
        number: "555-1234",
        avatar: ""
      },
      {
        id: 2,
        name: "佐藤 花子",
        number: "555-5678",
        avatar: ""
      }
    ]
  } as any;
} else if (eventName === "getNotes") {
  return [
    {
      id: 1,
      title: "買い物リスト",
      content: "牛乳\nパン\n卵\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆\nコーヒー豆",
      pinned: 1,
      updated_at: "2026-07-02 09:12"
    },
    {
      id: 2,
      title: "アイデアメモ",
      content: "新しいビジネスの企画について。まずは市場調査から始める。",
      pinned: 0,
      updated_at: "2026-07-01 21:40"
    }
  ] as any;
} else if (
  eventName === "createNote" ||
  eventName === "updateNote"
) {
  const d = data as any;
  return {
    success: true,
    result: {
      id: d.id || Math.floor(Math.random() * 100000),
      title: d.title || "",
      content: d.content || "",
      pinned: 0,
      updated_at: "2026-07-02 10:00"
    }
  } as any;
} else if (
  eventName === "deleteNote" ||
  eventName === "toggleNotePin" ||
  eventName === "deleteReminder" ||
  eventName === "toggleReminderComplete"
) {
  return { success: true } as any;
} else if (eventName === "getReminders") {
  return [
    {
      id: 1,
      title: "銀行へ行く",
      notes: "ローンの相談\nq\nq\nq\nq\nq\nq\n\qn\qn\nq\nq\qn\qn\q\nq",
      is_completed: 0,
      remind_at: "2026-07-02T15:00"
    },
    {
      id: 2,
      title: "車の修理を予約",
      notes: "",
      is_completed: 0,
      remind_at: "2026-06-30T10:00"
    },
    {
      id: 3,
      title: "家賃の支払い",
      notes: "",
      is_completed: 1,
      remind_at: "2026-07-01T09:00"
    }
  ] as any;
} else if (
  eventName === "createReminder" ||
  eventName === "updateReminder"
) {
  const d = data as any;
  return {
    success: true,
    result: {
      id: d.id || Math.floor(Math.random() * 100000),
      title: d.title || "",
      notes: d.notes || "",
      is_completed: 0,
      remind_at: d.remindAt || ""
    }
  } as any;
} else if (eventName === "getPhotos") {
  return [
    {
      id: 1,
      url: "https://placehold.co/600x400/222/fff?text=Photo",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    },
    {
      id: 2,
      url: "https://placehold.co/600x400/222/fff?text=Photoa",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 3,
      url: "https://placehold.co/600x400/222/fff?text=Photov",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 4,
      url: "https://placehold.co/600x400/222/fff?text=Photoc",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 5,
      url: "https://placehold.co/600x400/222/fff?text=Photod",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 6,
      url: "https://placehold.co/600x400/222/fff?text=Photoe",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 7,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 8,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 9,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 10,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 11,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 12,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 13,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 14,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 15,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 16,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 17,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 18,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 19,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 20,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 21,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }, {
      id: 22,
      url: "https://placehold.co/600x400/222/fff?text=Photof",
      location: "Vinewood Blvd & Portola Dr",
      created_at: "2026-07-01 10:00:00"
    }
  ] as any;
} else if (eventName === "deletePhoto") {
  return { success: true } as any;
} else if (eventName === "startCamera") {
  // ブラウザ環境ではゲームカメラを起動できないため何もしない
  return {} as any;
} else if (eventName === "getVideos") {
  return [] as any;
} else if (
  eventName === "cameraPreviewStart" ||
  eventName === "cameraPreviewStop" ||
  eventName === "cameraCapturePhoto" ||
  eventName === "cameraUploadCropped" ||
  eventName === "videoUploadBase64"
) {
  // ブラウザ環境ではゲーム画面のスクリーンショット撮影ができないため何もしない
  return {} as any;
} else if (eventName === "videoRecordBegin") {
  return { location: "Vinewood Blvd & Portola Dr (ブラウザデモ)" } as any;
} else if (eventName === "cameraSetFacing") {
  return { success: true, facing: (data as any)?.facing ?? "back" } as any;
} else if (eventName === "cameraToggleFlash") {
  return { flash: true } as any;
} else if (eventName === "toggleFlashlight") {
  return { on: true } as any;
} else if (eventName === "getTweets") {
  const scope = (data as any)?.scope;
  const mockTweets = [
    {
      id: 3,
      publicId: "00000000-0000-0000-0000-000000000003",
      citizenid: "DEMO001",
      authorName: "デモユーザー",
      authorId: "demo123",
      authorAvatar: "",
      content: "ぴよったー、はじめました🐣 #デビュー",
      imageUrl: "https://placehold.co/600x338/38bdf8/fff?text=Piyotter",
      mediaType: "image",
      replyToId: null,
      replyCount: 1,
      likeCount: 400,
      retweetCount: 0,
      impressionCount: 12,
      createdAt: "2026-07-03 10:15:00",
      isLiked: false,
      isRetweeted: false,
      isMine: true,
    },
    {
      id: 2,
      publicId: "00000000-0000-0000-0000-000000000002",
      citizenid: "DEMO777",
      authorName: "山田 太郎",
      authorId: "yamada777",
      authorAvatar: "",
      content: "@デモユーザー ようこそ！みんなで#ぴよったー 盛り上げよう",
      imageUrl: null,
      mediaType: null,
      replyToId: null,
      replyCount: 0,
      likeCount: 1,
      retweetCount: 2,
      impressionCount: 6,
      createdAt: "2026-07-03 09:50:00",
      isLiked: true,
      isRetweeted: false,
      isMine: false,
    },
    {
      id: 1,
      publicId: "00000000-0000-0000-0000-000000000001",
      citizenid: "DEMO777",
      authorName: "山田 太郎",
      authorId: "yamada777",
      authorAvatar: "",
      content: "今日の空、めちゃくちゃきれいだった #空 #写真",
      imageUrl: "https://placehold.co/600x338/60a5fa/fff?text=Sky",
      mediaType: "image",
      replyToId: null,
      replyCount: 0,
      likeCount: 2,
      retweetCount: 1,
      impressionCount: 20,
      createdAt: "2026-07-02 18:20:00",
      isLiked: false,
      isRetweeted: true,
      isMine: false,
    },
    {
      id: 4,
      publicId: "00000000-0000-0000-0000-000000000004",
      citizenid: "DEMO001",
      authorName: "デモユーザー",
      authorId: "demo123",
      authorAvatar: "",
      content: "これはいい写真！",
      imageUrl: null,
      mediaType: null,
      replyToId: null,
      quoteTweetId: 1,
      quotedTweet: {
        id: 1,
        authorName: "山田 太郎",
        authorId: "yamada777",
        authorAvatar: "",
        content: "今日の空、めちゃくちゃきれいだった #空 #写真",
        imageUrl: "https://placehold.co/600x338/60a5fa/fff?text=Sky",
        mediaType: "image",
        createdAt: "2026-07-02 18:20:00",
      },
      replyCount: 0,
      likeCount: 3,
      retweetCount: 0,
      impressionCount: 8,
      createdAt: "2026-07-03 11:00:00",
      isLiked: false,
      isRetweeted: false,
      isMine: true,
    },
  ];
  if (scope === "profile") {
    const citizenid = (data as any)?.citizenid;
    return {
      tweets: citizenid
        ? mockTweets.filter((t) => t.citizenid === citizenid)
        : mockTweets.filter((t) => t.isMine),
    } as any;
  }
  if (scope === "search") {
    const keyword = ((data as any)?.keyword || "").replace(/^#/, "");
    return {
      tweets: mockTweets.filter((t) => t.content.includes(keyword)),
    } as any;
  }
  return { tweets: mockTweets } as any;
} else if (eventName === "getTweetDetail") {
  return {
    tweet: {
      id: (data as any)?.tweetId || 1,
      publicId: "00000000-0000-0000-0000-000000000001",
      citizenid: "DEMO777",
      authorName: "山田 太郎",
      authorId: "yamada777",
      authorAvatar: "",
      content: "今日の空、めちゃくちゃきれいだった #空 #写真",
      imageUrl: "https://placehold.co/600x338/60a5fa/fff?text=Sky",
      mediaType: "image",
      replyToId: null,
      replyCount: 1,
      likeCount: 2,
      retweetCount: 1,
      impressionCount: 20,
      createdAt: "2026-07-02 18:20:00",
      isLiked: false,
      isRetweeted: false,
      isMine: false,
    },
    replies: [
      {
        id: 3,
        publicId: "00000000-0000-0000-0000-000000000003",
        citizenid: "DEMO001",
        authorName: "デモユーザー",
        authorId: "demo123",
        authorAvatar: "",
        content: "いいですね！どこで撮ったんですか？",
        imageUrl: null,
        mediaType: null,
        replyToId: (data as any)?.tweetId || 1,
        replyCount: 0,
        likeCount: 0,
        retweetCount: 0,
        impressionCount: 3,
        createdAt: "2026-07-02 18:40:00",
        isLiked: false,
        isRetweeted: false,
        isMine: true,
      },
    ],
  } as any;
} else if (eventName === "postTweet") {
  const d = data as any;
  return {
    success: true,
    result: {
      id: Math.floor(Math.random() * 100000),
      publicId: crypto.randomUUID(),
      citizenid: "DEMO001",
      authorName: "デモユーザー",
      authorId: "demo123",
      authorAvatar: "",
      content: d.content || "",
      imageUrl: d.imageUrl || null,
      mediaType: d.imageUrl ? detectDmMediaType(d.imageUrl) : null,
      replyToId: d.replyToId || null,
      quoteTweetId: d.quoteTweetId || null,
      quotedTweet: null,
      replyCount: 0,
      likeCount: 0,
      retweetCount: 0,
      impressionCount: 0,
      createdAt: "2026-07-03 12:00:00",
      isLiked: false,
      isRetweeted: false,
      isMine: true,
    },
  } as any;
} else if (eventName === "toggleLike") {
  return { success: true, result: { liked: true, likeCount: 1 } } as any;
} else if (eventName === "toggleRetweet") {
  return { success: true, result: { retweeted: true, retweetCount: 1 } } as any;
} else if (eventName === "deleteTweet") {
  return { success: true } as any;
} else if (eventName === "getTweetActivities") {
  return [
    {
      id: 1,
      type: "reply",
      tweetId: 1,
      actorName: "デモユーザー",
      actorAvatar: "",
      isRead: false,
      createdAt: "2026-07-02 18:40:00",
      ismine: true
    },
    {
      id: 2,
      type: "like",
      tweetId: 3,
      actorName: "山田 太郎",
      actorAvatar: "",
      isRead: true,
      createdAt: "2026-07-03 10:20:00",
    },
  ] as any;
} else if (eventName === "markTweetActivitiesRead") {
  return {} as any;
} else if (eventName === "getTrendingHashtags") {
  return [
    { tag: "ぴよったー", count: 12 },
    { tag: "空", count: 5 },
    { tag: "デビュー", count: 2 },
  ] as any;
} else if (eventName === "getAiTrends") {
  return [
    { topic: "空の写真", summary: "きれいな空の写真投稿が話題" },
    { topic: "新規デビュー", summary: "新しくぴよったーを始める人が増加中" },
  ] as any;
} else if (eventName === "getPiyotterProfile") {
  // localStorage に mock_piyotter_no_account を設定するとアカウント作成画面の動作確認ができる
  if (!(data as any)?.citizenid && window.localStorage.getItem("mock_piyotter_no_account")) {
    return null as any;
  }
  return {
    id: (data as any)?.citizenid ? "yamada777" : "demo123",
    username: (data as any)?.citizenid ? "山田 太郎" : "デモユーザー",
    avatarUrl: "",
    bio: "ブラウザ開発モードのプロフィール",
    postCount: 3,
    isMine: !(data as any)?.citizenid,
  } as any;
} else if (eventName === "createPiyotterAccount") {
  const d = data as any;
  window.localStorage.removeItem("mock_piyotter_no_account");
  return {
    success: true,
    result: {
      id: d?.id || "demo123",
      username: d?.username || "デモユーザー",
      avatarUrl: d?.avatarUrl || "",
      bio: null,
      postCount: 0,
      isMine: true,
    },
  } as any;
} else if (eventName === "updatePiyotterProfile") {
  return { success: true } as any;
} else if (eventName === "getPiyotterConversations") {
  return [
    {
      id: 101,
      partnerCitizenid: "DEMO777",
      partnerName: "山田 太郎",
      partnerId: "yamada777",
      partnerAvatar: "",
      unreadCount: 1,
      lastMessage: {
        id: 1,
        conversationId: 101,
        senderCitizenid: "DEMO777",
        content: "今度DMで写真送るね",
        mediaUrl: null,
        mediaType: null,
        createdAt: "2026-07-04 09:00:00",
        isMine: false,
      },
    },
  ] as any;
} else if (eventName === "getPiyotterDmMessages") {
  const conversationId = (data as any)?.conversationId ?? 101;
  return {
    messages: [
      {
        id: 1,
        conversationId,
        senderCitizenid: "DEMO001",
        content: "はじめまして！",
        mediaUrl: null,
        mediaType: null,
        createdAt: "2026-07-04 08:55:00",
        isMine: true,
      },
      {
        id: 2,
        conversationId,
        senderCitizenid: "DEMO777",
        content: "今度DMで写真送るね",
        mediaUrl: null,
        mediaType: null,
        createdAt: "2026-07-04 09:00:00",
        isMine: false,
      },
    ],
    hasMore: false,
  } as any;
} else if (eventName === "sendPiyotterDm") {
  const d = data as any;
  return {
    success: true,
    result: {
      id: Math.floor(Math.random() * 100000),
      conversationId: d?.conversationId,
      senderCitizenid: "DEMO001",
      content: d?.content || "",
      mediaUrl: d?.mediaUrl || null,
      mediaType: d?.mediaType || null,
      createdAt: "2026-07-04 12:00:00",
      isMine: true,
    },
  } as any;
} else if (eventName === "startPiyotterDm") {
  const citizenid = (data as any)?.citizenid || "DEMO777";
  return {
    success: true,
    result: {
      id: 101,
      partnerCitizenid: citizenid,
      partnerName: citizenid === "DEMO777" ? "山田 太郎" : "不明なユーザー",
      partnerId: citizenid === "DEMO777" ? "yamada777" : null,
      partnerAvatar: "",
      unreadCount: 0,
      lastMessage: null,
    },
  } as any;
} else if (eventName === "leavePiyotterDm") {
  return { success: true } as any;
} else if (eventName === "getConversations") {
  return [
    {
      id: 1,
      isGroup: false,
      name: "山田 太郎",
      avatar: "",
      members: [
        { citizenid: "DEMO001", name: "デモユーザー", number: "555-0199", avatar: "", isSelf: true, isOnline: true },
        { citizenid: "DEMO777", name: "山田 太郎", number: "555-1234", avatar: "", isSelf: false, isOnline: true },
      ],
      unreadCount: 2,
      lastMessage: {
        id: 12,
        conversationId: 1,
        senderCitizenid: "DEMO777",
        senderName: "山田 太郎",
        content: "了解！あとで写真送るね",
        mediaUrl: null,
        mediaType: null,
        createdAt: "2026-07-03 12:30:00",
        isMine: false,
      },
      isOnline: true,
    },
    {
      id: 2,
      isGroup: true,
      name: mockGroupNames[2] || "釣り仲間",
      avatar: null,
      members: [
        { citizenid: "DEMO001", name: "デモユーザー", number: "555-0199", avatar: "", isSelf: true, isOnline: true },
        { citizenid: "DEMO777", name: "山田 太郎", number: "555-1234", avatar: "", isSelf: false, isOnline: true },
        { citizenid: "DEMO888", name: "佐藤 花子", number: "555-5678", avatar: "", isSelf: false, isOnline: false },
      ],
      unreadCount: 0,
      lastMessage: {
        id: 20,
        conversationId: 2,
        senderCitizenid: "DEMO888",
        senderName: "佐藤 花子",
        content: "",
        mediaUrl: "https://placehold.co/600x400/60a5fa/fff?text=Fish",
        mediaType: "image",
        createdAt: "2026-07-02 21:05:00",
        isMine: false,
      },
      isOnline: true,
    },
  ] as any;
} else if (eventName === "getChatMessages") {
  const convId = (data as any)?.conversationId || 1;
  return {
    messages: [
      {
        id: 10,
        conversationId: convId,
        senderCitizenid: "DEMO001",
        senderName: "デモユーザー",
        content: "おつかれ！今日空いてる？",
        mediaUrl: null,
        mediaType: null,
        createdAt: "2026-07-02 18:00:00",
        isMine: true,
      },
      {
        id: 11,
        conversationId: convId,
        senderCitizenid: "DEMO777",
        senderName: "山田 太郎",
        content: "空いてるよ〜。海行かない？",
        mediaUrl: null,
        mediaType: null,
        createdAt: "2026-07-02 18:05:00",
        isMine: false,
      },
      {
        id: 12,
        conversationId: convId,
        senderCitizenid: "DEMO777",
        senderName: "山田 太郎",
        content: "この前の場所こんな感じだった",
        mediaUrl: "https://placehold.co/600x400/60a5fa/fff?text=Beach",
        mediaType: "image",
        createdAt: "2026-07-03 12:30:00",
        isMine: false,
      },
    ],
    hasMore: true,
  } as any;
} else if (eventName === "sendChatMessage") {
  const d = data as any;
  return {
    success: true,
    result: {
      id: Math.floor(Math.random() * 100000),
      conversationId: d.conversationId,
      senderCitizenid: "DEMO001",
      senderName: "デモユーザー",
      content: d.content || "",
      mediaUrl: d.mediaUrl || null,
      mediaType: d.mediaType || null,
      createdAt: "2026-07-03 12:45:00",
      isMine: true,
    },
  } as any;
} else if (eventName === "startDM") {
  return {
    success: true,
    result: {
      id: 1,
      isGroup: false,
      name: "山田 太郎",
      avatar: "",
      members: [
        { citizenid: "DEMO001", name: "デモユーザー", number: "555-0199", avatar: "", isSelf: true, isOnline: true },
        { citizenid: "DEMO777", name: "山田 太郎", number: "555-1234", avatar: "", isSelf: false, isOnline: true },
      ],
      unreadCount: 0,
      lastMessage: null,
      isOnline: true,
    },
  } as any;
} else if (eventName === "createGroupChat") {
  const d = data as any;
  return {
    success: true,
    result: {
      id: 99,
      isGroup: true,
      name: d.name || "グループ",
      avatar: null,
      members: [
        { citizenid: "DEMO001", name: "デモユーザー", number: "555-0199", avatar: "", isSelf: true, isOnline: true },
        { citizenid: "DEMO777", name: "山田 太郎", number: "555-1234", avatar: "", isSelf: false, isOnline: false },
      ],
      unreadCount: 0,
      lastMessage: null,
      isOnline: false,
    },
  } as any;
} else if (eventName === "renameGroupChat") {
  const d = data as any;
  const conversationId = Number(d?.conversationId);
  const name = typeof d?.name === "string" ? d.name.trim() : "";
  if (!name) {
    return { success: false, result: "グループ名を入力してください" } as any;
  }
  if ([...name].length > 50) {
    return {
      success: false,
      result: "グループ名は50文字以内で入力してください",
    } as any;
  }
  if (conversationId === 1) {
    return { success: false, result: "グループの会話ではありません" } as any;
  }
  mockGroupNames[conversationId] = name;
  return {
    success: true,
    result: {
      conversationId,
      name,
      message: {
        id: Math.floor(Math.random() * 100000),
        conversationId,
        senderCitizenid: "DEMO001",
        senderName: "デモユーザー",
        content: `デモユーザーさんがグループ名を「${name}」に変更しました`,
        mediaUrl: null,
        mediaType: null,
        createdAt: "2026-07-04 12:00:00",
        isMine: true,
      },
    },
  } as any;
} else if (eventName === "leaveChat") {
  return { success: true } as any;
} else if (eventName === "getChatPresence") {
  return [
    { citizenid: "DEMO001", isOnline: true },
    { citizenid: "DEMO777", isOnline: Math.random() > 0.3 },
    { citizenid: "DEMO888", isOnline: false },
  ] as any;
} else if (eventName === "markChatRead") {
  return {} as any;
} else if (eventName === "getEventProviders") {
  return [
    { resource: "bti-lsheist", label: "LS強盗 (ブラウザデモ)" },
    { resource: "bti-trainheist", label: "走行列車ハイジャック (ブラウザデモ)" },
  ] as any;
} else if (eventName === "getActiveEvent") {
  if (window.localStorage.getItem("mock_no_active_heist")) {
    return null as any;
  }
  return {
    eventLabel: "LS強盗 (ブラウザデモ)",
    subtitleLabel: "オバレージ・ツーリズモ (LSHEI 01)",
    noteLabel: "売却先: 中古車回収ショップ",
  } as any;
} else if (eventName === "cancelEvent") {
  return { success: true } as any;
} else if (eventName === "getCrewStatus") {
  // localStorage に mock_show_crew_invite を設定すると招待受信画面の動作確認ができる
  if (!mockCrewState.inCrew && window.localStorage.getItem("mock_show_crew_invite")) {
    return { inCrew: false, invite: { leaderName: "山田 太郎", label: "LS強盗" } } as any;
  }
  return JSON.parse(JSON.stringify(mockCrewState)) as any;
} else if (eventName === "getAirDropTargets") {
  // AirDropの送信先候補。クルー招待の getNearbyPlayers とは形が違う
  return [
    { serverId: 2, name: "山田 太郎" },
    { serverId: 3, name: "佐藤 花子" }
  ] as any;
} else if (eventName === "getNearbyPlayers") {
  // クルー招待の候補。id / name / number
  return [
    { id: 2, name: "山田 太郎", number: "555-0301" },
    { id: 3, name: "佐藤 花子", number: "555-0302" }
  ] as any;
} else if (eventName === "airdropContact") {
  return { success: true } as any;
} else if (eventName === "inviteCrewMember") {
  mockCrewState = {
    inCrew: true,
    isLeader: true,
    active: false,
    label: "LS強盗",
    memberCount: 2,
    maxCrewSize: 5,
    members: [
      { id: 1, name: "デモユーザー", isLeader: true, status: null },
      { id: (data as any)?.targetId, name: "招待した仲間 (ブラウザデモ)", isLeader: false, status: null }
    ],
    invite: null
  };
  return { success: true, message: "招待を送信しました。(ブラウザデモ)" } as any;
} else if (eventName === "respondCrewInvite") {
  if ((data as any)?.accept) {
    mockCrewState = {
      inCrew: true,
      isLeader: false,
      active: false,
      label: "LS強盗",
      memberCount: 2,
      maxCrewSize: 5,
      members: [
        { id: 99, name: "リーダー (ブラウザデモ)", isLeader: true, status: null },
        { id: 1, name: "デモユーザー", isLeader: false, status: null }
      ],
      invite: null
    };
  } else {
    mockCrewState = { inCrew: false, invite: null };
  }
  return { success: true } as any;
} else if (eventName === "leaveCrew") {
  mockCrewState = { inCrew: false, invite: null };
  return { success: true } as any;
} else if (eventName === "getVehicleSignal") {
  if (window.localStorage.getItem("mock_no_active_heist")) {
    return { active: false } as any;
  }
  // ブラウザデモでは呼ぶたびに距離が縮まっていく擬似的な信号強度を返す
  mockSignalDistance = Math.max(5, mockSignalDistance - 12);
  const strength =
    mockSignalDistance < 10 ? 5 :
    mockSignalDistance < 25 ? 4 :
    mockSignalDistance < 50 ? 3 :
    mockSignalDistance < 90 ? 2 :
    mockSignalDistance < 150 ? 1 : 0;

  // localStorage に mock_tracker_mode="manual"|"auto"|"jammer" を設定すると、
  // TitanHackのハッキングボタン/自動進捗表示/ジャマー画面の動作確認ができる。
  // 撮影用: ?app=tracker&mode=jammer（&jammer=running|dead は JammerPanel 側）
  const trackerMode =
    window.localStorage.getItem("mock_tracker_mode") ||
    new URLSearchParams(window.location.search).get("mode");
  if (trackerMode === "jammer") {
    return { active: true, mode: "jammer" } as any;
  }
  if (trackerMode === "manual") {
    return {
      active: true,
      label: "タイタン（追跡機） (ブラウザデモ)",
      distance: mockSignalDistance,
      strength: Math.min(5, strength),
      mode: "manual",
      canHack: mockSignalDistance < 35,
    } as any;
  }
  if (trackerMode === "auto") {
    mockAutoHackProgress = Math.min(1, mockAutoHackProgress + (mockSignalDistance < 35 ? 0.2 : 0));
    return {
      active: true,
      label: "タイタン（追跡機） (ブラウザデモ)",
      distance: mockSignalDistance,
      strength: Math.min(5, strength),
      mode: "auto",
      progress: mockAutoHackProgress,
    } as any;
  }

  return {
    active: true,
    label: "オバレージ・ツーリズモ (ブラウザデモ)",
    plate: "LSHEI 01",
    distance: mockSignalDistance,
    strength: Math.min(5, strength + (window.localStorage.getItem("mock_scouted") ? 1 : 0)),
    scouted: !!window.localStorage.getItem("mock_scouted")
  } as any;
} else if (eventName === "startTrackerHack") {
  return { success: true } as any;
} else if (
  eventName === "jammerStart" ||
  eventName === "jammerHeartbeat" ||
  eventName === "jammerStop"
) {
  return { ok: true } as any;
} else if (eventName === "getCityState") {
  // ブラウザデモ用モック: 治安がじわじわ悪化している状態
  const now = Date.now();
  const history = Array.from({ length: 24 }, (_, i) => ({
    security: 0.62 - i * 0.006 + Math.sin(i / 3) * 0.015,
    economy: 0.28 + Math.sin(i / 4) * 0.08,
    underworld: 0.12 + i * 0.004,
    at: new Date(now - (24 - i) * 24 * 60000).toISOString().slice(0, 19).replace("T", " "),
  }));
  return {
    available: true,
    security: history[history.length - 1].security,
    economy: history[history.length - 1].economy,
    underworld: history[history.length - 1].underworld,
    updatedAt: history[history.length - 1].at,
    target: { security: 0.41, economy: 0.35, underworld: 0.24 },
    textDelta: -0.012,
    windowSec: 2880,
    breakdown: [
      { statId: "aipolice.event", public: 4, stealth: 0 },
      { statId: "mining.trade", public: 3, stealth: 0 },
      { statId: "lsheist.sell", public: 1, stealth: 2 },
      { statId: "aiems.revive", public: 1, stealth: 0 },
    ],
    history,
    events: [
      { id: 4, stat_id: "aipolice.event", citizenid: "ABC12345", amount: 1, is_public: 1, claimed_by: "ABC12345", created_at: history[23].at },
      { id: 3, stat_id: "lsheist.sell", citizenid: "ABC12345", amount: 1, is_public: 0, claimed_by: null, created_at: history[20].at },
      { id: 2, stat_id: "mining.trade", citizenid: "XYZ98765", amount: 3, is_public: 1, claimed_by: null, created_at: history[16].at },
      { id: 1, stat_id: "aiems.revive", citizenid: "XYZ98765", amount: 1, is_public: 1, claimed_by: null, created_at: history[8].at },
    ],
  } as unknown as Record<string, unknown>;
} else if (eventName === "getGoals") {
  return {
    overall: { percent: 38.0, completedCount: 2, totalCount: 7 },
    recommended: ["lsheist_sell_5", "chop_dismantle_10"],
    categories: [
      {
        id: "lsheist",
        label: "LS強盗",
        icon: "car-sport",
        color: "#f59e0b",
        percent: 45.0,
        completedCount: 1,
        totalCount: 4
      },
      {
        id: "underworld",
        label: "裏稼業",
        icon: "skull",
        color: "#7c3aed",
        percent: 20.0,
        completedCount: 0,
        totalCount: 2
      }
    ],
    goals: [
      {
        id: "lsheist_first_sell",
        category: "lsheist",
        scope: "personal",
        ladderId: "lsheist_sell",
        target: 1,
        progress: 1,
        percent: 100,
        completed: true,
        rewarded: true,
        locked: false,
        pinned: false,
        label: "初めての闇取引",
        description: "LS強盗で車両を1台売却する",
        hintPage: "robbery_advanced",
        reward: { type: "money", account: "cash", amount: 5000, label: "現金" }
      },
      {
        id: "lsheist_sell_5",
        category: "lsheist",
        scope: "personal",
        ladderId: "lsheist_sell",
        target: 5,
        progress: 2,
        percent: 40,
        completed: false,
        locked: false,
        pinned: true,
        pinSort: 0,
        label: "常連のバイヤー",
        description: "LS強盗で累計5台売却する",
        hintPage: "robbery_advanced",
        reward: { type: "item", item: "ls_carmeet_ticket", amount: 1, label: "LSカーミート チケット" }
      },
      {
        id: "lsheist_sell_10",
        category: "lsheist",
        scope: "personal",
        ladderId: "lsheist_sell",
        target: 10,
        progress: 2,
        percent: 20,
        completed: false,
        locked: false,
        pinned: false,
        label: "解体屋の信頼",
        description: "LS強盗で累計10台売却する",
        hintPage: "robbery_advanced",
        reward: { type: "money", amount: 15000, account: "bank", kind: "vehicle", model: "kuruma", label: "Kuruma", pool: "A" }
      },
      {
        id: "city_sell_total_20",
        category: "lsheist",
        scope: "shared",
        target: 20,
        progress: 9,
        percent: 45,
        completed: false,
        locked: false,
        label: "街の裏経済",
        description: "サーバー全体でLS強盗の車両を累計20台売却する",
        hintPage: "robbery_advanced",
        reward: { type: "money", account: "bank", amount: 20000, label: "銀行" },
        myContribution: 2,
        contributors: [
          { name: "ピヨ太郎 (デモ)", amount: 4 },
          { name: "ピヨ次郎 (デモ)", amount: 3 },
          { name: "デモユーザー", amount: 2 }
        ]
      },
      {
        id: "lsheist_tier2",
        category: "lsheist",
        scope: "personal",
        target: 1,
        progress: 0,
        percent: 0,
        completed: false,
        locked: true,
        label: "???",
        description: "???",
        reward: null
      },
      {
        id: "chop_dismantle_10",
        category: "underworld",
        scope: "personal",
        ladderId: "chop_dismantle",
        target: 10,
        progress: 4,
        percent: 40,
        completed: false,
        locked: false,
        pinned: false,
        label: "車両解体 ×10",
        description: "車両を累計10台解体する",
        hintPage: "econ_chopshop",
        reward: { type: "money", account: "bank", amount: 12000, label: "銀行" }
      },
      {
        id: "chop_dismantle_25",
        category: "underworld",
        scope: "personal",
        ladderId: "chop_dismantle",
        target: 25,
        progress: 4,
        percent: 16,
        completed: false,
        locked: false,
        label: "車両解体 ×25",
        description: "車両を累計25台解体する",
        hintPage: "econ_chopshop",
        reward: { type: "money", account: "bank", amount: 30000, label: "銀行" }
      }
    ]
  } as any;
} else if (
  eventName === "setGoalPin" ||
  eventName === "removeGoalPin" ||
  eventName === "reorderGoalPins"
) {
  return true as any;
} else if (eventName === "estateGetAllEstates") {
  // ブラウザデモ用固定モック: 自分のギルドが所有する物件1件＋売出中1件＋準備中1件。
  // 所有は guildId だけで決まる（名義・同居人は持たない）。
  return {
    vinewood_residence: {
      estateKey: "vinewood_residence",
      label: "バインウッド・レジデンス",
      price: 5000000,
      coords: { x: 543.852, y: 712.754, z: 201.0 },
      propertyId: "7",
      guildId: 1,
      guildName: "BOTAI [BOTAI]",
      bound: true,
      forSale: false,
      shop: "os"
    },
    tongva_estate: {
      estateKey: "tongva_estate",
      label: "トングバ・エステート",
      price: 30000000,
      coords: { x: -1630.434, y: 470.852, z: 128.0 },
      propertyId: "8",
      guildId: null,
      guildName: null,
      bound: true,
      forSale: true,
      shop: "os"
    },
    richman_flair: {
      estateKey: "richman_flair",
      label: "リッチマン・ふれいる",
      price: 11000000,
      coords: { x: -1667.13, y: 468.71, z: 0.0 },
      propertyId: "10",
      guildId: null,
      guildName: null,
      bound: true,
      forSale: true,
      shop: "phone"
    }
  } as any;
} else if (eventName === "estateGetMyEstate") {
  return "vinewood_residence" as any;
} else if (eventName === "estateGetMyCitizenId") {
  return "DEMO01" as any;
} else if (eventName === "estatePurchase") {
  return { success: true } as any;
} else if (eventName === "guildGetMyGuild") {
  return {
    id: 1,
    name: "BOTAI",
    tag: "BOTAI",
    leader: "DEMO01",
    balance: 1234000,
    members: [
      { citizenid: "DEMO01", name: "デモユーザー" },
      { citizenid: "DEMO03", name: "ピヨ三郎 (デモ)" },
      { citizenid: "DEMO04", name: "ピヨ四郎 (デモ)" }
    ]
  } as any;
} else if (eventName === "guildDeposit") {
  return { success: true } as any;
} else if (eventName === "taxiGetState") {
  return mockTaxiState as any;
} else if (eventName === "taxiRequest") {
  mockTaxiState = {
    ...mockTaxiState,
    state: "dispatching",
  };
  return { success: true } as any;
} else if (eventName === "taxiCancel") {
  mockTaxiState = {
    ...mockTaxiState,
    state: "idle",
  };
  return { success: true, refund: mockTaxiState.refundAmount } as any;
} else if (eventName === "taxiConfirmDestination") {
  mockTaxiState = {
    ...mockTaxiState,
    state: "enroute",
  };
  return { success: true } as any;
} else if (eventName === "taxiDismissReceipt") {
  mockTaxiState = {
    ...mockTaxiState,
    state: "idle",
    breakdown: null,
    paidFrom: null,
    fare: 0,
    distance: 0,
  };
  return { success: true } as any;
} else if (eventName === "taxiPayDebt") {
  mockTaxiState = {
    ...mockTaxiState,
    debt: 0,
  };
  return { success: true, paid: 1500, remaining: 0 } as any;
}

// 他のイベントはダミーの成功を返す（ブラウザデモでは全イベントをサイレントに処理）
console.warn(`[fetchNui] Browser mock: unhandled event "${eventName}"`, data);
return {} as any;
}

