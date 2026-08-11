export type PublicLocale = "hr" | "en";

export type PublicMessages = {
  header: {
    home: string;
    equipment: string;
    howItWorks: string;
    becomeProvider: string;
    account: string;
    login: string;
    providerSection: string;
    myEquipment: string;
    requests: string;
    openMenu: string;
    closeMenu: string;
  };
  home: {
    eyebrow: string;
    headlineLead: string;
    headlineAccent: string;
    description: string;
    verified: string;
    clearPrice: string;
    browseEyebrow: string;
    browseTitle: string;
    browseDescription: string;
    viewAll: string;
    featuredTitle: string;
    featuredDescription: string;
    howTitle: string;
    howDescription: string;
    providerTitle: string;
    providerDescription: string;
    providerAction: string;
    stepLabel: string;
    featuredBadge: string;
    steps: Array<{ title: string; text: string }>;
    trust: Array<{ title: string; text: string }>;
  };
  search: {
    equipment: string;
    equipmentPlaceholder: string;
    location: string;
    locationPlaceholder: string;
    category: string;
    allCategories: string;
    pickup: string;
    return: string;
    action: string;
    dateNote: string;
    browseAll: string;
  };
  carousel: {
    label: string;
    available: string;
    previous: string;
    next: string;
    show: string;
    pause: string;
    play: string;
  };
  catalog: {
    title: string;
    description: string;
    search: string;
    searchPlaceholder: string;
    location: string;
    category: string;
    billing: string;
    bothUnits: string;
    hourly: string;
    daily: string;
    sorting: string;
    newest: string;
    priceLow: string;
    priceHigh: string;
    filter: string;
    clear: string;
    noResults: string;
    noResultsText: string;
    details: string;
    reserve: string;
    available: string;
    availableForBooking: string;
    invalidDateSuffix: string;
  };
  categories: Record<string, string>;
  footer: {
    description: string;
    catalog: string;
    legal: string;
    terms: string;
    privacy: string;
    cookies: string;
    settings: string;
    demo: string;
  };
};

