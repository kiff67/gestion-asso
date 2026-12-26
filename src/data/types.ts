export type Role = 'Membre' | 'Président' | 'Vice-président' | 'Trésorier' | 'Secrétaire' | 'Bénévole';

export const ROLES: Role[] = ['Membre', 'Président', 'Vice-président', 'Trésorier', 'Secrétaire', 'Bénévole'];

export interface Member {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  role: Role;
  joinDate: string; // ISO date (YYYY-MM-DD)
  notes: string;
  active: boolean;
  feeRateId?: string; // tarif de cotisation habituel
  // Membre « entreprise » (absent = particulier, pour les anciennes données)
  kind?: MemberKind;
  companyName?: string; // raison sociale
  siret?: string;
  website?: string;
  representatives?: Representative[];
}

export type MemberKind = 'particulier' | 'entreprise';

/** Personne qui représente une entreprise adhérente. */
export interface Representative {
  id: string;
  firstName: string;
  lastName: string;
  position: string; // fonction dans l'entreprise (gérant, chargée de communication…)
  email: string;
  phone: string;
}

export interface Subscription {
  id: string;
  memberId: string;
  year: number;
  amount: number;
  date: string;
  method: PaymentMethod;
  receiptNumber?: string; // ex. 2026-0007, attribué à l'enregistrement
  rateLabel?: string; // libellé du tarif appliqué (figé au moment du paiement)
}

/** Tarif de cotisation (normal, réduit, famille…). */
export interface FeeRate {
  id: string;
  label: string;
  amount: number;
}

export type PaymentMethod = 'Espèces' | 'Chèque' | 'Virement' | 'Carte' | 'HelloAsso';
export const PAYMENT_METHODS: PaymentMethod[] = ['Espèces', 'Chèque', 'Virement', 'Carte', 'HelloAsso'];

export interface AssoEvent {
  id: string;
  title: string;
  date: string; // ISO datetime
  location: string;
  description: string;
  capacity: number; // 0 = illimité
  participantIds: string[];
}

export type TransactionType = 'recette' | 'dépense';

export const CATEGORIES = [
  'Cotisations',
  'Dons',
  'Subventions',
  'Événements',
  'Matériel',
  'Location',
  'Assurance',
  'Frais bancaires',
  'Communication',
  'Autre',
] as const;
/** Catégorie : une des catégories de base ou une catégorie ajoutée par l'association. */
export type Category = string;

/** Opérations pour lesquelles une catégorie est proposée. */
export type CategoryUse = TransactionType | 'les deux';
export const CATEGORY_USE_LABEL: Record<CategoryUse, string> = { dépense: 'Dépenses', recette: 'Recettes', 'les deux': 'Dépenses et recettes' };

/** Catégorie ajoutée par l'association (Réglages → Catégories, ou depuis le formulaire d'opération). */
export interface CustomCategory {
  name: string;
  type: CategoryUse; // proposée pour les dépenses, les recettes, ou les deux
}

export interface Transaction {
  id: string;
  type: TransactionType;
  label: string;
  amount: number;
  date: string;
  category: Category;
  subscriptionId?: string; // lien automatique avec une cotisation
  donationId?: string; // lien automatique avec un don en numéraire
  bankRef?: string; // identifiant de la ligne du relevé bancaire importé (évite les doublons)
  note?: string; // commentaire libre (justificatif, fournisseur, n° de facture…)
}

/** Ligne de relevé bancaire validée, prête à être enregistrée. */
export type BankImportItem =
  | { kind: 'operation'; date: string; label: string; amount: number; category: Category; bankRef: string }
  | { kind: 'cotisation'; date: string; amount: number; memberId: string; year: number; rateLabel?: string; bankRef: string };

// ---------- Dons et reçus fiscaux (rubriques du Cerfa n° 11580) ----------
export type DonorKind = 'particulier' | 'entreprise';

export const DON_FORMS = ['Déclaration de don manuel', 'Acte sous seing privé', 'Acte authentique', 'Autres'] as const;
export type DonForm = (typeof DON_FORMS)[number];

export const DON_NATURES = ['Numéraire', 'Titres de sociétés cotés', 'Don en nature', 'Abandon de frais'] as const;
export type DonNature = (typeof DON_NATURES)[number];

export const DON_METHODS = ['Remise d’espèces', 'Chèque', 'Virement, prélèvement, carte bancaire'] as const;
export type DonMethod = (typeof DON_METHODS)[number];

export interface Donation {
  id: string;
  receiptNumber: string; // F2026-0001, numéro d'ordre attribué à la création
  date: string;
  amount: number; // montant ou valeur du don
  donorKind: DonorKind;
  memberId?: string; // si le donateur est membre (les coordonnées sont copiées dans le don)
  donorName: string; // nom, ou dénomination pour une entreprise
  donorFirstName: string;
  donorAddress: string;
  donorPostalCode: string;
  donorCity: string;
  donorEmail: string;
  form: DonForm;
  nature: DonNature;
  method: DonMethod; // utile seulement pour un don en numéraire
  description: string; // détail d'un don en nature ou d'un abandon de frais
}

/** Catégories de bénéficiaires prévues par le modèle de reçu fiscal. */
export const FISCAL_CATEGORIES = [
  'Œuvre ou organisme d’intérêt général',
  'Association ou fondation reconnue d’utilité publique',
  'Association fournissant gratuitement une aide alimentaire ou des soins médicaux à des personnes en difficulté, ou favorisant leur logement',
  'Association cultuelle ou de bienfaisance et établissement public des cultes reconnus d’Alsace-Moselle',
  'Fondation d’entreprise',
  'Musée de France',
  'Établissement d’enseignement supérieur ou d’enseignement artistique, d’intérêt général, à but non lucratif',
  'Établissement de recherche, d’intérêt général, à but non lucratif',
  'Organisme ayant pour activité principale l’organisation de festivals',
  'Autre organisme',
] as const;

export interface Settings {
  assoName: string;
  defaultFee: number; // ancien tarif unique, conservé pour la reprise des données
  feeRates: FeeRate[];
  openingBalance: number;
  // Informations imprimées sur les reçus
  assoAddress: string;
  assoRegistration: string; // n° RNA ou SIRET
  assoEmail: string;
  signatoryName: string;
  signatoryTitle: string;
  receiptNote: string;
  // Reçus fiscaux
  fiscalEnabled: boolean; // l'association déclare pouvoir délivrer des reçus fiscaux
  assoPurpose: string; // objet de l'association
  fiscalCategory: string;
  fiscalCategoryOther: string;
}

export const DEFAULT_SETTINGS: Settings = {
  assoName: 'Mon Association',
  defaultFee: 30,
  feeRates: [{ id: 'normal', label: 'Normal', amount: 30 }],
  openingBalance: 0,
  assoAddress: '',
  assoRegistration: '',
  assoEmail: '',
  signatoryName: '',
  signatoryTitle: 'Trésorier',
  receiptNote: '',
  fiscalEnabled: false,
  assoPurpose: '',
  fiscalCategory: 'Œuvre ou organisme d’intérêt général',
  fiscalCategoryOther: '',
};

export interface AppData {
  members: Member[];
  subscriptions: Subscription[];
  events: AssoEvent[];
  transactions: Transaction[];
  donations: Donation[];
  settings: Settings;
  categories?: CustomCategory[]; // catégories de l'association (hors Cotisations, Dons, Autre)
  categoriesVersion?: number;
  reportNotes?: Record<string, string>; // mot du trésorier du bilan annuel, par exercice
}
