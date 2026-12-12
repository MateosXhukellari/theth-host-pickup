import type { TouristLang } from "./pickup";

/** The sections of the tourist home, in order. Their names are fixed text in each tourist language. */
export const SECTIONS = [
  "map",
  "furgons",
  "roads",
  "village",
  "prices",
  "picks",
  "ask",
  "pickup",
  "sos",
] as const;
export type SectionId = (typeof SECTIONS)[number];

export function isSection(value: string | undefined): value is SectionId {
  return SECTIONS.some((id) => id === value);
}

type Words = Record<SectionId, readonly [title: string, description: string]> & {
  seeAll: string;
  back: string;
  nav: string;
};

export const SECTION_WORDS: Record<TouristLang, Words> = {
  en: {
    map: ["Map", "See where things are. Tap a town to open it."],
    furgons: ["Furgons", "Minibuses leaving soon, with seats left."],
    roads: ["Roads and hazards", "What drivers and locals report today."],
    village: ["Village now", "Busy or quiet, free beds, cash."],
    prices: ["Fair prices", "What locals pay, so you are not overcharged."],
    picks: ["Local picks", "Hidden places and local makers."],
    ask: ["Ask locals", "Answers only from today's reports."],
    pickup: ["Shared cars and pickup", "Your host brings you from the bus stop."],
    sos: ["SOS", "Help that works without signal."],
    seeAll: "See all",
    back: "All sections",
    nav: "Sections",
  },
  de: {
    map: ["Karte", "Sehen, wo alles ist. Ort antippen zum Öffnen."],
    furgons: ["Furgons", "Minibusse, die bald fahren, mit freien Plätzen."],
    roads: ["Straßen und Gefahren", "Was Fahrer und Einheimische heute melden."],
    village: ["Dorf jetzt", "Voll oder ruhig, freie Betten, Bargeld."],
    prices: ["Faire Preise", "Was Einheimische zahlen, damit Sie nicht zu viel zahlen."],
    picks: ["Lokale Tipps", "Versteckte Orte und lokale Erzeuger."],
    ask: ["Einheimische fragen", "Antworten nur aus heutigen Meldungen."],
    pickup: ["Gemeinsame Autos und Abholung", "Ihr Gastgeber holt Sie an der Haltestelle ab."],
    sos: ["SOS", "Hilfe, die ohne Netz funktioniert."],
    seeAll: "Alle ansehen",
    back: "Alle Bereiche",
    nav: "Bereiche",
  },
  it: {
    map: ["Mappa", "Guarda dove sono le cose. Tocca una località per aprirla."],
    furgons: ["Furgon", "Minibus in partenza, con posti liberi."],
    roads: ["Strade e pericoli", "Cosa segnalano oggi autisti e abitanti."],
    village: ["Villaggio ora", "Affollato o tranquillo, letti liberi, contanti."],
    prices: ["Prezzi giusti", "Quanto pagano gli abitanti, per non pagare troppo."],
    picks: ["Consigli locali", "Luoghi nascosti e produttori locali."],
    ask: ["Chiedi agli abitanti", "Risposte solo dalle segnalazioni di oggi."],
    pickup: ["Auto condivise e pickup", "Il tuo host ti prende alla fermata."],
    sos: ["SOS", "Aiuto che funziona senza segnale."],
    seeAll: "Vedi tutto",
    back: "Tutte le sezioni",
    nav: "Sezioni",
  },
  fr: {
    map: ["Carte", "Voir où sont les choses. Touchez une ville pour l'ouvrir."],
    furgons: ["Furgons", "Minibus qui partent bientôt, avec places libres."],
    roads: ["Routes et dangers", "Ce que signalent chauffeurs et habitants aujourd'hui."],
    village: ["Le village maintenant", "Plein ou calme, lits libres, espèces."],
    prices: ["Prix justes", "Ce que paient les habitants, pour ne pas payer trop."],
    picks: ["Conseils locaux", "Lieux cachés et producteurs locaux."],
    ask: ["Demander aux habitants", "Réponses tirées uniquement des signalements du jour."],
    pickup: ["Voitures partagées et accueil", "Votre hôte vient vous chercher à l'arrêt de bus."],
    sos: ["SOS", "Une aide qui fonctionne sans réseau."],
    seeAll: "Tout voir",
    back: "Toutes les sections",
    nav: "Sections",
  },
  pl: {
    map: ["Mapa", "Zobacz, gdzie co jest. Dotknij miejscowości, aby ją otworzyć."],
    furgons: ["Furgony", "Minibusy, które wkrótce odjeżdżają, z wolnymi miejscami."],
    roads: ["Drogi i zagrożenia", "Co dziś zgłaszają kierowcy i mieszkańcy."],
    village: ["Wieś teraz", "Tłoczno czy spokojnie, wolne łóżka, gotówka."],
    prices: ["Uczciwe ceny", "Ile płacą miejscowi, żeby nie przepłacić."],
    picks: ["Polecane przez miejscowych", "Ukryte miejsca i lokalni wytwórcy."],
    ask: ["Zapytaj miejscowych", "Odpowiedzi tylko z dzisiejszych zgłoszeń."],
    pickup: ["Wspólne auta i odbiór", "Gospodarz odbiera Cię z przystanku."],
    sos: ["SOS", "Pomoc, która działa bez zasięgu."],
    seeAll: "Zobacz wszystko",
    back: "Wszystkie sekcje",
    nav: "Sekcje",
  },
  cs: {
    map: ["Mapa", "Podívejte se, kde co je. Klepnutím na město ho otevřete."],
    furgons: ["Furgony", "Minibusy, které brzy odjíždějí, s volnými místy."],
    roads: ["Silnice a nebezpečí", "Co dnes hlásí řidiči a místní."],
    village: ["Vesnice teď", "Plno nebo klid, volná lůžka, hotovost."],
    prices: ["Férové ceny", "Kolik platí místní, abyste nepřeplatili."],
    picks: ["Tipy místních", "Skrytá místa a místní výrobci."],
    ask: ["Zeptejte se místních", "Odpovědi jen z dnešních hlášení."],
    pickup: ["Sdílená auta a odvoz", "Hostitel vás vyzvedne na zastávce."],
    sos: ["SOS", "Pomoc, která funguje bez signálu."],
    seeAll: "Zobrazit vše",
    back: "Všechny sekce",
    nav: "Sekce",
  },
  he: {
    map: ["מפה", "ראו איפה כל דבר. הקישו על עיירה כדי לפתוח אותה."],
    furgons: ["פורגונים", "מיניבוסים שיוצאים בקרוב, עם מקומות פנויים."],
    roads: ["כבישים וסכנות", "מה מדווחים היום נהגים ומקומיים."],
    village: ["הכפר עכשיו", "עמוס או שקט, מיטות פנויות, מזומן."],
    prices: ["מחירים הוגנים", "כמה משלמים המקומיים, כדי שלא תשלמו יותר מדי."],
    picks: ["המלצות מקומיות", "מקומות נסתרים ויצרנים מקומיים."],
    ask: ["שאלו את המקומיים", "תשובות רק מדיווחים של היום."],
    pickup: ["רכבים משותפים ואיסוף", "המארח אוסף אתכם מתחנת האוטובוס."],
    sos: ["SOS", "עזרה שעובדת גם בלי קליטה."],
    seeAll: "הצג הכול",
    back: "כל החלקים",
    nav: "חלקים",
  },
};

/** How many items a section shows on the home page before "See all". */
export const SECTION_PREVIEW = 3;