export const publicMessages: Record<PublicLocale, PublicMessages> = {
  hr: {
    header: {
      home: "Početna",
      equipment: "Oprema",
      howItWorks: "Kako radi",
      becomeProvider: "Postani najmodavac",
      account: "Moj račun",
      login: "Prijava",
      providerSection: "Najmodavac",
      myEquipment: "Moja oprema",
      requests: "Zahtjevi",
      openMenu: "Otvori meni",
      closeMenu: "Zatvori meni",
    },
    home: {
      eyebrow: "Sve za gradilište na jednom mjestu",
      headlineLead: "Unajmi snažnu opremu.",
      headlineAccent: "Bilo kada, bilo gdje.",
      description:
        "Pouzdani strojevi za svaki zahtjevan posao. Provjeri slobodne datume i rezerviraj izravno od najmodavca.",
      verified: "Provjerena oprema",
      clearPrice: "Jasna cijena i polog",
      browseEyebrow: "Pregledaj",
      browseTitle: "Pregledaj po kategorijama",
      browseDescription: "Odaberi vrstu stroja i vidi što je dostupno za najam.",
      viewAll: "Prikaži sve",
      featuredTitle: "Istaknuta oprema",
      featuredDescription: "Strojevi s konkretnim slobodnim terminom.",
      howTitle: "Kako radi",
      howDescription: "Od pretrage do preuzimanja stroja u četiri koraka.",
      providerTitle: "Imaš opremu koja stoji? Iznajmi je.",
      providerDescription:
        "Objavi stroj, postavi cijenu po satu ili danu i primaj rezervacije bez telefonskih dogovaranja.",
      providerAction: "Postani najmodavac",
      stepLabel: "Korak",
      featuredBadge: "Istaknuto",
      steps: [
        { title: "Odaberi opremu", text: "Filtriraj po kategoriji, lokaciji i cijeni." },
        { title: "Odaberi termin", text: "Kalendar prikazuje slobodne dane i sate." },
        { title: "Rezerviraj online", text: "Pošalji zahtjev i primi potvrdu e-poštom." },
        { title: "Preuzmi na lokaciji", text: "Preuzmi stroj u dogovoreno vrijeme." },
      ],
      trust: [
        { title: "Stvarna dostupnost", text: "Termini se provjeravaju prema pravilima i rezervacijama." },
        { title: "Transparentni troškovi", text: "Cijena najma i polog prikazani su unaprijed." },
        { title: "Jednostavna rezervacija", text: "Zahtjev šalješ online u nekoliko jasnih koraka." },
        { title: "Siguran račun", text: "Zaštićene radnje dostupne su samo prijavljenim korisnicima." },
      ],
    },
    search: {
      equipment: "Oprema",
      equipmentPlaceholder: "Pretraži opremu, kategoriju ili marku",
      location: "Lokacija preuzimanja",
      locationPlaceholder: "Odaberi lokaciju",
      category: "Kategorija",
      allCategories: "Sve kategorije",
      pickup: "Datum preuzimanja",
      return: "Datum povrata",
      action: "Pretraži",
      dateNote: "Pretražuješ po datumima; točan sat odabireš na stranici stroja.",
      browseAll: "Pregledaj svu opremu",
    },
    carousel: {
      label: "Odmah dostupna oprema",
      available: "Dostupno odmah",
      previous: "Prethodni stroj",
      next: "Sljedeći stroj",
      show: "Prikaži",
      pause: "Zaustavi automatsku izmjenu",
      play: "Pokreni automatsku izmjenu",
    },
    catalog: {
      title: "Oprema za najam",
      description: "Pronađi opremu po lokaciji, kategoriji i datumu.",
      search: "Pretraga",
      searchPlaceholder: "Naziv ili opis",
      location: "Lokacija",
      category: "Kategorija",
      billing: "Naplata",
      bothUnits: "Sat i dan",
      hourly: "Po satu",
      daily: "Po danu",
      sorting: "Sortiranje",
      newest: "Najnovije prvo",
      priceLow: "Cijena, od niže",
      priceHigh: "Cijena, od više",
      filter: "Filtriraj",
      clear: "Očisti filtere",
      noResults: "Nema strojeva koji odgovaraju filterima",
      noResultsText: "Pokušaj s drugim datumom, kategorijom ili širom lokacijom.",
      details: "Detalji",
      reserve: "Rezerviraj",
      available: "Dostupno",
      availableForBooking: "dostupno za rezervaciju",
      invalidDateSuffix: "Ostali filteri primijenjeni su bez datumskog ograničenja.",
    },
    categories: {
      bageri: "Bageri",
      utovarivaci: "Utovarivači",
      vilicari: "Viličari",
      rovokopaci: "Rovokopači",
      mjesalice: "Mješalice za beton",
      agregati: "Agregati",
    },
    footer: {
      description: "Najam građevinske opreme na jednom mjestu, s online rezervacijom.",
      catalog: "Katalog",
      legal: "Pravno",
      terms: "Uvjeti korištenja",
      privacy: "Politika privatnosti",
      cookies: "Kolačići",
      settings: "Postavke kolačića",
      demo: "Demo okruženje, nije stvarna usluga.",
    },
  },
  en: {
    header: {
      home: "Home",
      equipment: "Equipment",
      howItWorks: "How it works",
      becomeProvider: "List your equipment",
      account: "My account",
      login: "Login",
      providerSection: "Owner",
      myEquipment: "My equipment",
      requests: "Requests",
      openMenu: "Open menu",
      closeMenu: "Close menu",
    },
    home: {
      eyebrow: "All-in-one construction rental",
      headlineLead: "Rent powerful equipment.",
      headlineAccent: "Anytime, anywhere.",
      description:
        "Reliable machines for every heavy-duty job. Check available dates and book directly from the equipment owner.",
      verified: "Verified equipment",
      clearPrice: "Clear price and deposit",
      browseEyebrow: "Browse",
      browseTitle: "Browse by category",
      browseDescription: "Choose a machine type and see what is available to rent.",
      viewAll: "View all",
      featuredTitle: "Featured equipment",
      featuredDescription: "Machines with a real upcoming bookable slot.",
      howTitle: "How it works",
      howDescription: "From search to pickup in four clear steps.",
      providerTitle: "Have idle equipment? Put it to work.",
      providerDescription:
        "Publish a machine, set hourly or daily pricing, and receive booking requests online.",
      providerAction: "List your equipment",
      stepLabel: "Step",
      featuredBadge: "Featured",
      steps: [
        { title: "Choose equipment", text: "Filter by category, location and price." },
        { title: "Choose dates", text: "The calendar shows free days and hours." },
        { title: "Book online", text: "Send a request and receive email confirmation." },
        { title: "Pick it up", text: "Collect the machine at the agreed time." },
      ],
      trust: [
        { title: "Real availability", text: "Slots are checked against rules and existing bookings." },
        { title: "Transparent costs", text: "Rental price and deposit are shown in advance." },
        { title: "Simple booking", text: "Send your request online in a few clear steps." },
        { title: "Secure account", text: "Protected actions are available only to signed-in users." },
      ],
    },
    search: {
      equipment: "Equipment",
      equipmentPlaceholder: "Search equipment, category or brand",
      location: "Pick-up location",
      locationPlaceholder: "Select location",
      category: "Category",
      allCategories: "All categories",
      pickup: "Pick-up date",
      return: "Return date",
      action: "Search",
      dateNote: "Search uses dates only; choose the exact hour on the equipment page.",
      browseAll: "Browse all equipment",
    },
    carousel: {
      label: "Immediately available equipment",
      available: "Available now",
      previous: "Previous machine",
      next: "Next machine",
      show: "Show",
      pause: "Pause automatic rotation",
      play: "Start automatic rotation",
    },
    catalog: {
      title: "Equipment for rent",
      description: "Find equipment by location, category and date.",
      search: "Search",
      searchPlaceholder: "Name or description",
      location: "Location",
      category: "Category",
      billing: "Billing",
      bothUnits: "Hour and day",
      hourly: "Per hour",
      daily: "Per day",
      sorting: "Sort",
      newest: "Newest first",
      priceLow: "Price, low to high",
      priceHigh: "Price, high to low",
      filter: "Apply filters",
      clear: "Clear filters",
      noResults: "No equipment matches these filters",
      noResultsText: "Try another date, category, or a broader location.",
      details: "Details",
      reserve: "Book",
      available: "Available",
      availableForBooking: "available to book",
      invalidDateSuffix: "Other filters were applied without a date restriction.",
    },
    categories: {
      bageri: "Excavators",
      utovarivaci: "Skid steer loaders",
      vilicari: "Forklifts",
      rovokopaci: "Backhoe loaders",
      mjesalice: "Concrete mixers",
      agregati: "Generators",
    },
    footer: {
      description: "Construction equipment rental in one place, with online booking.",
      catalog: "Catalogue",
      legal: "Legal",
      terms: "Terms of use",
      privacy: "Privacy policy",
      cookies: "Cookies",
      settings: "Cookie settings",
      demo: "Demo environment, not a live service.",
    },
  },
};

export function publicCategoryLabel(
  locale: PublicLocale,
  slug: string,
  fallback: string,
): string {
  return publicMessages[locale].categories[slug] ?? fallback;
}
