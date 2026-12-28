import { MESSAGES, pick, type Locale } from "@evoly/i18n";

/** Raison pour laquelle un billet ne vaut plus (celle du scanner) ; OTHER : désactivé sans raison connue. */
export type VoidReason =
  | "RESOLD"
  | "REFUNDED"
  | "EVENT_CANCELLED"
  | "ORDER_CANCELLED"
  | "MANUAL"
  | "OTHER";

export type RefundPolicy =
  "NON_REFUNDABLE" | "UNTIL_DEADLINE" | "ON_REQUEST" | "ALWAYS";

/** Textes du billet PDF et des pass Wallet (maquette `UIUX/billets-wallet.html`), dans les 7 langues. */
export interface TicketCopy {
  ticket: string;
  ticketOf: (i: number, n: number) => string;
  optionsPickup: string;
  date: string;
  time: string;
  doorsAt: (time: string) => string;
  doorsOpening: string;
  dateTime: string;
  venue: string;
  address: string;
  type: string;
  price: string;
  free: string;
  holder: string;
  inNameOf: string;
  seat: string;
  seatLong: (row: string, seat: string) => string;
  table: string;
  options: string;
  event: string;
  code: string;
  order: string;
  entrance: string;
  /** Billet PDF : la consigne complète. */
  entranceText: string;
  /** Pass : la face porte déjà le code, la consigne courte suffit. */
  entranceShort: string;
  pickup: string;
  pickupText: string;
  refund: string;
  refundUntil: (date: string) => string;
  organizer: string;
  /** Numéro de licence de spectacle (RG-ORG-09) : sur le billet, les pass, les pages et les e-mails de campagne. */
  licence: string;
  ticketing: string;
  poweredBy: string;
  poweredByLong: string;
  state: string;
  notValid: string;
  voidWhy: Partial<Record<VoidReason, string>>;
}

const nb = "\u00a0";

const COPY: Record<Locale, TicketCopy> = {
  fr: {
    ticket: "Billet",
    ticketOf: (i, n) => `Billet ${i} sur ${n}`,
    optionsPickup: "Retrait des options",
    date: "Date",
    time: "Heure",
    doorsAt: (t) => `Portes à ${t}`,
    doorsOpening: "Ouverture des portes",
    dateTime: "Date et heure",
    venue: "Lieu",
    address: "Adresse",
    type: "Tarif",
    price: "Prix",
    free: "Gratuit",
    holder: "Titulaire",
    inNameOf: "Au nom de",
    seat: "Place",
    seatLong: (r, s) => `Rang ${r} · Place ${s}`,
    table: "Table",
    options: "Options",
    event: "Événement",
    code: "Code du billet",
    order: "Commande",
    entrance: "À l’entrée",
    entranceText: `Présentez ce billet, imprimé ou sur votre téléphone. Chaque QR code n’est accepté qu’une fois${nb}: ne le partagez pas.`,
    entranceShort: `Chaque QR code n’est accepté qu’une fois${nb}: ne le partagez pas.`,
    pickup: "Au retrait",
    pickupText:
      "Présentez ce QR code au bar ou au vestiaire. Chaque option n’est remise qu’une fois.",
    refund: "Remboursement",
    refundUntil: (d) => `Remboursable jusqu’au ${d}.`,
    organizer: "Organisé par",
    licence: "N° de licence",
    ticketing: "Billetterie",
    poweredBy: "Propulsée par Evoly",
    poweredByLong: "Billetterie propulsée par Evoly",
    state: "État",
    notValid: "Ce billet n’est plus valable.",
    voidWhy: {
      RESOLD: "Son nouveau titulaire a reçu un autre billet.",
      REFUNDED: "Il a été remboursé.",
      EVENT_CANCELLED: "L’événement est annulé.",
      ORDER_CANCELLED: "Sa commande a été annulée.",
      MANUAL: "L’organisateur l’a désactivé.",
    },
  },
  en: {
    ticket: "Ticket",
    ticketOf: (i, n) => `Ticket ${i} of ${n}`,
    optionsPickup: "Options pickup",
    date: "Date",
    time: "Time",
    doorsAt: (t) => `Doors open at ${t}`,
    doorsOpening: "Doors open",
    dateTime: "Date and time",
    venue: "Venue",
    address: "Address",
    type: "Ticket type",
    price: "Price",
    free: "Free",
    holder: "Holder",
    inNameOf: "Name",
    seat: "Seat",
    seatLong: (r, s) => `Row ${r} · Seat ${s}`,
    table: "Table",
    options: "Options",
    event: "Event",
    code: "Ticket code",
    order: "Order",
    entrance: "At the entrance",
    entranceText:
      "Show this ticket, printed or on your phone. Each QR code is accepted only once: don’t share it.",
    entranceShort: "Each QR code is accepted only once: don’t share it.",
    pickup: "Pickup",
    pickupText:
      "Show this QR code at the bar or the cloakroom. Each option is handed over only once.",
    refund: "Refunds",
    refundUntil: (d) => `Refundable until ${d}.`,
    organizer: "Organised by",
    licence: "Licence no.",
    ticketing: "Ticketing",
    poweredBy: "Powered by Evoly",
    poweredByLong: "Ticketing powered by Evoly",
    state: "Status",
    notValid: "This ticket is no longer valid.",
    voidWhy: {
      RESOLD: "Its new holder received another ticket.",
      REFUNDED: "It has been refunded.",
      EVENT_CANCELLED: "The event has been cancelled.",
      ORDER_CANCELLED: "Its order was cancelled.",
      MANUAL: "The organiser disabled it.",
    },
  },
  es: {
    ticket: "Entrada",
    ticketOf: (i, n) => `Entrada ${i} de ${n}`,
    optionsPickup: "Recogida de opciones",
    date: "Fecha",
    time: "Hora",
    doorsAt: (t) => `Apertura de puertas a las ${t}`,
    doorsOpening: "Apertura de puertas",
    dateTime: "Fecha y hora",
    venue: "Lugar",
    address: "Dirección",
    type: "Tarifa",
    price: "Precio",
    free: "Gratis",
    holder: "Titular",
    inNameOf: "A nombre de",
    seat: "Asiento",
    seatLong: (r, s) => `Fila ${r} · Asiento ${s}`,
    table: "Mesa",
    options: "Opciones",
    event: "Evento",
    code: "Código de la entrada",
    order: "Pedido",
    entrance: "En la entrada",
    entranceText:
      "Presenta esta entrada, impresa o en tu móvil. Cada código QR solo se acepta una vez: no lo compartas.",
    entranceShort: "Cada código QR solo se acepta una vez: no lo compartas.",
    pickup: "Al recoger",
    pickupText:
      "Presenta este código QR en la barra o en el guardarropa. Cada opción solo se entrega una vez.",
    refund: "Reembolso",
    refundUntil: (d) => `Reembolsable hasta el ${d}.`,
    organizer: "Organizado por",
    licence: "N.º de licencia",
    ticketing: "Venta de entradas",
    poweredBy: "Con Evoly",
    poweredByLong: "Venta de entradas con Evoly",
    state: "Estado",
    notValid: "Esta entrada ya no es válida.",
    voidWhy: {
      RESOLD: "Su nuevo titular ha recibido otra entrada.",
      REFUNDED: "Ha sido reembolsada.",
      EVENT_CANCELLED: "El evento ha sido cancelado.",
      ORDER_CANCELLED: "Su pedido ha sido cancelado.",
      MANUAL: "El organizador la ha desactivado.",
    },
  },
  de: {
    ticket: "Ticket",
    ticketOf: (i, n) => `Ticket ${i} von ${n}`,
    optionsPickup: "Abholung der Optionen",
    date: "Datum",
    time: "Uhrzeit",
    doorsAt: (t) => `Einlass ab ${t}`,
    doorsOpening: "Einlass",
    dateTime: "Datum und Uhrzeit",
    venue: "Ort",
    address: "Adresse",
    type: "Tarif",
    price: "Preis",
    free: "Kostenlos",
    holder: "Inhaber",
    inNameOf: "Auf den Namen",
    seat: "Platz",
    seatLong: (r, s) => `Reihe ${r} · Platz ${s}`,
    table: "Tisch",
    options: "Optionen",
    event: "Veranstaltung",
    code: "Ticketcode",
    order: "Bestellung",
    entrance: "Am Eingang",
    entranceText:
      "Zeigen Sie dieses Ticket vor, ausgedruckt oder auf dem Handy. Jeder QR-Code wird nur einmal akzeptiert: Geben Sie ihn nicht weiter.",
    entranceShort:
      "Jeder QR-Code wird nur einmal akzeptiert: Geben Sie ihn nicht weiter.",
    pickup: "Bei der Abholung",
    pickupText:
      "Zeigen Sie diesen QR-Code an der Bar oder der Garderobe vor. Jede Option wird nur einmal ausgegeben.",
    refund: "Erstattung",
    refundUntil: (d) => `Erstattbar bis zum ${d}.`,
    organizer: "Veranstaltet von",
    licence: "Lizenznummer",
    ticketing: "Ticketing",
    poweredBy: "Bereitgestellt von Evoly",
    poweredByLong: "Ticketing von Evoly",
    state: "Status",
    notValid: "Dieses Ticket ist nicht mehr gültig.",
    voidWhy: {
      RESOLD: "Sein neuer Inhaber hat ein anderes Ticket erhalten.",
      REFUNDED: "Es wurde erstattet.",
      EVENT_CANCELLED: "Die Veranstaltung wurde abgesagt.",
      ORDER_CANCELLED: "Die Bestellung wurde storniert.",
      MANUAL: "Der Veranstalter hat es deaktiviert.",
    },
  },
  it: {
    ticket: "Biglietto",
    ticketOf: (i, n) => `Biglietto ${i} di ${n}`,
    optionsPickup: "Ritiro delle opzioni",
    date: "Data",
    time: "Ora",
    doorsAt: (t) => `Apertura porte alle ${t}`,
    doorsOpening: "Apertura porte",
    dateTime: "Data e ora",
    venue: "Luogo",
    address: "Indirizzo",
    type: "Tariffa",
    price: "Prezzo",
    free: "Gratuito",
    holder: "Titolare",
    inNameOf: "A nome di",
    seat: "Posto",
    seatLong: (r, s) => `Fila ${r} · Posto ${s}`,
    table: "Tavolo",
    options: "Opzioni",
    event: "Evento",
    code: "Codice del biglietto",
    order: "Ordine",
    entrance: "All’ingresso",
    entranceText:
      "Mostra questo biglietto, stampato o sul telefono. Ogni codice QR viene accettato una sola volta: non condividerlo.",
    entranceShort:
      "Ogni codice QR viene accettato una sola volta: non condividerlo.",
    pickup: "Al ritiro",
    pickupText:
      "Mostra questo codice QR al bar o al guardaroba. Ogni opzione viene consegnata una sola volta.",
    refund: "Rimborso",
    refundUntil: (d) => `Rimborsabile fino al ${d}.`,
    organizer: "Organizzato da",
    licence: "N. di licenza",
    ticketing: "Biglietteria",
    poweredBy: "Con Evoly",
    poweredByLong: "Biglietteria con Evoly",
    state: "Stato",
    notValid: "Questo biglietto non è più valido.",
    voidWhy: {
      RESOLD: "Il nuovo titolare ha ricevuto un altro biglietto.",
      REFUNDED: "È stato rimborsato.",
      EVENT_CANCELLED: "L’evento è stato annullato.",
      ORDER_CANCELLED: "L’ordine è stato annullato.",
      MANUAL: "L’organizzatore lo ha disattivato.",
    },
  },
  pt: {
    ticket: "Bilhete",
    ticketOf: (i, n) => `Bilhete ${i} de ${n}`,
    optionsPickup: "Levantamento das opções",
    date: "Data",
    time: "Hora",
    doorsAt: (t) => `Abertura de portas às ${t}`,
    doorsOpening: "Abertura de portas",
    dateTime: "Data e hora",
    venue: "Local",
    address: "Morada",
    type: "Tarifa",
    price: "Preço",
    free: "Gratuito",
    holder: "Titular",
    inNameOf: "Em nome de",
    seat: "Lugar",
    seatLong: (r, s) => `Fila ${r} · Lugar ${s}`,
    table: "Mesa",
    options: "Opções",
    event: "Evento",
    code: "Código do bilhete",
    order: "Encomenda",
    entrance: "À entrada",
    entranceText:
      "Apresente este bilhete, impresso ou no telemóvel. Cada código QR só é aceite uma vez: não o partilhe.",
    entranceShort: "Cada código QR só é aceite uma vez: não o partilhe.",
    pickup: "No levantamento",
    pickupText:
      "Apresente este código QR no bar ou no bengaleiro. Cada opção só é entregue uma vez.",
    refund: "Reembolso",
    refundUntil: (d) => `Reembolsável até ${d}.`,
    organizer: "Organizado por",
    licence: "N.º de licença",
    ticketing: "Bilheteira",
    poweredBy: "Com Evoly",
    poweredByLong: "Bilheteira com Evoly",
    state: "Estado",
    notValid: "Este bilhete já não é válido.",
    voidWhy: {
      RESOLD: "O novo titular recebeu outro bilhete.",
      REFUNDED: "Foi reembolsado.",
      EVENT_CANCELLED: "O evento foi cancelado.",
      ORDER_CANCELLED: "A encomenda foi cancelada.",
      MANUAL: "O organizador desativou-o.",
    },
  },
  nl: {
    ticket: "Ticket",
    ticketOf: (i, n) => `Ticket ${i} van ${n}`,
    optionsPickup: "Afhalen van opties",
    date: "Datum",
    time: "Tijd",
    doorsAt: (t) => `Deuren open om ${t}`,
    doorsOpening: "Deuren open",
    dateTime: "Datum en tijd",
    venue: "Locatie",
    address: "Adres",
    type: "Tarief",
    price: "Prijs",
    free: "Gratis",
    holder: "Houder",
    inNameOf: "Op naam van",
    seat: "Plaats",
    seatLong: (r, s) => `Rij ${r} · Plaats ${s}`,
    table: "Tafel",
    options: "Opties",
    event: "Evenement",
    code: "Ticketcode",
    order: "Bestelling",
    entrance: "Aan de ingang",
    entranceText:
      "Toon dit ticket, afgedrukt of op je telefoon. Elke QR-code wordt maar één keer aanvaard: deel hem niet.",
    entranceShort: "Elke QR-code wordt maar één keer aanvaard: deel hem niet.",
    pickup: "Bij het afhalen",
    pickupText:
      "Toon deze QR-code aan de bar of de vestiaire. Elke optie wordt maar één keer afgegeven.",
    refund: "Terugbetaling",
    refundUntil: (d) => `Terugbetaalbaar tot ${d}.`,
    organizer: "Georganiseerd door",
    licence: "Licentienummer",
    ticketing: "Ticketverkoop",
    poweredBy: "Met Evoly",
    poweredByLong: "Ticketverkoop met Evoly",
    state: "Status",
    notValid: "Dit ticket is niet meer geldig.",
    voidWhy: {
      RESOLD: "De nieuwe houder heeft een ander ticket gekregen.",
      REFUNDED: "Het is terugbetaald.",
      EVENT_CANCELLED: "Het evenement is geannuleerd.",
      ORDER_CANCELLED: "De bestelling is geannuleerd.",
      MANUAL: "De organisator heeft het gedeactiveerd.",
    },
  },
};

export function ticketCopy(locale: Locale): TicketCopy {
  return pick(COPY, locale);
}

/**
 * Nom d'un billet qui ne vaut plus : celui du scanner (« Billet désactivé · Revendu », décision du 18 décembre 2026) ;
 * sans raison à ajouter, « Billet désactivé » seul.
 */
export function voidLabel(reason: VoidReason, locale: Locale): string {
  const s = pick(MESSAGES, locale).scanner;
  const why =
    reason === "MANUAL" || reason === "OTHER"
      ? null
      : s[`void_${reason}` as const];
  return why ? `${s.void} · ${why}` : s.void;
}
